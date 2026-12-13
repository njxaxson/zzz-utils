#!/usr/bin/env node
/**
 * Lint the documentation for history, measurement bookkeeping and size creep.
 *
 * Docs describe the code as it is today. Measurements and the story of a change belong in the
 * commit message. The rules are in CLAUDE.md under "Writing documentation".
 *
 * Usage (from the repo root):
 *   node documentation/doc-lint.mjs              lint everything; exit 1 on any failure
 *   node documentation/doc-lint.mjs --changed F  lint only the given files
 *   node documentation/doc-lint.mjs --report     also list budgets with >= 25% headroom
 *   node documentation/doc-lint.mjs --hook       PostToolUse hook: read the edited path from stdin
 *
 * Budgets live in doc-budgets.json (path -> bytes). This script never writes them.
 * features/ and issues/resolved/ carry no budget.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.dirname(DOCS);
const BUDGETS_FILE = path.join(DOCS, 'doc-budgets.json');
const CHANGELOG_DAYS = 30;
const CHANGELOG_MAX_BYTES = 8 * 1024;
const CHANGELOG_MAX_CHARS = 450;
const CHANGELOG_MAX_BULLETS = 2;
const CODE_NOTE_MAX_LINES = 25;
const RULING_MAX_LINES = 15;

const rel = p => path.relative(DOCS, p).split(path.sep).join('/');
const isResolved = r => r.startsWith('issues/resolved/');
const isFeature = r => r.startsWith('features/'); // specs of work to build: no byte budget

function walk(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else if (e.name.endsWith('.md')) out.push(p);
    }
    return out;
}

// GitHub-style heading anchor.
const slug = h => h.trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-');

const failures = [];
const fail = (file, line, rule, msg) => failures.push({ file, line, rule, msg });

const PATTERNS = {
    DATE: /\b20\d\d-\d\d-\d\d\b/,
    MEASURE: [
        /\b\d[\d,]*\s+(team-boss\s+)?rows\b/i,
        /\b\d[\d,]*\s+exceptions?\b/i,
        /\*\*Measured/,
        /\btried first\b/i,
        /\bTEST \d+\b[^.]*\b(was|went|tolerance)\b/,
    ],
    DELTA: /\d(\.\d+)?\s*(→|->)\s*[−-]?\d/,
    PROVENANCE: [/\((SCORE|PULL|DATA|ENG)-\d+/, /\(owner,/i, /\bused to\b/i, /\bno longer\b/i, /\bwas \d/],
};

// Per-line context: which section a line sits in.
function sections(lines) {
    const ctx = [];
    let inFront = lines[0] === '---', inCodeNotes = false, inFence = false;
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (inFront && i > 0 && l === '---') { ctx.push({ front: true }); inFront = false; continue; }
        if (/^```/.test(l)) inFence = !inFence;
        if (!inFence && /^## /.test(l)) inCodeNotes = /^## Code notes\b/.test(l);
        ctx.push({ front: inFront, codeNotes: inCodeNotes, fence: inFence });
    }
    return ctx;
}

function lintFile(abs) {
    const r = rel(abs);
    const text = fs.readFileSync(abs, 'utf8');
    const lines = text.split(/\r?\n/);
    const ctx = sections(lines);
    const isIssue = r.startsWith('issues/');
    const deltaDir = /^(notes|data-model|engine|concepts)\//.test(r);

    lines.forEach((l, i) => {
        const c = ctx[i], n = i + 1;
        if (c.front) return;
        const dateOk = /^(opened|closed):/.test(l) || (r === 'CHANGELOG.md' && /^\*\*/.test(l)) || (r === 'STATUS.md' && /Last verified/.test(l));
        if (!dateOk && PATTERNS.DATE.test(l)) fail(r, n, 'DATE', 'dates are history; put them in the commit message');
        if (!isIssue && PATTERNS.MEASURE.some(re => re.test(l))) fail(r, n, 'MEASURE', 'measurement bookkeeping belongs in the commit message');
        const prose = l.replace(/`[^`]*`/g, '');
        if ((c.codeNotes || deltaDir) && !c.fence && PATTERNS.DELTA.test(prose)) fail(r, n, 'DELTA', 'before→after numbers are history; state the current value');
        if (c.codeNotes && PATTERNS.PROVENANCE.some(re => re.test(prose))) fail(r, n, 'PROVENANCE', 'code notes describe today\'s code, not how it got here');
    });

    // Entry length: code notes, adjudications, pitfalls.
    const entryRules = [];
    if (r === 'notes/adjudications.md') entryRules.push({ re: /^###? /, max: RULING_MAX_LINES, what: 'adjudication' });
    if (r === 'notes/known-pitfalls.md') entryRules.push({ re: /^## /, max: RULING_MAX_LINES, what: 'pitfall' });
    let start = -1, rule = null;
    const close = end => {
        if (start < 0) return;
        const body = lines.slice(start + 1, end).filter(x => x.trim()).length;
        if (body > rule.max) fail(r, start + 1, 'NOTE-LEN', `${rule.what} is ${body} lines (max ${rule.max})`);
    };
    lines.forEach((l, i) => {
        if (!/^#{1,6} /.test(l) || ctx[i].fence) return;
        close(i);
        start = -1;
        if (ctx[i].codeNotes && /^### .*\[[A-Z]{2,5}-\d{2}\]/.test(l)) { start = i; rule = { max: CODE_NOTE_MAX_LINES, what: 'code note' }; }
        else for (const er of entryRules) if (er.re.test(l)) { start = i; rule = er; }
    });
    close(lines.length);

    if (r === 'CHANGELOG.md') lintChangelog(r, lines, text);
    if (r.startsWith('features/') && /\*\*Status:\*\*[^\n]*\b(implemented|shipped)\b/i.test(text))
        fail(r, 1, 'FEATURE', 'shipped spec: move it to issues/resolved/');
}

function lintChangelog(r, lines, text) {
    if (Buffer.byteLength(text.replace(/\r/g, '')) > CHANGELOG_MAX_BYTES) fail(r, 1, 'CHANGELOG', `file is ${Buffer.byteLength(text.replace(/\r/g, ''))} bytes (max ${CHANGELOG_MAX_BYTES})`);
    const cutoff = Date.now() - CHANGELOG_DAYS * 86400e3;
    const entries = [];
    lines.forEach((l, i) => {
        const m = /^\*\*.*?(20\d\d-\d\d-\d\d)/.exec(l);
        if (m) entries.push({ line: i, date: m[1] });
    });
    entries.forEach((e, k) => {
        const body = lines.slice(e.line, k + 1 < entries.length ? entries[k + 1].line : lines.length);
        const chars = body.join(' ').replace(/\s+/g, ' ').trim().length;
        const bullets = body.filter(x => /^\s*[*-] /.test(x)).length;
        if (Date.parse(e.date) < cutoff) fail(r, e.line + 1, 'CHANGELOG', `entry from ${e.date} is older than ${CHANGELOG_DAYS} days; delete it`);
        if (bullets > CHANGELOG_MAX_BULLETS || chars > CHANGELOG_MAX_CHARS)
            fail(r, e.line + 1, 'CHANGELOG', `entry is ${chars} chars / ${bullets} bullets (max ${CHANGELOG_MAX_CHARS} / ${CHANGELOG_MAX_BULLETS})`);
    });
}

function lintBudgets(files, report) {
    if (!fs.existsSync(BUDGETS_FILE)) return;
    const budgets = JSON.parse(fs.readFileSync(BUDGETS_FILE, 'utf8'));
    for (const abs of files) {
        const r = rel(abs);
        if (!r.endsWith('.md') || isResolved(r) || isFeature(r)) continue;
        const size = Buffer.byteLength(fs.readFileSync(abs, 'utf8').replace(/\r/g, '')); // LF bytes, so CRLF checkouts agree
        const b = budgets[r];
        if (b === undefined) fail(r, 1, 'BUDGET', 'no budget in doc-budgets.json; add one at most 6144 (issue) or 8192 (other)');
        else if (size > b) fail(r, 1, 'BUDGET', `${size} bytes, budget ${b}: cut before adding`);
        else if (report && size < b * 0.75) console.log(`headroom  ${r}: ${size} of ${b}`);
    }
}

function headingAnchors(abs, cache) {
    if (!cache.has(abs)) {
        const t = fs.readFileSync(abs, 'utf8');
        cache.set(abs, new Set([...t.matchAll(/^#{1,6}\s+(.*)$/gm)].map(m => slug(m[1]))));
    }
    return cache.get(abs);
}

function lintLinks(files) {
    const cache = new Map();
    for (const abs of files) {
        const t = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
        t.forEach((l, i) => {
            for (const m of l.matchAll(/\]\(([^)#\s]*)(#[^)\s]+)?\)/g)) {
                const [, target, anchor] = m;
                if (target && !target.endsWith('.md')) continue;
                if (/^[a-z]+:/i.test(target)) continue;
                const dest = target ? path.resolve(path.dirname(abs), target) : abs;
                const where = path.relative(REPO, abs).split(path.sep).join('/');
                if (!fs.existsSync(dest)) { fail(where, i + 1, 'LINK', `missing file ${target}`); continue; }
                if (anchor && !headingAnchors(dest, cache).has(anchor.slice(1))) fail(where, i + 1, 'LINK', `missing anchor ${target}${anchor}`);
            }
        });
    }
}

function lintTags(docFiles) {
    const headings = new Map();
    for (const abs of docFiles) {
        for (const m of fs.readFileSync(abs, 'utf8').matchAll(/^#{1,6} .*?\[([A-Z]{2,5}-\d{2})\]/gm)) headings.set(m[1], rel(abs));
    }
    const sources = [path.join(REPO, 'app/public/lib'), path.join(REPO, 'lib')]
        .filter(fs.existsSync).flatMap(d => walkJs(d))
        .concat(fs.readdirSync(REPO).filter(f => /\.(m?js)$/.test(f)).map(f => path.join(REPO, f)));
    const used = new Set();
    for (const f of sources) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\[([A-Z]{3,5}-\d{2})\]/g)) used.add(m[1]);
    for (const t of used) if (!headings.has(t)) fail('reference/TAGS.md', 1, 'TAG', `[${t}] is used in source but has no heading`);
    const tags = path.join(DOCS, 'reference/TAGS.md');
    fs.readFileSync(tags, 'utf8').split(/\r?\n/).forEach((l, i) => {
        const m = /^\| `\[([A-Z]+-\d+)\]` \| `\.\.\/([^`]+)`/.exec(l);
        if (m && headings.get(m[1]) !== m[2]) fail('reference/TAGS.md', i + 1, 'TAG', `[${m[1]}] has no heading in ${m[2]}`);
    });
}

function walkJs(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walkJs(p, out);
        else if (/\.m?js$/.test(e.name)) out.push(p);
    }
    return out;
}

function main() {
    const args = process.argv.slice(2);
    const report = args.includes('--report');
    let changed = null;
    if (args.includes('--hook')) {
        let input;
        try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
        const p = input.tool_input?.file_path;
        if (!p) return 0;
        const abs = path.resolve(p);
        if (!abs.toLowerCase().startsWith((DOCS + path.sep).toLowerCase()) || !abs.endsWith('.md') || isResolved(rel(abs)) || !fs.existsSync(abs)) return 0;
        changed = [abs];
    } else if (args.includes('--changed')) {
        changed = args.slice(args.indexOf('--changed') + 1).filter(a => !a.startsWith('--')).map(a => path.resolve(a));
    }

    const allDocs = walk(DOCS).filter(p => !isResolved(rel(p)));
    const targets = changed ?? allDocs;
    targets.forEach(lintFile);
    lintBudgets(targets, report);
    lintLinks(changed ?? [...allDocs, path.join(REPO, 'CLAUDE.md')]);
    if (!changed || changed.some(p => rel(p) === 'reference/TAGS.md')) lintTags(allDocs);

    if (!failures.length) { if (!args.includes('--hook')) console.log('doc-lint: clean'); return 0; }
    const out = failures.map(f => `${f.file}:${f.line}  ${f.rule}  ${f.msg}`).join('\n');
    const byRule = Object.entries(failures.reduce((a, f) => (a[f.rule] = (a[f.rule] ?? 0) + 1, a), {}))
        .map(([k, v]) => `${k} ${v}`).join(', ');
    if (args.includes('--hook')) {
        console.error(`doc-lint failed on the file you just edited (rules: CLAUDE.md "Writing documentation"):\n${out}`);
        return 2;
    }
    console.log(`${out}\n\ndoc-lint: ${failures.length} failures (${byRule})`);
    return 1;
}

process.exitCode = main();
