/**
 * Tier-list ladders: the string syntax in data/ladders.json, and how a ladder is drawn.
 * Syntax and rules: documentation/ux/ladders.md.
 */

import { parseLadder, ladderNames, checkLadders, logIssues } from '../common/data-checks.js';

export { parseLadder, ladderNames };

// When a skipped agent sat between two operators, its neighbours join with the stronger one.
const STRENGTH = { '>>': 4, '>': 3, '~': 2, ',': 1, '=': 0 };
// Never rotated, on desktop or phone. A comma inside `()` means order without a gap claim.
const SYMBOL = { '>': '›', '>>': '»', '=': '=', '~': '≈', ',': '›' };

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

// Parses every ladder, logging anything that would draw wrong. A ladder that won't parse is left out.
export function loadLadders(raw, unitNames, gridNames) {
    logIssues(checkLadders(raw, unitNames, gridNames));
    return (raw ?? []).flatMap(l => {
        let ast;
        try { ast = parseLadder(l.ladder ?? ''); } catch { return []; }
        return [{ ...l, refs: l.refs ?? [], ast, names: new Set(ladderNames(ast)) }];
    });
}

// Ladder order: ladders naming the agent in refs, then ladders the agent is on; file order within each.
export function laddersFor(ladders, name, shown) {
    const onIt = l => ladderNames(pruneLadder(l.ast, shown)).includes(name);
    return [...ladders.filter(l => l.refs.includes(name)), ...ladders.filter(l => !l.refs.includes(name) && onIt(l))];
}
