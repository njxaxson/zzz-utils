/**
 * Tier-list ladders: the string syntax in data/ladders.json, and how a ladder is drawn.
 * Syntax and rules: documentation/ux/ladders.md.
 */

const OPS = new Set(['>>', '>', '=', '~', ',']);
// When a skipped agent sat between two operators, its neighbours join with the stronger one.
const STRENGTH = { '>>': 4, '>': 3, '~': 2, ',': 1, '=': 0 };
// Never rotated, on desktop or phone. A comma inside `()` means order without a gap claim.
const SYMBOL = { '>': '›', '>>': '»', '=': '=', '~': '≈', ',': '›' };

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

// Drops agents the page doesn't show. An emptied group drops out.
export function pruneLadder(s, shown) {
    const items = [], ops = [];
    let pending = null;
    s.items.forEach((it, k) => {
        let kept = null;
        if (it.t === 'name') kept = shown(it.n) ? it : null;
        else if (it.t === 'set') { const names = it.names.filter(shown); kept = names.length ? { t: 'set', names } : null; }
        else { const inner = pruneLadder(it.seq, shown); kept = inner.items.length ? { t: 'grp', seq: inner } : null; }
        const op = [pending, k ? s.ops[k - 1] : null].filter(Boolean).sort((a, b) => STRENGTH[b] - STRENGTH[a])[0] ?? null;
        if (kept) { if (items.length) ops.push(op); items.push(kept); pending = null; }
        else pending = items.length ? op : null;
    });
    return { items, ops };
}

// --- Drawing ---
// `ctx` = { tierOf(name), card(name) }. Boxes come only from the string: a name is its own box, a
// `[]` set is one rung, a `()` group is one box; either splits per tier inside a frame.

function byTier(names, tierOf) {
    const m = new Map();
    for (const n of names) { const t = tierOf(n); if (!m.has(t)) m.set(t, []); m.get(t).push(n); }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
}

// A `()` group as boxes, one per run of same-tier members, each remembering the operator before it.
function groupBoxes(s, ctx) {
    const flat = [];
    (function walk(q, lead) {
        q.items.forEach((it, k) => {
            const op = k ? q.ops[k - 1] : lead;
            if (it.t === 'grp') walk(it.seq, op);
            else flat.push({ op, names: it.t === 'name' ? [it.n] : it.names });
        });
    })(s, null);
    const boxes = [];
    for (const m of flat) {
        const t = ctx.tierOf(m.names[0]);
        const html = m.names.map(ctx.card).join('');
        const last = boxes.at(-1);
        if (last && last.t === t) last.inner += `<span class="ladder-inop" data-op="${m.op}">${SYMBOL[m.op]}</span>${html}`;
        else boxes.push({ t, op: m.op, inner: html });
    }
    return boxes;
}

// One "rung" of the top-level sequence, as boxes plus the operators between them.
function rungBoxes(it, ctx) {
    if (it.t === 'name') return [{ t: ctx.tierOf(it.n), op: null, inner: ctx.card(it.n) }];
    if (it.t === 'set') return byTier(it.names, ctx.tierOf).map(([t, ns]) => ({ t, op: null, inner: ns.map(ctx.card).join('') }));
    return groupBoxes(it.seq, ctx);
}

// Desktop: left to right, the tier under each box.
export function drawLadderRow(s, ctx) {
    const op = o => `<span class="ladder-op" data-op="${o}">${SYMBOL[o]}</span>`;
    const box = b => `<div class="ladder-col" data-tier="${b.t}"><div class="ladder-box">${b.inner}</div><div class="ladder-cap">T${b.t}</div></div>`;
    const rungs = s.items.map((it, k) => {
        const boxes = rungBoxes(it, ctx);
        const html = boxes.map((b, j) => (j && b.op ? op(b.op) : '') + box(b)).join('');
        // Single-box rungs get an invisible frame so every tile sits at the same height.
        return (k ? op(s.ops[k - 1]) : '') + `<div class="ladder-frame${boxes.length > 1 ? '' : ' solo'}">${html}</div>`;
    });
    return `<div class="ladder-flow">${rungs.join('')}</div>`;
}

// Phone: top to bottom, best first, the tier label on the left like the grid.
export function drawLadderColumn(s, ctx) {
    const op = o => `<div class="ladder-vop" data-op="${o}">${SYMBOL[o]}</div>`;
    const row = b => `<div class="ladder-vrow" data-tier="${b.t}"><span class="tier-label" data-tier="${b.t}">T${b.t}</span><div class="ladder-box">${b.inner}</div></div>`;
    const rungs = s.items.map((it, k) => {
        const boxes = rungBoxes(it, ctx);
        const html = boxes.map((b, j) => (j && b.op ? op(b.op) : '') + row(b)).join('');
        return (k ? op(s.ops[k - 1]) : '') + `<div class="ladder-vframe${boxes.length > 1 ? '' : ' solo'}">${html}</div>`;
    });
    return `<div class="ladder-column">${rungs.join('')}</div>`;
}

// --- Drift check ---

// Parses every ladder and warns on anything that would draw wrong. The only check: there are no UI tests.
export function loadLadders(raw, unitNames, gridNames) {
    const ladders = [];
    const ids = new Set();
    for (const l of raw ?? []) {
        const where = `ladders.json: ${l.id}`;
        if (ids.has(l.id)) console.warn(`${where}: duplicate id`);
        ids.add(l.id);
        let ast;
        try { ast = parseLadder(l.ladder ?? ''); } catch (e) { console.warn(`${where}: ${e.message}`); continue; }
        const names = ladderNames(ast);
        const refs = l.refs ?? [];
        for (const n of new Set([...names, ...refs])) if (!unitNames.has(n)) console.warn(`${where}: "${n}" matches no unit`);
        for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) console.warn(`${where}: ${n} appears twice`);
        for (const n of refs.filter(r => names.includes(r))) console.warn(`${where}: ${n} is both on the ladder and in refs`);
        ladders.push({ ...l, refs, ast, names: new Set(names) });
    }
    for (const n of gridNames) {
        if (!ladders.some(l => l.names.has(n) || l.refs.includes(n))) console.warn(`ladders.json: ${n} is on no ladder and in no refs`);
    }
    return ladders;
}

// Ladder order: ladders naming the agent in refs, then ladders the agent is on; file order within each.
export function laddersFor(ladders, name, shown) {
    const onIt = l => ladderNames(pruneLadder(l.ast, shown)).includes(name);
    return [...ladders.filter(l => l.refs.includes(name)), ...ladders.filter(l => !l.refs.includes(name) && onIt(l))];
}
