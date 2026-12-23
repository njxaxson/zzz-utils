/**
 * release-check.mjs — run once, before the release commit.
 *
 *   node release-check.mjs            data checks and calibration freshness
 *   node release-check.mjs --full     also the four suites, calibration-check and doc-lint
 *   node release-check.mjs --preview  judge as if preview agents ship (for the beta window)
 *
 * Exit 1 on any error; warnings print but exit 0.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseVersionParam, asUpperBound, comparePatch, movesFor, checkNotes, checkRelease, checkLadders }
    from './app/public/lib/common/data-checks.js';
import { BUFF_LABELS, ELEMENT_ANOMALY_LABELS, DEBUFF_LABELS, HIDDEN_KEYS } from './app/public/lib/common/summary-labels.js';
import { ELEMENTS } from './app/public/lib/common/constants.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ROOT, 'app/public');
const PREVIEW = process.argv.includes('--preview');
const FULL = process.argv.includes('--full');
const unknown = process.argv.slice(2).filter(a => !['--preview', '--full'].includes(a));
if (unknown.length) {
    console.error(`Unknown argument(s): ${unknown.join(' ')}. Use --full and/or --preview.`);
    process.exit(1);
}

const PLACEHOLDERS = [/that's all i got/i, /\btbd\b/i, /\btodo\b/i, /coming soon/i];
const SHORT_TEXT = 40;
const ABSOLUTE = /\b(best(?:-in-slot)?|strongest|top[- ]tier|supreme)\b/gi;

const load = name => JSON.parse(readFileSync(join(PUBLIC, 'data', name), 'utf8'));
const units = load('units.json');
const tierNotes = load('tier-notes.json');
const bosses = load('bosses.json');
const banners = load('banners.json');
const ladders = load('ladders.json').ladders;
const agents = tierNotes.agents ?? {};

const issues = [];
const error = (file, message) => issues.push({ level: 'error', file, message });
const warn = (file, message) => issues.push({ level: 'warning', file, message });

const release = asUpperBound(parseVersionParam(tierNotes.release));
if (!release) error('tier-notes.json', `"release" is missing or unreadable: ${tierNotes.release}`);
const available = units.filter(u => u.available !== false);
const onGrid = (PREVIEW ? units : available).map(u => u.name);
const debutOf = unit => movesFor(unit.name, agents[unit.name]?.history, unit).at(-1);
const shipping = units.filter(unit => {
    if (PREVIEW) return unit.available === false;
    const debut = debutOf(unit)?.entry;
    return !!(release && debut && comparePatch(debut, release) === 0
        && (debut.phase == null || release.phase === Infinity || debut.phase === release.phase));
});

// --- units.json ---
for (const unit of units) {
    for (const field of ['image', 'gender', 'tier', 'displayText']) {
        if (unit[field] == null || unit[field] === '') error('units.json', `${unit.name} has no ${field}`);
    }
    if (unit.image && !/^https?:/.test(unit.image) && !existsSync(join(PUBLIC, unit.image))) {
        error('units.json', `${unit.name}'s image file is missing: ${unit.image}`);
    }
}
for (const unit of shipping) {
    const text = (unit.displayText ?? '').trim();
    if (text && (text.length < SHORT_TEXT || PLACEHOLDERS.some(p => p.test(text)))) {
        warn('units.json', `${unit.name} is shipping with a short or placeholder displayText: "${text}"`);
    }
}
const absolute = units.flatMap(unit => {
    const found = [...new Set((unit.displayText ?? '').match(ABSOLUTE)?.map(w => w.toLowerCase()) ?? [])];
    return found.length ? [`${unit.name} (T${unit.tier}): ${found.join(', ')}`] : [];
});
if (absolute.length) {
    warn('units.json', `double-check that absolute language is still true:\n      ${absolute.join('\n      ')}`);
}

// --- tier-notes.json and ladders.json: the same checks the Tier List logs ---
issues.push(...checkNotes(units, agents, onGrid));
issues.push(...checkRelease(units, agents, release));
issues.push(...checkLadders(ladders, new Set(units.map(u => u.name)), onGrid));
for (const unit of shipping) {
    const debut = debutOf(unit)?.entry;
    if (debut && debut.phase == null) warn('tier-notes.json', `${unit.name}'s debut entry has no phase`);
}
const newest = available.map(u => parseVersionParam(u.released)).filter(Boolean)
    .sort(comparePatch).at(-1);
if (release && newest && comparePatch({ version: newest.version }, { version: release.version }) > 0) {
    error('tier-notes.json', `"release" is ${tierNotes.release}, but ${newest.version} agents are available`);
}

// --- banners.json ---
const byId = new Map(units.map(u => [u.id, u]));
for (const id of [...banners.active, ...banners.upcoming]) {
    if (!byId.has(id)) error('banners.json', `"${id}" matches no unit`);
}
for (const id of banners.active) {
    if (byId.get(id)?.available === false) error('banners.json', `active agent ${id} is not available`);
}
for (const id of banners.upcoming) {
    const unit = byId.get(id);
    if (unit && unit.available !== false && !banners.active.includes(id)) {
        error('banners.json', `upcoming agent ${id} is already available and not in "active"`);
    }
}

// --- bosses.json ---
for (const boss of bosses.filter(b => b.available !== false)) {
    const image = boss.image ?? '';
    if (!image || /placeholder/i.test(image) || !existsSync(join(PUBLIC, image))) {
        error('bosses.json', `${boss.name} has no real image: "${image}"`);
    }
    if (!Array.isArray(boss.mechanics?.weaknesses)) error('bosses.json', `${boss.name} has no weaknesses array`);
}

// --- Character Summary ---
const rendered = {
    buffs: key => {
        if (key in BUFF_LABELS || ELEMENTS.includes(key)) return true;
        const [kind, el] = key.split(':');
        return kind in ELEMENT_ANOMALY_LABELS && ELEMENTS.includes(el);
    },
    debuffs: key => key in DEBUFF_LABELS || ELEMENTS.includes(key)
};
const unshown = new Map();
for (const unit of units) {
    for (const [group, isRendered] of Object.entries(rendered)) {
        for (const key of Object.keys(unit.mechanics?.[group] ?? {})) {
            const full = `${group}.${key}`;
            if (isRendered(key) || HIDDEN_KEYS.includes(full)) continue;
            unshown.set(full, [...unshown.get(full) ?? [], unit.name]);
        }
    }
}
for (const [key, names] of unshown) {
    warn('character-summary', `${key} is in units.json but the page never shows it: ${names.join(', ')}`);
}

// --- Rankings coverage ---
const suiteDir = join(ROOT, 'tests/rankings');
const rankingText = readdirSync(suiteDir).map(f => readFileSync(join(suiteDir, f), 'utf8')).join('\n');
for (const unit of shipping) {
    if (!rankingText.includes(unit.name)) warn('tests/rankings', `no ranking test names ${unit.name}`);
}

// --- Scripts ---
function script(args) {
    const label = `node ${args.join(' ')}`;
    console.log(`running ${label} ...`);
    const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
    if (result.status !== 0) {
        error(label, `exit ${result.status}:\n      ${output.split('\n').slice(-15).join('\n      ')}`);
    } else if (output.includes('KNOWN_RED (expected)')) {
        warn(label, 'passes with KNOWN_RED entries still pending');
    }
}
script(['generate-calibration.mjs', '--check']);
script(['generate-calibration.mjs', '--check', '--preview']);
if (FULL) {
    for (const suite of ['mechanics', 'rankings', 'recommendations', 'bucketing']) script([`test-${suite}.mjs`]);
    script(['calibration-check.mjs']);
    script(['documentation/doc-lint.mjs']);
}

// --- Report ---
console.log(`\nShipping (${PREVIEW ? 'preview agents' : `release ${tierNotes.release}`}): ${shipping.map(u => u.name).join(', ') || 'none'}`);
for (const level of ['error', 'warning']) {
    const list = issues.filter(i => i.level === level);
    if (!list.length) continue;
    console.log(`\n${level.toUpperCase()}S (${list.length})`);
    for (const { file, message } of list) console.log(`  ${file}: ${message}`);
}
const errors = issues.filter(i => i.level === 'error').length;
console.log(`\n${errors} error(s), ${issues.length - errors} warning(s).${FULL ? '' : ' Suites not run (use --full).'}`);

console.log(`
Check by hand:
  1. Boss walk done and approved for every new or changed boss.
  2. Tier moves have history notes, and agents who held have a hold note where the meta shifted.
  3. Reread displayText for every agent whose tier moved, the shipping agents, and any named above.
  4. banners.json matches the live banners.
  5. STATUS.md test table re-measured.
  6. test-plan.mjs run, if plan selection changed.
  7. Commit, deploy, then the Reddit and HoYoLAB post.`);
process.exit(errors ? 1 : 0);
