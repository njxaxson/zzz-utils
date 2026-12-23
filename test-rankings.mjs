/**
 * test-rankings.mjs
 *
 * Ranking tests: the relative strength of teams and units on the live roster. These are the
 * tests expected to need new entries whenever a unit or boss ships. Suites live in tests/rankings/.
 *
 * Run from the repository root:
 *   node test-rankings.mjs                    every suite
 *   node test-rankings.mjs -RP03              one test
 *   node test-rankings.mjs --suite partners      one suite file
 *
 * Flags and exit rules: lib/test-harness.js.
 */

import { loadAllData, deepFreeze } from './lib/data.js';
import { runSuites } from './lib/test-harness.js';
import { NEUTRAL_BOSS, makeAllViableTeamEntries, makeScoreSpec } from './lib/scoring-test-utils.js';
import { makeLadderBosses } from './lib/ranking-shared.js';
import { makeRankingAsserts } from './lib/ranking-asserts.js';
import partnersSuite from './tests/rankings/test-partners.mjs';
import carriesSuite from './tests/rankings/test-carries.mjs';
import bossesSuite from './tests/rankings/test-bosses.mjs';
import shapeSuite from './tests/rankings/test-shape.mjs';
import unitsSuite from './tests/rankings/test-units.mjs';

// Viability / disqualification: `matchups.js` only *lists* teams with score > 0. A score <= 0
// means the comp is not viable for that boss (disqualification, anti-synergy, etc.). Assertions
// use the raw `scoreTeamForBoss` return value unless noted.

// Tests that are red ON PURPOSE: some assertions here encode an ordering the owner believes
// correct but the engine does not yet produce, listed rather than deleted so the disagreement
// is not lost. See documentation/tooling/verification-loop.md#why-known_red-works-the-way-it-does
// for why the exit code depends on the failing set matching this EXACTLY. Every entry needs a
// reason and the phase expected to clear it. Do NOT add an entry to silence a regression.
const KNOWN_RED = new Map([
    //
    // The map is meant to sit EMPTY; that is the whole point of it existing.
    //
    // Do NOT add an entry to silence a regression. The suite exits 1 both when something
    // unexpected fails AND when a listed test starts passing, so a stale list stops meaning
    // anything — which is exactly what makes an empty one worth reporting.
    //
    // Entries from the element rework [ELEM-01], parked by the owner:
]);

const SUITES = [
    { name: 'partners', prefix: 'RP', register: partnersSuite },
    { name: 'carries', prefix: 'RC', register: carriesSuite },
    { name: 'bosses', prefix: 'RB', register: bossesSuite },
    { name: 'shape', prefix: 'RS', register: shapeSuite },
    { name: 'units', prefix: 'RU', register: unitsSuite },
];

async function main() {
    const { units: allUnits, bosses: bossesRaw, roster, calibration } = await loadAllData();
    // Frozen so any write to a unit throws instead of landing silently. The engine
    // resolves onto a UnitContext and must never touch `units.json` data. [CTX-01]
    deepFreeze(allUnits);
    const bosses = [...bossesRaw, { ...NEUTRAL_BOSS }];
    const allTeamEntries = makeAllViableTeamEntries(allUnits, roster);
    const context = {
        allUnits, bosses, roster, calibration,
        allTeamEntries,
        scoreSpec: makeScoreSpec(allUnits),
        ...makeLadderBosses(bosses),
        ...makeRankingAsserts({ allUnits, allTeamEntries, calibration }),
    };

    console.log('--- Team scoring tests: rankings (raw scoreTeamForBoss) ---\n');
    runSuites({ suites: SUITES, knownRed: KNOWN_RED, context });
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
