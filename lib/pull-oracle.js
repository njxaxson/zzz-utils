/**
 * Partner oracle for pull-recommendation sanity tests: the scorer's own view of who belongs
 * beside whom. For a unit x and a carry c, partnerRatio(x, c) is the best, over every boss, of
 * (best team holding both x and c) / (best team holding c). 1.0 means x is in c's best team on
 * some boss. Teams come from the full unit pool (upcoming units included), flex 2+ units joining
 * any pair, exactly as the pull engine's legality treats them.
 *
 * Scoring the corpus takes ~20s, so the result is cached in matchups/ (gitignored), keyed by a
 * hash of the scorer and both data files. A stale cache is rebuilt, never read.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadAllData } from './data.js';
import { buildTeams } from './team-pipeline.js';
import { scoreTeamForBoss } from '../app/public/lib/common/team-scorer.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INPUTS = ['app/public/lib/common/team-scorer.js', 'app/public/data/units.json', 'app/public/data/bosses.json'];
const CACHE = join(ROOT, 'matchups', '.pull-oracle-cache.json');

function fingerprint() {
    const h = createHash('sha256');
    for (const f of INPUTS) h.update(readFileSync(join(ROOT, f)));
    return h.digest('hex');
}

async function build() {
    const { units, bosses } = await loadAllData();
    const pool = units.filter(u => u.available !== false || u.upcoming === true || u.limited);
    const flex = pool.filter(u => (u.flex ?? 0) >= 2).map(u => u.name);
    const { threeCharTeams, teamLabels } = buildTeams(pool, flex);
    const ratios = {};
    for (const boss of bosses) {
        const best = new Map();
        const pair = new Map();
        for (const label of teamLabels) {
            const team = threeCharTeams[label];
            const score = scoreTeamForBoss(team, boss);
            if (!(score > 0)) continue;
            for (const u of team) {
                best.set(u.id, Math.max(best.get(u.id) ?? 0, score));
                for (const v of team) {
                    if (u === v) continue;
                    const k = `${u.id}|${v.id}`;
                    pair.set(k, Math.max(pair.get(k) ?? 0, score));
                }
            }
        }
        for (const [k, s] of pair) {
            const c = k.slice(k.indexOf('|') + 1);
            const r = Math.round((s / best.get(c)) * 1000) / 1000;
            if (r > (ratios[k] ?? 0)) ratios[k] = r;
        }
    }
    return ratios;
}

/** @returns {Promise<(x: {id: string}, c: {id: string}) => number>} */
export async function loadPartnerOracle() {
    const fp = fingerprint();
    let ratios = null;
    if (existsSync(CACHE)) {
        const cached = JSON.parse(readFileSync(CACHE, 'utf8'));
        if (cached.fingerprint === fp) ratios = cached.ratios;
    }
    if (!ratios) {
        ratios = await build();
        mkdirSync(dirname(CACHE), { recursive: true });
        writeFileSync(CACHE, JSON.stringify({ fingerprint: fp, ratios }));
    }
    return (x, c) => ratios[`${x.id}|${c.id}`] ?? 0;
}
