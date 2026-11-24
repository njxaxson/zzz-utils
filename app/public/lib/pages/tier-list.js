/**
 * Tier List Page
 * Renders agents in a grid: columns = Crit DPS / Anomaly DPS / Stun / Support, rows = tier levels.
 * Tier notes (why each agent sits where it does) come from data/tier-notes.json.
 * See documentation/features/tier-notes.md.
 */

import { ELEMENTS } from '../common/constants.js';
import { isShown, PREVIEW } from '../common/preview.js';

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

function createTierCard(unit, newestVersion) {
    const element = getUnitElement(unit);
    const initials = getInitials(unit.name);
    const note = notes.agents[unit.name];
    const latest = tierMoves(unit.name)[0];
    const isFresh = latest && newestVersion && compareVersions(latest.entry, newestVersion) === 0;
    const summary = note?.summary ?? notes.bands[String(unit.tier)]?.text ?? '';

    const avatarHtml = unit.image
        ? `<img class="unit-avatar" src="${unit.image}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="unit-initials" style="display:none">${initials}</span>`
        : `<span class="unit-initials">${initials}</span>`;
    const badgeHtml = isFresh
        ? `<span class="tier-move-badge ${moveDirection(latest)}" aria-label="${escapeHtml(moveText(latest))}">${{ new: 'NEW', up: '▲', down: '▼' }[moveDirection(latest)]}</span>`
        : '';

    return `
        <button type="button" class="unit-card element-${element}" data-unit="${unit.id}" aria-haspopup="dialog"
                title="${escapeHtml(summary)}${summary ? ' — ' : ''}Click for details">
            ${avatarHtml}${badgeHtml}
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
    const rect = anchor.getBoundingClientRect();
    const width = panel.offsetWidth, height = panel.offsetHeight;
    const left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
    const below = rect.bottom + margin;
    const top = below + height <= window.innerHeight - margin || rect.top - height - margin < margin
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
    if (!opener) return;
    panel.hidden = true;
    backdrop.hidden = true;
    opener.setAttribute('aria-expanded', 'false');
    const returnTo = opener;
    opener = null;
    returnTo.focus();
    setHash(null);
}

function wirePanel(unitsById) {
    // The panel is positioned against the page, so it lives directly under <body>.
    document.body.append(backdrop, panel);

    const grid = document.getElementById('tier-list-grid');
    const openUnit = card => {
        const unit = unitsById.get(card.dataset.unit);
        openPanel(card, unitNoteHtml(unit), unitSlug(unit));
    };
    const openBand = label => openPanel(label, bandNoteHtml(label.dataset.tier), `T${label.dataset.tier}`);

    grid.addEventListener('click', e => {
        const card = e.target.closest('.unit-card');
        if (card) { openUnit(card); return; }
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
    });
    backdrop.addEventListener('click', closePanel);
    document.addEventListener('click', e => {
        if (opener && !panel.contains(e.target) && !opener.contains(e.target)) closePanel();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closePanel();
    });
    window.addEventListener('resize', () => { if (opener) positionPanel(opener); });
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
    const [units, loadedNotes] = await Promise.all([
        fetch('./data/units.json').then(r => r.json()),
        fetch('./data/tier-notes.json').then(r => r.json()).catch(() => null)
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
    wirePanel(new Map(available.map(u => [u.id, u])));
}

init();
