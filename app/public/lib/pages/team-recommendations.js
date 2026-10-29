/**
 * Team Recommendations - Client-side Logic
 * Custom boss matchup: configure weaknesses, resistances, archetypes,
 * then find the top teams from the user's roster.
 */

import { writeStorage } from '../common/preview.js';
import { isSubdps } from '../common/pull-engine.js';
import { createStrengthLabelHtml, getStrengthRating } from '../common/strength-rating.js';
import { getRosterUnits, buildRosterTeams, scoreTeamsForBoss, requireCalibration } from '../common/team-pool.js';
import { createUnitCard } from '../common/team-card.js';
import { favoriteStarHtml, bindFavoriteStars, teamTilesHtml } from '../common/favorite-star.js';
import {
    initRoster, getUnitStates, getAllUnits, getCalibration,
    getUniversalUnitNames
} from '../common/roster-ui.js';
import { ELEMENTS, DPS_ROLES } from '../common/constants.js';

// ============================================================================
// CONSTANTS
// ============================================================================

const DPS_ARCHETYPES = DPS_ROLES;
const MIN_UNITS_REQUIRED = 3;
const PAGE_STORAGE_KEY = 'zzz-team-recommendations';
// Lumen isn't a real damage element — Lumen units morph their damage to a teammate's
// element via Attribute Mutation, so a boss can never be weak to or resist "Lumen" itself.
const BOSS_ELEMENTS = ELEMENTS.filter(e => e !== 'lumen');

// ============================================================================
// STATE
// ============================================================================

// Boss config
let selectedWeaknesses = [];
let selectedResistances = [];
let selectedArchetypes = [];

// Results
let resultLimit = 5;
let showVariations = false;
let lastResults = null;

// ============================================================================
// DATA LOADING
// ============================================================================

async function loadData() {
    try {
        await initRoster({
            containerSelector: '#roster-container',
            pageUrl: 'team-recommendations.html',
            onStateChange: () => savePageToStorage()
        });
        loadPageFromStorage();
        renderPageUI();
    } catch (error) {
        console.error('Failed to load data:', error);
        showError('Failed to load game data. Please refresh the page.');
    }
}

// ============================================================================
// LOCAL STORAGE
// ============================================================================

function savePageToStorage() {
    const data = {
        selectedWeaknesses,
        selectedResistances,
        selectedArchetypes,
        resultLimit,
        showVariations
    };
    writeStorage(PAGE_STORAGE_KEY, JSON.stringify(data));
}

function loadPageFromStorage() {
    try {
        const saved = localStorage.getItem(PAGE_STORAGE_KEY);
        if (saved) {
            const data = JSON.parse(saved);
            if (Array.isArray(data.selectedWeaknesses)) {
                selectedWeaknesses = data.selectedWeaknesses.filter(e => BOSS_ELEMENTS.includes(e));
            }
            if (Array.isArray(data.selectedResistances)) {
                selectedResistances = data.selectedResistances.filter(e => BOSS_ELEMENTS.includes(e));
            }
            if (Array.isArray(data.selectedArchetypes)) {
                selectedArchetypes = data.selectedArchetypes.filter(a => DPS_ARCHETYPES.includes(a));
            }
            if (typeof data.resultLimit === 'number') {
                resultLimit = data.resultLimit;
            }
            if (typeof data.showVariations === 'boolean') {
                showVariations = data.showVariations;
            }
        }
    } catch (e) {
        console.warn('Failed to load page state:', e);
    }
}

// ============================================================================
// BOSS OBJECT CONSTRUCTION
// ============================================================================

function buildCustomBoss() {
    let shill = null;
    let anti = [];
    
    const allSelected = selectedArchetypes.length === DPS_ARCHETYPES.length;
    const noneSelected = selectedArchetypes.length === 0;
    
    if (!allSelected && !noneSelected) {
        const deselected = DPS_ARCHETYPES.filter(a => !selectedArchetypes.includes(a));
        anti = deselected;
        
        if (selectedArchetypes.length === 1) {
            shill = selectedArchetypes[0];
        }
    }
    
    return {
        id: 'custom',
        name: 'Custom Boss',
        shortName: 'Custom Boss',
        favored: [],
        mechanics: {
            weaknesses: [...selectedWeaknesses],
            resistances: [...selectedResistances],
            shill,
            anti,
            assists: 1,
            shillIntensity: 1
        }
    };
}

// ============================================================================
// UI RENDERING
// ============================================================================

function renderPageUI() {
    applyBossConfigState();
    applyResultLimitState();
    setupEventListeners();
}

function applyBossConfigState() {
    // Apply weakness selections
    document.querySelectorAll('#weakness-toggles .element-toggle').forEach(btn => {
        const el = btn.dataset.element;
        btn.classList.toggle('active', selectedWeaknesses.includes(el));
    });
    
    // Apply resistance selections
    document.querySelectorAll('#resistance-toggles .element-toggle').forEach(btn => {
        const el = btn.dataset.element;
        btn.classList.toggle('active', selectedResistances.includes(el));
        btn.classList.toggle('disabled-by-weakness', selectedWeaknesses.includes(el));
        btn.disabled = selectedWeaknesses.includes(el);
    });
    
    // Apply archetype selections
    document.querySelectorAll('#archetype-toggles .archetype-toggle').forEach(btn => {
        btn.classList.toggle('active', selectedArchetypes.includes(btn.dataset.archetype));
    });
}

function applyResultLimitState() {
    document.querySelectorAll('#result-limit-toggle .filter-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.value) === resultLimit);
    });
    
    const variationsCheckbox = document.getElementById('show-variations');
    if (variationsCheckbox) variationsCheckbox.checked = showVariations;
}

// ============================================================================
// EVENT HANDLING
// ============================================================================

function setupEventListeners() {
    // Boss config: weaknesses
    document.querySelectorAll('#weakness-toggles .element-toggle').forEach(btn => {
        btn.addEventListener('click', () => handleWeaknessToggle(btn.dataset.element));
    });
    
    // Boss config: resistances
    document.querySelectorAll('#resistance-toggles .element-toggle').forEach(btn => {
        btn.addEventListener('click', () => handleResistanceToggle(btn.dataset.element));
    });
    
    // Boss config: archetypes
    document.querySelectorAll('#archetype-toggles .archetype-toggle').forEach(btn => {
        btn.addEventListener('click', () => handleArchetypeToggle(btn.dataset.archetype));
    });
    
    // Run button
    document.getElementById('run-btn').addEventListener('click', runRecommendations);
    
    // Result limit toggle
    document.querySelectorAll('#result-limit-toggle .filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            resultLimit = parseInt(btn.dataset.value);
            applyResultLimitState();
            savePageToStorage();
            if (lastResults) displayResults(lastResults);
        });
    });
    
    // Show variations checkbox
    const variationsCheckbox = document.getElementById('show-variations');
    if (variationsCheckbox) {
        variationsCheckbox.addEventListener('change', () => {
            showVariations = variationsCheckbox.checked;
            savePageToStorage();
            if (lastResults) displayResults(lastResults);
        });
    }
}

// ============================================================================
// BOSS CONFIG HANDLERS
// ============================================================================

function handleWeaknessToggle(element) {
    const idx = selectedWeaknesses.indexOf(element);
    if (idx >= 0) {
        selectedWeaknesses.splice(idx, 1);
    } else {
        selectedWeaknesses.push(element);
        // Remove from resistances if present (mutual exclusion)
        const resIdx = selectedResistances.indexOf(element);
        if (resIdx >= 0) selectedResistances.splice(resIdx, 1);
    }
    applyBossConfigState();
    savePageToStorage();
}

function handleResistanceToggle(element) {
    if (selectedWeaknesses.includes(element)) return;
    
    const idx = selectedResistances.indexOf(element);
    if (idx >= 0) {
        selectedResistances.splice(idx, 1);
    } else {
        selectedResistances.push(element);
    }
    applyBossConfigState();
    savePageToStorage();
}

function handleArchetypeToggle(archetype) {
    const idx = selectedArchetypes.indexOf(archetype);
    if (idx >= 0) {
        selectedArchetypes.splice(idx, 1);
    } else {
        selectedArchetypes.push(archetype);
    }
    applyBossConfigState();
    savePageToStorage();
}

// ============================================================================
// VALIDATION
// ============================================================================

function validate() {
    const errors = [];
    
    const availableUnits = getAvailableUnits();
    if (availableUnits.length < MIN_UNITS_REQUIRED) {
        errors.push(`Need at least ${MIN_UNITS_REQUIRED} available units (currently ${availableUnits.length})`);
    }
    
    return errors;
}

function showValidationErrors(errors) {
    const container = document.getElementById('validation-errors');
    container.innerHTML = '<ul>' + errors.map(e => `<li>${e}</li>`).join('') + '</ul>';
    container.style.display = 'block';
    container.style.animation = 'none';
    container.offsetHeight;
    container.style.animation = 'shake 0.3s ease-out';
}

function hideValidationErrors() {
    document.getElementById('validation-errors').style.display = 'none';
}

function showError(message) {
    showValidationErrors([message]);
}

// ============================================================================
// RECOMMENDATION ALGORITHM
// ============================================================================

function getAvailableUnits() {
    return getRosterUnits(getAllUnits(), getUnitStates());
}

function runRecommendations() {
    const errors = validate();
    if (errors.length > 0) {
        showValidationErrors(errors);
        return;
    }
    hideValidationErrors();
    
    const btn = document.getElementById('run-btn');
    btn.disabled = true;
    btn.textContent = 'CALCULATING...';
    
    setTimeout(() => {
        try {
            const results = calculateRecommendations();
            lastResults = results;
            displayResults(results);
        } catch (error) {
            console.error('Recommendation failed:', error);
            showError('Failed to calculate recommendations. Try adjusting your selections.');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Find Best Teams';
        }
    }, 50);
}

function calculateRecommendations() {
    const availableUnits = getAvailableUnits();
    const universalUnitNames = getUniversalUnitNames();
    const boss = buildCustomBoss();

    // Ranks teams of every archetype against ONE custom boss, so scores are CALIBRATED.
    const calibration = requireCalibration(getCalibration());

    console.group('Custom Boss Recommendations');
    console.log('Boss config:', boss);
    console.log('Available units:', availableUnits.length);
    console.log('Universal units:', universalUnitNames);
    
    const threeCharTeams = buildRosterTeams(availableUnits, universalUnitNames);
    console.log('Total 3-person teams:', Object.keys(threeCharTeams).length);
    
    const { viable: viableTeams, usedLenient } = scoreTeamsForBoss(threeCharTeams, boss, calibration);
    console.log(`Viable teams (${usedLenient ? 'lenient' : 'strict'}):`, viableTeams.length);
    
    console.log('Top teams:', viableTeams.slice(0, 5).map(t => `${t.label} (${t.score.toFixed(1)}, raw ${t.raw.toFixed(1)}, ${t.archetype ?? 'none'})`));
    console.groupEnd();
    
    return {
        teams: viableTeams,
        boss,
        usedLenient,
        totalFound: viableTeams.length
    };
}

// ============================================================================
// RESULTS DISPLAY
// ============================================================================

const DPS_TAGS = DPS_ARCHETYPES; // ['attack', 'anomaly', 'rupture', 'armorer'] — single source

function getTeamPrimaryDpsNames(team) {
    return team
        .filter(u => u.tags.some(t => DPS_TAGS.includes(t)) && !isSubdps(u, team))
        .map(u => u.name);
}

function filterUniqueDps(teams) {
    const usedDps = new Set();
    const filtered = [];
    for (const entry of teams) {
        const primaryNames = getTeamPrimaryDpsNames(entry.team);
        if (primaryNames.some(name => usedDps.has(name))) continue;
        primaryNames.forEach(name => usedDps.add(name));
        filtered.push(entry);
    }
    return filtered;
}

function displayResults(results) {
    const container = document.getElementById('recommendations-list');
    const section = document.getElementById('results-section');
    const countEl = document.getElementById('results-count');
    
    if (results.teams.length === 0) {
        countEl.textContent = '';
        container.innerHTML = `
            <div class="no-results">
                <p>No valid teams found for this boss configuration.</p>
                <p>Try adding more units to your roster or adjusting the boss settings.</p>
            </div>
        `;
    } else {
        const pool = showVariations ? results.teams : filterUniqueDps(results.teams);
        const effectiveLimit = showVariations ? resultLimit + 5 : resultLimit;
        const displayTeams = pool.slice(0, effectiveLimit);
        countEl.textContent = `Showing ${displayTeams.length} of ${pool.length} viable teams`;
        
        const lenientNote = results.usedLenient 
            ? '<div class="lenient-notice">No ideal teams found — showing best available options (lenient scoring).</div>' 
            : '';
        
        container.innerHTML = lenientNote + displayTeams.map((entry, index) => 
            createResultRow(entry, index)
        ).join('');
    }
    
    section.style.display = 'block';
    section.scrollIntoView({ behavior: 'smooth' });
}

function createResultRow(entry, index) {
    const teamHtml = teamTilesHtml(entry.team, createUnitCard);
    const band = getStrengthRating(entry.score, entry.team, { lenient: entry.lenient }).label.toLowerCase();
    
    return `
        <div class="recommendation-row result-card band-${band}">
            <div class="recommendation-meta">
                <div class="recommendation-rank">#${index + 1}</div>
                <div class="recommendation-strength">
                    ${createStrengthLabelHtml(entry.score, entry.team, { lenient: entry.lenient })}
                </div>
                <div class="recommendation-score">${Math.round(entry.score)}</div>
                ${favoriteStarHtml(entry.team)}
            </div>
            <div class="recommendation-team">
                ${teamHtml}
            </div>
        </div>
    `;
}

// ============================================================================
// INITIALIZATION
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    bindFavoriteStars(document.body);
    loadData();
});
