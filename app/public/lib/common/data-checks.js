/**
 * Drift checks on the data files, shared by the pages (which log them) and release-check.mjs.
 * Everything here is DOM-free and returns a list of { level, file, message }.
 */

const PHASE_LABELS = { 1: 'first banner', 2: 'second banner' };

// `X[.Y[.B]]` → { version: 'X.Y', phase: B }. A missing Y is 0; a missing or 0 B means the whole patch.
export function parseVersionParam(value) {
    const m = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(value ?? '');
    return m ? { version: `${+m[1]}.${+(m[2] ?? 0)}`, phase: +(m[3] ?? 0) } : null;
}

// A release is an upper bound, so a patch with no banner means the end of the patch.
export function asUpperBound(r) {
    return r && (r.phase ? r : { ...r, phase: Infinity });
}

export function versionKey(entry) {
    const [major, minor = 0] = String(entry.version).split('.').map(Number);
    return [major, minor, entry.phase ?? 0];
}

export function versionLabel(entry) {
    const phase = PHASE_LABELS[entry.phase];
    return phase ? `${entry.version}, ${phase}` : String(entry.version);
}

// Patch-level comparison; an entry with no banner matches either banner of its patch.
export function comparePatch(a, b) {
    const [a1, a2] = versionKey(a), [b1, b2] = versionKey(b);
    return a1 - b1 || a2 - b2;
}

// Undated (baseline) entries always count; dated ones only up to the bound.
export function isReleasedBy(entry, bound) {
    if (!bound || entry.version == null) return true;
    const d = comparePatch(entry, bound);
    return d < 0 || (d === 0 && (entry.phase == null || entry.phase <= bound.phase));
}

// Every dated history entry, with the tier it moved from (null = debut). With no dated debut in
// the notes, the debut comes from units.json `released`, at the oldest known tier.
export function movesFor(name, history = [], unit) {
    const moves = history
        .map((entry, i) => ({ name, entry, from: history[i + 1]?.tier ?? null }))
        .filter(m => m.entry.version != null);
    const oldest = history[history.length - 1];
    if (unit?.released != null && (!oldest || oldest.version == null)) {
        moves.push({ name, entry: { version: String(unit.released), tier: oldest?.tier ?? unit.tier }, from: null });
    }
    return moves;
}

/** The notes and units.json agree, and every agent on the grid has a summary. */
export function checkNotes(units, agents, gridNames = []) {
    const issues = [];
    const add = message => issues.push({ level: 'error', file: 'tier-notes.json', message });
    const byName = new Map(units.map(u => [u.name, u]));
    for (const [name, note] of Object.entries(agents)) {
        const unit = byName.get(name);
        if (!unit) { add(`"${name}" matches no unit`); continue; }
        const tier = note.history?.[0]?.tier;
        if (tier != null && tier !== unit.tier) add(`${name}'s newest history tier is ${tier}, units.json says ${unit.tier}`);
    }
    for (const name of gridNames) {
        if (!agents[name]?.summary) add(`${name} has no summary`);
    }
    return issues;
}

/** An agent's debut and its `available` flag agree about the current release. */
export function checkRelease(units, agents, release) {
    if (!release) return [];
    const issues = [];
    for (const unit of units) {
        const debut = movesFor(unit.name, agents[unit.name]?.history, unit).at(-1);
        if (!debut) continue;
        const out = isReleasedBy(debut.entry, release);
        if (out === (unit.available === false)) {
            issues.push({ level: 'error', file: 'tier-notes.json',
                message: `${unit.name} debuts in ${versionLabel(debut.entry)}, but units.json says available: ${unit.available !== false}` });
        }
    }
    return issues;
}

// --- Ladders ---

const OPS = new Set(['>>', '>', '=', '~', ',']);

// "A > (B ~ C) >> [D, E]" → { items, ops }. An item is { t: 'name', n } | { t: 'set', names } | { t: 'grp', seq }.
export function parseLadder(src) {
    const toks = [];
    for (const m of src.matchAll(/\s*(>>|>|=|~|,|\(|\)|\[|\])\s*|([^>=~,()[\]]+)/g)) {
        const tok = (m[1] ?? m[2]).trim();
        if (tok) toks.push(tok);
    }
    let i = 0;
    const next = () => toks[i++];
    const expect = t => { if (next() !== t) throw new Error(`expected "${t}"`); };
    const name = () => {
        const t = next();
        if (t == null || OPS.has(t) || '()[]'.includes(t)) throw new Error(`expected a name, got "${t ?? 'end'}"`);
        return t;
    };
    function item() {
        if (toks[i] === '(') { next(); const s = seq(); expect(')'); return { t: 'grp', seq: s }; }
        if (toks[i] === '[') {
            next();
            const names = [name()];
            while (toks[i] === ',') { next(); names.push(name()); }
            expect(']');
            return { t: 'set', names };
        }
        return { t: 'name', n: name() };
    }
    function seq() {
        const items = [item()], ops = [];
        while (OPS.has(toks[i])) { ops.push(next()); items.push(item()); }
        return { items, ops };
    }
    const s = seq();
    if (i < toks.length) throw new Error(`unexpected "${toks[i]}"`);
    return s;
}

export function ladderNames(s) {
    return s.items.flatMap(it => it.t === 'name' ? [it.n] : it.t === 'set' ? it.names : ladderNames(it.seq));
}

/** Every ladder parses and names real agents once; every agent on the grid is covered. */
export function checkLadders(raw, unitNames, gridNames) {
    const issues = [];
    const add = message => issues.push({ level: 'error', file: 'ladders.json', message });
    const ids = new Set(), covered = new Set();
    for (const l of raw ?? []) {
        if (ids.has(l.id)) add(`${l.id}: duplicate id`);
        ids.add(l.id);
        let onIt;
        try { onIt = ladderNames(parseLadder(l.ladder ?? '')); } catch (e) { add(`${l.id}: ${e.message}`); continue; }
        const refs = l.refs ?? [];
        for (const n of new Set([...onIt, ...refs])) if (!unitNames.has(n)) add(`${l.id}: "${n}" matches no unit`);
        for (const n of new Set(onIt.filter((n, i) => onIt.indexOf(n) !== i))) add(`${l.id}: ${n} appears twice`);
        for (const n of [...onIt, ...refs]) covered.add(n);
    }
    for (const n of gridNames) if (!covered.has(n)) add(`${n} is on no ladder and in no refs`);
    return issues;
}

/** Logs a check's issues in the browser console. */
export function logIssues(issues) {
    for (const { file, message } of issues) console.warn(`${file}: ${message}`);
}
