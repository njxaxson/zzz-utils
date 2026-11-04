// Shared harness for the Deadly Assault suites (test-bucketing.mjs, test-plan.mjs). Runs the
// page's own pipeline (deadly-assault.js calculateOptimalTeams): buildRosterTeams with the default
// flex units, calibrated
// scoreTeamsForBoss, the same lenient callback and the same solver. Tests must see the scale
// the player sees: allocation compares teams of different archetypes, so raw scores would
// test a different problem.

import { filterBosses } from './boss-filter.js';
import { loadCalibration } from './data.js';
import { buildRosterTeams, scoreCalibrated, scoreTeamsForBoss } from '../app/public/lib/common/team-pool.js';
import { solveDeadlyAssault, getCandidateTeamsForBoss } from '../app/public/lib/common/deadly-assault-solver.js';
import { getDefaultUniversal } from '../app/public/lib/common/roster-share.js';

const calibration = await loadCalibration();

export function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

export function buildSyntheticRoster(allUnits, ownedNames) {
    const nameSet = new Set(ownedNames.map(n => n.toLowerCase()));
    const owned = allUnits.filter(u => nameSet.has(u.name.toLowerCase()) || nameSet.has(u.id.toLowerCase()));
    const missing = ownedNames.filter(n => !owned.some(
        u => u.name.toLowerCase() === n.toLowerCase() || u.id.toLowerCase() === n.toLowerCase()));
    assert(missing.length === 0, `Roster names not found in units.json: ${missing.join(', ')}`);
    return owned;
}

// The page's solve: `pinNames` null means no plan (the page's planToPins returns null), else
// `{ bossSubstring: [unit names] }`. The unit pool is the owned roster plus any pinned agent.
function solveLikeThePage(allUnits, allBosses, ownedNames, bossFilter, pinNames) {
    const owned = buildSyntheticRoster(allUnits, ownedNames);
    const bossObjects = filterBosses(allBosses, bossFilter);
    assert(bossObjects.length === 3, `Boss filter "${bossFilter}" matched ${bossObjects.length} bosses, need exactly 3`);
    const bossNames = bossObjects.map(b => b.name);

    let pinsByBoss = null;
    if (pinNames) {
        pinsByBoss = {};
        for (const boss of bossObjects) {
            const key = Object.keys(pinNames).find(k => boss.name.toLowerCase().includes(k.toLowerCase()));
            pinsByBoss[boss.name] = key ? buildSyntheticRoster(allUnits, pinNames[key]).map(u => u.id) : [];
        }
    }
    const pinnedUnits = pinsByBoss ? allUnits.filter(u => Object.values(pinsByBoss).flat().includes(u.id)) : [];
    const unitPool = [...owned, ...pinnedUnits.filter(u => !owned.includes(u))];

    // Flex units as the page defaults them: Nicole completes any fully legal duo.
    const flexNames = unitPool.filter(getDefaultUniversal).map(u => u.name);
    const threeCharTeams = buildRosterTeams(unitPool, flexNames);
    const teamLabels = Object.keys(threeCharTeams);
    const scoredCount = {};
    const viableTeamsByBoss = {};
    for (const boss of bossObjects) {
        const candidates = pinsByBoss
            ? getCandidateTeamsForBoss({ bossName: boss.name, pinsByBoss, threeCharTeams, unitPool })
            : threeCharTeams;
        scoredCount[boss.name] = Object.keys(candidates).length;
        viableTeamsByBoss[boss.name] = scoreTeamsForBoss(candidates, boss, calibration).viable;
    }

    const { combinations } = solveDeadlyAssault({
        viableTeamsByBoss, bossNames, bossObjects, teamLabels, threeCharTeams,
        scoreLenient: (team, boss) => {
            const scored = scoreCalibrated(team, boss, { lenient: true }, calibration);
            return scored ? scored.score : null;
        },
        pinsByBoss, unitPool
    });
    return { combinations, bossNames, viableTeamsByBoss, scoredCount, threeCharTeams, unitPool };
}

// Allocate a synthetic roster across a boss set with no plan. bossFilter is a comma-separated
// boss filter (deadly-assault.js syntax).
export function allocate(allUnits, allBosses, ownedNames, bossFilter) {
    return solveLikeThePage(allUnits, allBosses, ownedNames, bossFilter, null);
}

// The custom-plan flow. Also returns how many teams each boss scored.
export function allocatePinned(allUnits, allBosses, ownedNames, bossFilter, pinNames) {
    return solveLikeThePage(allUnits, allBosses, ownedNames, bossFilter, pinNames);
}

/** The boss a named unit was allocated to in a combination, or null. */
export function bossOf(combo, unitName) {
    const lower = unitName.toLowerCase();
    for (const a of combo.assignments) {
        if (a.team.some(u => u.name.toLowerCase() === lower)) return a.boss;
    }
    return null;
}

/** The assignment for a given boss (substring match on boss name). */
export function assignmentFor(combo, bossSubstring) {
    const lower = bossSubstring.toLowerCase();
    return combo.assignments.find(a => a.boss.toLowerCase().includes(lower));
}

export function describe(combo) {
    return combo.assignments.map(a => `${a.boss}: ${a.label} (${a.score.toFixed(1)})`).join(' | ');
}

// Synthetic-score helpers: fabricated units and team entries, no dependence on engine calibration.

export function fakeUnit(name) {
    return { id: name.toLowerCase(), name, tags: [], tier: 1 };
}

export function fakeEntry(unitNames, score) {
    return { label: unitNames.join(' / '), team: unitNames.map(fakeUnit), score };
}

