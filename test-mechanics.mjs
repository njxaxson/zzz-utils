/**
 * test-mechanics.mjs
 *
 * Mechanics tests: whether a specific rule or part of a kit fired. Suites live in
 * tests/mechanics/. Relative team strength belongs in test-rankings.mjs.
 *
 * Run from the repository root:
 *   node test-mechanics.mjs                    every suite
 *   node test-mechanics.mjs -MB03              one test
 *   node test-mechanics.mjs --suite bosses      one suite file
 *
 * Flags and exit rules: lib/test-harness.js.
 */

import { loadAllData, deepFreeze } from './lib/data.js';
import { runSuites } from './lib/test-harness.js';
import { NEUTRAL_BOSS, makeAllViableTeamEntries, makeScoreSpec } from './lib/scoring-test-utils.js';
import bossesSuite from './tests/mechanics/test-bosses.mjs';
import predicatesSuite from './tests/mechanics/test-predicates.mjs';
import structureSuite from './tests/mechanics/test-structure.mjs';
import disordersSuite from './tests/mechanics/test-disorders.mjs';
import buffsSuite from './tests/mechanics/test-buffs.mjs';
import ultimatesSuite from './tests/mechanics/test-ultimates.mjs';
import armorerSuite from './tests/mechanics/test-armorer.mjs';

// Viability / disqualification: `matchups.js` only *lists* teams with score > 0. A score <= 0
// means the comp is not viable for that boss (disqualification, anti-synergy, etc.). Assertions
// use the raw `scoreTeamForBoss` return value unless noted.

// Tests that are red ON PURPOSE: some assertions here encode an ordering the owner believes
// correct but the engine does not yet produce, listed rather than deleted so the disagreement
// is not lost. See documentation/tooling/verification-loop.md#why-known_red-works-the-way-it-does
// for why the exit code depends on the failing set matching this EXACTLY. Every entry needs a
// reason and the phase expected to clear it. Do NOT add an entry to silence a regression.
const KNOWN_RED = new Map([
]);

const SUITES = [
    { name: 'bosses', prefix: 'MB', register: bossesSuite },
    { name: 'predicates', prefix: 'MP', register: predicatesSuite },
    { name: 'structure', prefix: 'MS', register: structureSuite },
    { name: 'disorders', prefix: 'MD', register: disordersSuite },
    { name: 'buffs', prefix: 'MF', register: buffsSuite },
    { name: 'ultimates', prefix: 'MU', register: ultimatesSuite },
    { name: 'armorer', prefix: 'MA', register: armorerSuite },
];

async function main() {
    const { units: allUnits, bosses: bossesRaw, roster, calibration } = await loadAllData();
    // Frozen so any write to a unit throws instead of landing silently. The engine
    // resolves onto a UnitContext and must never touch `units.json` data. [CTX-01]
    deepFreeze(allUnits);
    const bosses = [...bossesRaw, { ...NEUTRAL_BOSS }];
    const context = {
        allUnits, bosses, roster, calibration,
        allTeamEntries: makeAllViableTeamEntries(allUnits, roster),
        scoreSpec: makeScoreSpec(allUnits),
    };

    console.log('--- Team scoring tests: mechanics (raw scoreTeamForBoss) ---\n');
    runSuites({ suites: SUITES, knownRed: KNOWN_RED, context });
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
