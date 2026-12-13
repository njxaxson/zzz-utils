/**
 * Tier List Page
 * Renders agents in a grid: columns = Crit DPS / Anomaly DPS / Stun / Support, rows = tier levels.
 * Tier notes (why each agent sits where it does) come from data/tier-notes.json; ladders (who ranks
 * above whom, and why that explains a tier) from data/ladders.json. See documentation/ux/ladders.md.
 */

import { ELEMENTS } from '../common/constants.js';
import { isShown, PREVIEW } from '../common/preview.js';
import { loadLadders, laddersFor, pruneLadder, drawLadderRow, drawLadderColumn } from './tier-ladders.js';

const TIERS = ['0', '0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4'];

const COLUMNS = [
    { id: 'crit', label: 'Crit DPS', matchFn: unit => hasRole(unit, ['attack', 'rupture', 'armorer']) },
    { id: 'anomaly', label: 'Anomaly DPS', matchFn: unit => hasRole(unit, ['anomaly']) },
    { id: 'stun', label: 'Stun', matchFn: unit => hasRole(unit, ['stun']) },
    { id: 'support', label: 'Support', matchFn: unit => hasRole(unit, ['support', 'defense']) }
];

const PHASE_LABELS = { 1: 'first banner', 2: 'second banner' };

// Matches the 768px phone breakpoint: the note panel is a bottom sheet at or below it.
const SHEET_QUERY = window.matchMedia('(max-width: 768px)');

let notes = { bands: {}, agents: {} };

// `X[.Y[.B]]` → { version: 'X.Y', phase: B }. A missing Y is 0; a missing or 0 B means the whole patch.
function parseVersionParam(value) {
    const m = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(value ?? '');
    return m ? { version: `${+m[1]}.${+(m[2] ?? 0)}`, phase: +(m[3] ?? 0) } : null;
}

// A release is an upper bound, so a patch with no banner means the end of the patch.
function asUpperBound(r) {
    return r && (r.phase ? r : { ...r, phase: Infinity });
}

const PARAMS = new URLSearchParams(location.search);
// The page shows `since`..`release`, both inclusive; set in init(). The URL's `?release` / `?since`
// override tier-notes.json's. `?release` overrides `?preview`; the file's default yields to it.
let RELEASE = null;
let SINCE = null;

let unitByName = new Map();

function hasRole(unit, roles) {
    return unit.tags.some(tag => roles.includes(tag));
}

function getUnitElement(unit) {
    return unit.tags.find(tag => ELEMENTS.includes(tag)) || 'unknown';
}

function getInitials(name) {
    return name.split(/[\s-]+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// --- History ---

function versionKey(entry) {
    const [major, minor = 0] = String(entry.version).split('.').map(Number);
    return [major, minor, entry.phase ?? 0];
}

function compareVersions(a, b) {
    const ka = versionKey(a), kb = versionKey(b);
    for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
        const d = (ka[i] ?? 0) - (kb[i] ?? 0);
        if (d !== 0) return d;
    }
    return 0;
}

function versionLabel(entry) {
    const phase = PHASE_LABELS[entry.phase];
    return phase ? `${entry.version}, ${phase}` : String(entry.version);
}

// Patch-level comparison; an entry with no banner matches either banner of its patch.
function comparePatch(a, b) {
    const [a1, a2] = versionKey(a), [b1, b2] = versionKey(b);
    return a1 - b1 || a2 - b2;
}

// Undated (baseline) entries always count; dated ones only up to the release.
function isReleased(entry, bound = RELEASE) {
    if (!bound || entry.version == null) return true;
    const d = comparePatch(entry, bound);
    return d < 0 || (d === 0 && (entry.phase == null || entry.phase <= bound.phase));
}

function isSince(entry, since) {
    const d = comparePatch(entry, since);
    return d > 0 || (d === 0 && (entry.phase == null || entry.phase >= (since.phase ?? 0)));
}

// Every dated history entry, with the tier it moved from (null = debut). With no dated debut in
// the notes, the debut comes from units.json `released`, at the oldest known tier.
function allMoves(name) {
    const history = notes.agents[name]?.history ?? [];
    const moves = history
        .map((entry, i) => ({ name, entry, from: history[i + 1]?.tier ?? null }))
        .filter(m => m.entry.version != null);
    const unit = unitByName.get(name);
    const oldest = history[history.length - 1];
    if (unit?.released != null && (!oldest || oldest.version == null)) {
        moves.push({ name, entry: { version: String(unit.released), tier: oldest?.tier ?? unit.tier }, from: null });
    }
    return moves;
}

// The moves up to the release.
function datedMoves(name) {
    return allMoves(name).filter(m => isReleased(m.entry));
}

// The units on the page, at their tier as of the release. With none (a preview), `isShown` decides.
function unitsAsOf(units) {
    if (!RELEASE) return units.filter(isShown);
    return units.flatMap(unit => {
        const debut = allMoves(unit.name).at(-1);
        if (debut ? !isReleased(debut.entry) : unit.available === false) return [];
        const current = (notes.agents[unit.name]?.history ?? []).find(entry => isReleased(entry));
        return [{ ...unit, tier: current?.tier ?? unit.tier }];
    });
}

// A hold is an entry at the same tier as the one before it: "X remains at T#".
function moveDirection(move) {
    if (move.from == null) return 'new';
    if (move.entry.tier === move.from) return 'hold';
    return move.entry.tier < move.from ? 'up' : 'down';
}

// Dated moves that change a tier (debuts included). Holds never earn a badge.
function tierMoves(name) {
    return datedMoves(name).filter(m => moveDirection(m) !== 'hold');
}

function moveSymbol(move) {
    return { new: 'NEW', up: '↑', down: '↓' }[moveDirection(move)];
}

function moveText(move) {
    if (move.from == null) return `Debuted at T${move.entry.tier} in ${versionLabel(move.entry)}`;
    return `${moveSymbol(move)} from T${move.from} in ${versionLabel(move.entry)}`;
}

// The bold Recent Changes phrase after the agent's name.
function moveLine(move) {
    const tier = `T${move.entry.tier}`;
    switch (moveDirection(move)) {
        case 'new': return `debuts at ${tier}`;
        case 'hold': return `<span class="tier-move hold">remains at ${tier}</span>`;
        default: return `<span class="tier-move ${moveDirection(move)}">T${move.from} → ${tier}</span>`;
    }
}

function newestEntry(moves) {
    return moves.reduce((best, m) => (!best || compareVersions(m.entry, best.entry) > 0 ? m : best), null);
}

// --- Grid ---

function avatarHtml(unit) {
    const initials = getInitials(unit.name);
    return unit.image
        ? `<img class="unit-avatar" src="${unit.image}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="unit-initials" style="display:none">${initials}</span>`
        : `<span class="unit-initials">${initials}</span>`;
}

function createTierCard(unit, newestVersion) {
    const element = getUnitElement(unit);
    const note = notes.agents[unit.name];
    const latest = tierMoves(unit.name)[0];
    const isFresh = latest && newestVersion && compareVersions(latest.entry, newestVersion) === 0;
    const summary = note?.summary ?? notes.bands[String(unit.tier)]?.text ?? '';
    const badgeHtml = isFresh
        ? `<span class="tier-move-badge ${moveDirection(latest)}" aria-label="${escapeHtml(moveText(latest))}">${{ new: 'NEW', up: '▲', down: '▼' }[moveDirection(latest)]}</span>`
        : '';

    return `
        <button type="button" class="unit-card element-${element}" data-unit="${unit.id}" aria-haspopup="dialog"
                title="${escapeHtml(summary)}${summary ? ' — ' : ''}Click for details">
            ${avatarHtml(unit)}${badgeHtml}
            <span class="unit-name">${unit.name}</span>
        </button>
    `;
}

function renderTierList(units, newestVersion) {
    const grid = document.getElementById('tier-list-grid');

    const headerRow = `
        <div class="tier-list-header tier-label-cell"></div>
        ${COLUMNS.map(col => `<div class="tier-list-header">${col.label}</div>`).join('')}
    `;

    const rows = TIERS.map(tier => {
        // Every band shows, even empty, so as-of views keep the full scale.
        const tierUnits = units.filter(u => String(u.tier) === tier);

        const band = notes.bands[tier];
        const tierLabel = `<div class="tier-label-cell"><button type="button" class="tier-label" data-tier="${tier}" aria-haspopup="dialog"
            title="${band ? escapeHtml(band.label) + ' — ' : ''}Click for details">T${tier}</button></div>`;

        const cells = COLUMNS.map((col, idx) => {
            const cellUnits = tierUnits
                .filter(col.matchFn)
                .sort((a, b) => a.name.localeCompare(b.name));
            return `<div class="tier-cell" data-col="${idx}">${cellUnits.map(u => createTierCard(u, newestVersion)).join('')}</div>`;
        }).join('');

        return `<div class="tier-row" data-tier="${tier}">${tierLabel}${cells}</div>`;
    }).join('');

    grid.innerHTML = headerRow + rows;
    fitColumns();
}

// --- Column fitting ---
// Widths come from tile capacity, not fixed floors: count how many tiles fit in one row at this
// width, hand them out to the columns so the fewest tier rows wrap, and share the leftover equally.

const FIT_EPSILON = 0.5; // px of headroom per column, so sub-pixel rounding never wraps a tile

// The per-column tiles-per-row that minimises total grid height. A tier row is as tall as its
// tallest cell, so wrapping a column only costs where that column is the tallest.
function allocateCaps(counts, total) {
    const maxes = COLUMNS.map((_, c) => Math.max(1, ...counts.map(row => row[c])));
    const height = caps => counts.reduce(
        (sum, row) => sum + Math.max(1, ...row.map((n, c) => Math.ceil(n / caps[c]))), 0);

    let best = null;
    const caps = [];
    const search = (c, left) => {
        if (c === COLUMNS.length) {
            const candidate = { caps: [...caps], height: height(caps), used: caps.reduce((a, b) => a + b, 0) };
            if (!best || candidate.height < best.height
                || (candidate.height === best.height && candidate.used > best.used)) best = candidate;
            return;
        }
        // Leave at least one tile for every column still to come.
        for (let cap = 1; cap <= Math.min(maxes[c], left - (COLUMNS.length - 1 - c)); cap++) {
            caps[c] = cap;
            search(c + 1, left - cap);
        }
    };
    search(0, total);
    return best.caps;
}

let lastFitWidth = -1;

function fitColumns() {
    const grid = document.getElementById('tier-list-grid');
    const cells = [...grid.querySelectorAll('.tier-row')].map(row => [...row.querySelectorAll('.tier-cell')]);
    if (!cells.length) return;
    lastFitWidth = grid.clientWidth;

    const counts = cells.map(row => row.map(cell => cell.querySelectorAll('.unit-card').length));
    const styles = cells[0].map(cell => getComputedStyle(cell));
    const gap = parseFloat(styles[0].columnGap) || 0;
    const tile = grid.querySelector('.unit-card')?.offsetWidth || 56;
    // Padding and left margin sit inside the track, around the tiles.
    const overhead = styles.map(s => parseFloat(s.paddingLeft) + parseFloat(s.paddingRight)
        + parseFloat(s.marginLeft) + FIT_EPSILON);
    const label = parseFloat(getComputedStyle(grid).gridTemplateColumns) || 0;

    const free = grid.clientWidth - label - overhead.reduce((a, b) => a + b, 0);
    const capacity = Math.floor((free + COLUMNS.length * gap) / (tile + gap));
    if (capacity < COLUMNS.length) { // Too narrow for a tile per column: the stylesheet's fr columns take over.
        grid.style.gridTemplateColumns = '';
        return;
    }

    const caps = allocateCaps(counts, capacity);
    const content = caps.map(cap => cap * tile + (cap - 1) * gap);
    const slack = Math.max(0, free - content.reduce((a, b) => a + b, 0)) / COLUMNS.length;
    const widths = content.map((w, c) => Math.floor((w + overhead[c] + slack) * 100) / 100);
    grid.style.gridTemplateColumns = `max-content ${widths.map(w => `${w}px`).join(' ')}`;
}

// Re-fit when the grid's width changes. Deferred out of the callback: refitting changes row
// heights, and the observer would otherwise be notified of that inside its own callback.
function watchGridWidth() {
    const grid = document.getElementById('tier-list-grid');
    new ResizeObserver(() => {
        if (grid.clientWidth !== lastFitWidth) setTimeout(fitColumns);
    }).observe(grid);
}

// --- Intro and Recent Changes ---

function renderBands() {
    const list = document.getElementById('tier-band-list');
    list.innerHTML = TIERS.filter(t => notes.bands[t]).map(t => `
        <dt><span class="tier-label" data-tier="${t}">T${t}</span> ${escapeHtml(notes.bands[t].label)}</dt>
        <dd>${escapeHtml(notes.bands[t].text)}</dd>
    `).join('');
}

function renderRecentChanges(shownNames) {
    const section = document.getElementById('recent-changes');
    const moves = shownNames.flatMap(datedMoves);

    const groups = [];
    // Within a version: debuts (best tier first), then promotions, demotions and holds; then `order`
    // (unset goes last), then name.
    const KIND = { new: 0, up: 1, down: 2, hold: 3 };
    const byOrder = (a, b) => KIND[moveDirection(a)] - KIND[moveDirection(b)]
        || (a.from == null && b.from == null ? a.entry.tier - b.entry.tier : 0)
        || (a.entry.order ?? Infinity) - (b.entry.order ?? Infinity) || a.name.localeCompare(b.name);
    for (const move of [...moves].sort((a, b) => compareVersions(b.entry, a.entry) || byOrder(a, b))) {
        const last = groups[groups.length - 1];
        if (last && compareVersions(last.version, move.entry) === 0) last.moves.push(move);
        else groups.push({ version: move.entry, moves: [move] });
    }

    const groupHtml = group => `
        <h3>${escapeHtml(versionLabel(group.version))}</h3>
        <ul>${group.moves.map(m => `
            <li><b>${escapeHtml(m.name)} ${moveLine(m)}.</b>
                ${escapeHtml(m.entry.note ?? '')}</li>`).join('')}
        </ul>`;

    // Only versions from `SINCE` on, inclusive. Nothing earlier shows.
    const shown = groups.filter(group => !SINCE || isSince(group.version, SINCE));
    section.innerHTML = '<h2>Recent Changes</h2>' + (shown.map(groupHtml).join('') || '<p>No tier changes in this range.</p>');
}

// --- Note panel ---

const panel = document.getElementById('tier-note');
const backdrop = document.getElementById('tier-note-backdrop');
let opener = null;

function unitNoteHtml(unit) {
    const note = notes.agents[unit.name] ?? {};
    const band = notes.bands[String(unit.tier)];
    const detail = note.detail?.length ? note.detail : (band ? [band.text] : []);
    return `
        <div class="tier-note-head">
            <span class="tier-label tier-note-chip" data-tier="${unit.tier}">T${unit.tier}</span>
            <h3 id="tier-note-title">${escapeHtml(unit.name)}</h3>
            <button type="button" class="tier-note-close" aria-label="Close">×</button>
        </div>
        ${note.summary ? `<p class="tier-note-summary">${escapeHtml(note.summary)}</p>` : ''}
        ${detail.map(p => `<p>${escapeHtml(p)}</p>`).join('')}
        <a class="tier-note-link" href="agent-detail.html?agents=${unit.id}">Teams with ${escapeHtml(unit.name)} →</a>
    `;
}

function bandNoteHtml(tier) {
    const band = notes.bands[tier];
    return `
        <div class="tier-note-head">
            <span class="tier-label tier-note-chip" data-tier="${tier}">T${tier}</span>
            <h3 id="tier-note-title">${escapeHtml(band?.label ?? `Tier ${tier}`)}</h3>
            <button type="button" class="tier-note-close" aria-label="Close">×</button>
        </div>
        <p>${escapeHtml(band?.text ?? '')}</p>
    `;
}

function positionPanel(anchor) {
    if (SHEET_QUERY.matches) {
        panel.style.left = panel.style.top = '';
        return;
    }
    const margin = 8;
    // An open ladder tray's top edge counts as the bottom of the window.
    const floor = window.innerHeight - (tray.classList.contains('open') ? tray.offsetHeight : 0);
    let rect = anchor.getBoundingClientRect();
    if (rect.bottom > floor - margin) {
        window.scrollBy(0, rect.top - Math.max(80, (floor - rect.height) / 3));
        rect = anchor.getBoundingClientRect();
    }
    const width = panel.offsetWidth, height = panel.offsetHeight;
    const left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
    const below = rect.bottom + margin;
    const top = below + height <= floor - margin || rect.top - height - margin < margin
        ? below
        : rect.top - height - margin;
    panel.style.left = `${left + window.scrollX}px`;
    panel.style.top = `${top + window.scrollY}px`;
}

// --- Deep links: #miyabi, #ye-shunguang, #t0.5 ---

// Built from the display name, since some ids are cryptic (Remielle is `ramiel`).
function unitSlug(unit) {
    return unit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function setHash(hash) {
    const base = location.pathname + location.search;
    history.replaceState(null, '', hash ? `${base}#${hash}` : base);
}

function openPanel(anchor, html, hash) {
    if (opener === anchor) { closePanel(); return; }
    opener?.setAttribute('aria-expanded', 'false');
    opener = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    panel.innerHTML = html;
    panel.hidden = false;
    backdrop.hidden = !SHEET_QUERY.matches;
    positionPanel(anchor);
    panel.focus();
    setHash(hash);
}

function closePanel() {
    closeTray();
    if (!opener) return;
    panel.hidden = true;
    backdrop.hidden = true;
    opener.setAttribute('aria-expanded', 'false');
    const returnTo = opener;
    opener = null;
    returnTo.focus();
    setHash(null);
}

// --- Ladders ---
// Desktop: a tray at the bottom of the window, one ladder at a time, tabbed. Phone: a Ladders list at
// the end of the note, each opening a full-screen vertical ladder.

let ladders = [];
let laddersOn = false;              // false on a `?release=` before the current release
let onPage = () => false;           // is this agent on the grid?
let tierOnPage = () => null;
let ladderId = null;                // the open tab; kept when a tray portrait switches agents
let ladderAgent = null;
let pendingUnit = null;             // the agent to open once the phone ladder view has closed

const tray = document.createElement('aside');
tray.className = 'ladder-tray';
tray.setAttribute('aria-label', 'Ladders');
tray.innerHTML = `<div class="ladder-tray-inner"><div class="button-group ladder-tabs"></div><p class="ladder-desc"></p>
    <div class="ladder-body"></div><button type="button" class="tier-note-close ladder-close" aria-label="Close ladders">×</button></div>`;
const ladderView = document.createElement('div');
ladderView.className = 'ladder-view';
ladderView.setAttribute('role', 'dialog');
ladderView.setAttribute('aria-label', 'Ladder');

function agentLadders(name) {
    return laddersOn ? laddersFor(ladders, name, onPage) : [];
}

function ladderCard(name, me) {
    const unit = unitByName.get(name);
    return `<button type="button" class="unit-card element-${getUnitElement(unit)}${name === me ? ' ladder-me' : ''}" data-ladder-unit="${unit.id}"
        title="${escapeHtml(name)} · T${tierOnPage(name)}">${avatarHtml(unit)}<span class="unit-name">${escapeHtml(name)}</span></button>`;
}

function drawLadder(ladder, me, draw) {
    return draw(pruneLadder(ladder.ast, onPage), { tierOf: tierOnPage, card: n => ladderCard(n, me) });
}

function openTray(name) {
    const mine = agentLadders(name);
    if (!mine.length || SHEET_QUERY.matches) { closeTray(); return; }
    if (!mine.some(l => l.id === ladderId)) ladderId = mine[0].id;
    ladderAgent = name;
    const ladder = mine.find(l => l.id === ladderId);
    tray.querySelector('.ladder-tabs').innerHTML = mine.map(l =>
        `<button type="button" class="filter-btn${l.id === ladderId ? ' active' : ''}" data-ladder-tab="${l.id}">${escapeHtml(l.tab)}</button>`).join('');
    // Sized for the tallest of the agent's ladders, so switching tabs never makes the tray jump.
    const inner = tray.querySelector('.ladder-tray-inner');
    const show = l => {
        tray.querySelector('.ladder-desc').textContent = l.desc ?? '';
        tray.querySelector('.ladder-body').innerHTML = drawLadder(l, name, drawLadderRow);
    };
    inner.style.minHeight = '';
    let tallest = 0;
    for (const l of mine) { show(l); tallest = Math.max(tallest, inner.offsetHeight); }
    show(ladder);
    inner.style.minHeight = `${tallest}px`;
    tray.classList.add('open');
    // Bottom padding so nothing on the page is stuck under the tray.
    document.body.style.paddingBottom = `${tray.offsetHeight}px`;
}

function closeTray() {
    tray.classList.remove('open');
    document.body.style.paddingBottom = '';
    ladderAgent = null;
}

function noteLaddersHtml(name) {
    const mine = SHEET_QUERY.matches ? agentLadders(name) : [];
    if (!mine.length) return '';
    return `<div class="tier-note-ladders"><h4>Ladders</h4>${mine.map(l =>
        `<button type="button" class="tier-note-ladder" data-ladder="${l.id}"><span>${escapeHtml(l.tab)}</span></button>`).join('')}</div>`;
}

function openLadderView(id, name) {
    const ladder = ladders.find(l => l.id === id);
    ladderView.innerHTML = `<div class="ladder-view-head"><button type="button" class="ladder-back">‹ ${escapeHtml(name)}</button>
        <h2>${escapeHtml(ladder.tab)}</h2><p>${escapeHtml(ladder.desc ?? '')}</p></div>
        <div class="ladder-view-body">${drawLadder(ladder, name, drawLadderColumn)}</div>`;
    ladderView.scrollTop = 0;
    ladderView.classList.add('open');
    // A history entry, so the phone's back gesture returns to the note.
    if (!history.state?.ladder) history.pushState({ ladder: id }, '', location.href);
}

function closeLadderView() {
    ladderView.classList.remove('open');
}

function wirePanel(unitsById) {
    // The panel is positioned against the page, so it lives directly under <body>.
    document.body.append(backdrop, panel, tray, ladderView);

    const grid = document.getElementById('tier-list-grid');
    const openUnit = card => {
        const unit = unitsById.get(card.dataset.unit);
        if (opener !== card) openTray(unit.name);   // before placing the note, which sits clear of the tray
        openPanel(card, unitNoteHtml(unit) + noteLaddersHtml(unit.name), unitSlug(unit));
    };
    const gridCard = id => grid.querySelector(`.unit-card[data-unit="${id}"]`);
    const openBand = label => openPanel(label, bandNoteHtml(label.dataset.tier), `T${label.dataset.tier}`);

    grid.addEventListener('click', e => {
        const card = e.target.closest('.unit-card');
        if (card) { ladderId = null; openUnit(card); return; }   // a grid tile opens on the default ladder
        const label = e.target.closest('button.tier-label');
        if (label) openBand(label);
    });

    // Accepts the name slug or the raw id, any case, so #Miyabi and #ramiel both work.
    const bySlug = new Map();
    for (const unit of unitsById.values()) {
        bySlug.set(unitSlug(unit), unit);
        bySlug.set(unit.id.toLowerCase(), unit);
    }
    const openFromHash = () => {
        const key = decodeURIComponent(location.hash.slice(1)).trim().toLowerCase();
        if (!key) return;
        const unit = bySlug.get(key);
        const target = unit
            ? grid.querySelector(`.unit-card[data-unit="${unit.id}"]`)
            : grid.querySelector(`button.tier-label[data-tier="${key.replace(/^t/, '')}"]`);
        if (!target || opener === target) return;
        target.scrollIntoView({ block: 'center' });
        if (unit) openUnit(target); else openBand(target);
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    panel.addEventListener('click', e => {
        if (e.target.closest('.tier-note-close')) closePanel();
        const link = e.target.closest('[data-ladder]');
        if (link && opener) openLadderView(link.dataset.ladder, unitsById.get(opener.dataset.unit).name);
    });
    tray.addEventListener('click', e => {
        // Tabs and portraits re-render the tray, detaching the clicked button; keep the click from
        // reaching the document's outside-click rule, which would then see it as outside.
        e.stopPropagation();
        if (e.target.closest('.ladder-close')) { closeTray(); return; }
        const tab = e.target.closest('[data-ladder-tab]');
        if (tab) { ladderId = tab.dataset.ladderTab; openTray(ladderAgent); return; }
        // A portrait acts like that agent's grid tile; the tab stays if the agent is on that ladder.
        const card = e.target.closest('[data-ladder-unit]');
        const target = card && gridCard(card.dataset.ladderUnit);
        if (target && target !== opener) openUnit(target);
    });
    ladderView.addEventListener('click', e => {
        e.stopPropagation();
        if (e.target.closest('.ladder-back')) { history.back(); return; }
        const card = e.target.closest('[data-ladder-unit]');
        if (card) { pendingUnit = card.dataset.ladderUnit; history.back(); }   // back to the note, for that agent
    });
    window.addEventListener('popstate', () => {
        if (!ladderView.classList.contains('open')) return;
        closeLadderView();
        const target = pendingUnit && gridCard(pendingUnit);
        pendingUnit = null;
        if (target && target !== opener) openUnit(target);
    });
    backdrop.addEventListener('click', closePanel);
    document.addEventListener('click', e => {
        if (!opener || panel.contains(e.target) || opener.contains(e.target)) return;
        if (tray.contains(e.target) || ladderView.contains(e.target)) return;
        closePanel();
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (ladderView.classList.contains('open')) history.back();
        else closePanel();
    });
    // Crossing the phone breakpoint swaps tray for list: start clean.
    SHEET_QUERY.addEventListener('change', () => {
        if (ladderView.classList.contains('open')) history.back();
        closePanel();
    });
    window.addEventListener('resize', () => {
        if (ladderAgent) openTray(ladderAgent);   // wrapping changes with width, and so does the tallest ladder
        if (opener) positionPanel(opener);
    });
}

// --- Drift check ---

// Warns when the notes and units.json disagree. The only check: there are no UI tests.
function checkNotes(units) {
    const byName = new Map(units.map(u => [u.name, u]));
    for (const [name, note] of Object.entries(notes.agents)) {
        const unit = byName.get(name);
        if (!unit) { console.warn(`tier-notes.json: "${name}" matches no unit`); continue; }
        const tier = note.history?.[0]?.tier;
        if (tier != null && tier !== unit.tier) {
            console.warn(`tier-notes.json: ${name}'s newest history tier is ${tier}, units.json says ${unit.tier}`);
        }
    }
}

// Warns when an agent's debut and its `available` flag disagree about the default release.
function checkRelease(units, defaultRelease) {
    if (!defaultRelease) return;
    for (const unit of units) {
        const debut = allMoves(unit.name).at(-1);
        if (!debut) continue;
        const out = isReleased(debut.entry, defaultRelease);
        if (out === (unit.available === false)) {
            console.warn(`tier-notes.json: ${unit.name} debuts in ${versionLabel(debut.entry)}, but units.json says available: ${unit.available !== false}`);
        }
    }
}

async function init() {
    const [units, loadedNotes, loadedLadders] = await Promise.all([
        fetch('./data/units.json').then(r => r.json()),
        fetch('./data/tier-notes.json').then(r => r.json()).catch(() => null),
        fetch('./data/ladders.json').then(r => r.json()).catch(() => null)
    ]);
    if (loadedNotes) {
        notes = { bands: loadedNotes.bands ?? {}, agents: loadedNotes.agents ?? {} };
    }

    unitByName = new Map(units.map(u => [u.name, u]));

    const defaultRelease = asUpperBound(parseVersionParam(loadedNotes?.release));
    RELEASE = asUpperBound(parseVersionParam(PARAMS.get('release'))) ?? (PREVIEW ? null : defaultRelease);
    SINCE = parseVersionParam(PARAMS.get('since')) ?? parseVersionParam(loadedNotes?.since);
    checkRelease(units, defaultRelease);

    // `?preview=true` also shows unreleased units and their notes; a URL `?release` overrides it.
    const available = unitsAsOf(units);
    checkNotes(units);

    // Only units on the page count, so a hidden unit's history stays hidden with it.
    const shownNames = available.map(u => u.name);
    const newestVersion = newestEntry(shownNames.flatMap(tierMoves))?.entry ?? null;
    renderTierList(available, newestVersion);
    watchGridWidth();
    renderBands();
    renderRecentChanges(shownNames);

    // Ladders hold today's order, so a past release's tiers can't sit beside them; previews draw in place.
    const tiers = new Map(available.map(u => [u.name, u.tier]));
    onPage = name => tiers.has(name);
    tierOnPage = name => tiers.get(name);
    ladders = loadLadders(loadedLadders?.ladders, new Set(units.map(u => u.name)), shownNames);
    laddersOn = !(RELEASE && defaultRelease && (comparePatch(RELEASE, defaultRelease) < 0
        || (comparePatch(RELEASE, defaultRelease) === 0 && RELEASE.phase < defaultRelease.phase)));

    wirePanel(new Map(available.map(u => [u.id, u])));
}

init();
