/**
 * Tier List Page
 * Renders agents in a grid: columns = Crit DPS / Anomaly DPS / Stun / Support, rows = tier levels.
 * Tier notes (why each agent sits where it does) come from data/tier-notes.json.
 * See documentation/features/tier-notes.md.
 */

import { ELEMENTS } from '../common/constants.js';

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

let notes = { recentSince: null, bands: {}, agents: {} };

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
    return [...String(entry.version).split('.').map(Number), entry.phase ?? 0];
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

// Every dated history entry, with the tier it moved from (null = debut).
function datedMoves(name) {
    const history = notes.agents[name]?.history ?? [];
    return history
        .map((entry, i) => ({ name, entry, from: history[i + 1]?.tier ?? null }))
        .filter(m => m.entry.version != null);
}

function moveDirection(move) {
    if (move.from == null) return 'new';
    return move.entry.tier < move.from ? 'up' : 'down';
}

function moveSymbol(move) {
    return { new: 'NEW', up: '↑', down: '↓' }[moveDirection(move)];
}

function moveText(move) {
    if (move.from == null) return `Debuted at T${move.entry.tier} in ${versionLabel(move.entry)}`;
    return `${moveSymbol(move)} from T${move.from} in ${versionLabel(move.entry)}`;
}

function newestEntry(moves) {
    return moves.reduce((best, m) => (!best || compareVersions(m.entry, best.entry) > 0 ? m : best), null);
}

// --- Grid ---

function createTierCard(unit, newestVersion) {
    const element = getUnitElement(unit);
    const initials = getInitials(unit.name);
    const note = notes.agents[unit.name];
    const latest = datedMoves(unit.name)[0];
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
        const tierUnits = units.filter(u => String(u.tier) === tier);
        if (tierUnits.length === 0) return '';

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
    // Within a version: `order` first (entries without one go last), then by name.
    const byOrder = (a, b) => (a.entry.order ?? Infinity) - (b.entry.order ?? Infinity) || a.name.localeCompare(b.name);
    for (const move of [...moves].sort((a, b) => compareVersions(b.entry, a.entry) || byOrder(a, b))) {
        const last = groups[groups.length - 1];
        if (last && compareVersions(last.version, move.entry) === 0) last.moves.push(move);
        else groups.push({ version: move.entry, moves: [move] });
    }

    const groupHtml = group => `
        <h3>${escapeHtml(versionLabel(group.version))}</h3>
        <ul>${group.moves.map(m => `
            <li><b>${escapeHtml(m.name)} ${m.from == null ? `debuts at T${m.entry.tier}` : `<span class="tier-move ${moveDirection(m)}">T${m.from} → T${m.entry.tier}</span>`}.</b>
                ${escapeHtml(m.entry.note ?? '')}</li>`).join('')}
        </ul>`;

    // Versions from `recentSince` on (inclusive) show; older ones fold into a <details>.
    const since = notes.recentSince != null ? { version: notes.recentSince } : null;
    const isRecent = group => !since || compareVersions(group.version, since) >= 0;
    const recent = groups.filter(isRecent).map(groupHtml).join('');
    const older = groups.filter(g => !isRecent(g));
    section.innerHTML = '<h2>Recent Changes</h2>' + recent + (older.length
        ? `<details class="tier-list-more"><summary>Earlier changes</summary>${older.map(groupHtml).join('')}</details>`
        : '');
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

async function init() {
    const [units, loadedNotes] = await Promise.all([
        fetch('./data/units.json').then(r => r.json()),
        fetch('./data/tier-notes.json').then(r => r.json()).catch(() => null)
    ]);
    if (loadedNotes) {
        notes = { recentSince: loadedNotes.recentSince ?? null, bands: loadedNotes.bands ?? {}, agents: loadedNotes.agents ?? {} };
    }

    // `?preview=true` also shows unreleased units and their notes, for debugging.
    const preview = new URLSearchParams(location.search).get('preview') === 'true';
    const available = units.filter(u => preview || u.available !== false);
    checkNotes(units);

    // Only notes for units on the page count, so a preview's history stays hidden with it.
    const shownNames = Object.keys(notes.agents).filter(name => available.some(u => u.name === name));
    const newestVersion = newestEntry(shownNames.flatMap(datedMoves))?.entry ?? null;
    renderTierList(available, newestVersion);
    renderBands();
    renderRecentChanges(shownNames);
    wirePanel(new Map(available.map(u => [u.id, u])));
}

init();
