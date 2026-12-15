// test-recommendations.mjs — assertion-based regression tests for the pull recommendations engine.
// Run: node test-recommendations.mjs [-1 -11 ...]. Exit code 0 if all (specified) tests pass.

import { loadUnits, deepFreeze } from './lib/data.js';
import {
    analyze,
    isSubdps,
    subdpsArchetypes,
    getUnitElement,
    tierToQuality,
    qualityLabel,
    capitalize,
    checkTeamDependencies,
    codependenceCeiling,
    DPS_ARCHETYPES,
    hasDPSRole,
    getPrimaryDPSArchetype,
    mechanicsFitScore
} from './app/public/lib/common/pull-engine.js';

function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

function buildSyntheticRoster(allUnits, ownedNames) {
    const unitStates = {};
    const ownedUnits = [];
    const nameSet = new Set(ownedNames.map(n => n.toLowerCase()));
    for (const u of allUnits) {
        const owned = nameSet.has(u.name.toLowerCase()) || nameSet.has(u.id.toLowerCase());
        unitStates[u.id] = { owned };
        if (owned) ownedUnits.push(u);
    }
    return { unitStates, ownedUnits };
}

function findGap(result, id) {
    return result.allGaps.find(g => g.id === id);
}

function hasGap(result, id) {
    return result.allGaps.some(g => g.id === id);
}

function gapReasons(result) {
    return result.allGaps.map(g => g.reason).join(' ');
}

function unitByName(allUnits, name) {
    return allUnits.find(u => u.name.toLowerCase() === name.toLowerCase());
}

// Parse -N test filters from argv
const testFilters = process.argv
    .slice(2)
    .filter(a => /^-\d+$/.test(a))
    .map(a => parseInt(a.slice(1), 10));

function shouldRun(n) {
    return testFilters.length === 0 || testFilters.includes(n);
}

// Frozen so any write to a unit throws instead of landing silently. The engine
// resolves onto a UnitContext and must never touch `units.json` data. [CTX-01]
const allUnits = deepFreeze(await loadUnits());
let passed = 0;
let failed = 0;
const failures = [];        // test numbers that failed, for the KNOWN_RED check at the end
const ranTests = new Set(); // which tests actually ran, so a -N filter cannot fake a stale entry

async function runTest(num, name, fn) {
    if (!shouldRun(num)) return;
    ranTests.add(num);
    try {
        await fn();
        console.log(`  PASS  TEST ${num}: ${name}`);
        passed++;
    } catch (e) {
        console.log(`  FAIL  TEST ${num}: ${name}`);
        console.log(`        ${e.message}`);
        failed++;
        failures.push(num);
    }
}

console.log('Pull Engine Tests\n');

// TEST 1 (pre-test): isSubdps unit-level sanity check
await runTest(1, 'isSubdps correctness (pre-test)', () => {
    const subdpsNames = ['Burnice', 'Vivian', 'Grace', 'Orphie', 'Velina'];
    const primaryNames = ['Miyabi', 'Evelyn', 'SAnby'];
    for (const name of subdpsNames) {
        const u = unitByName(allUnits, name);
        assert(u, `missing unit ${name}`);
        assert(isSubdps(u), `${name} should be subdps`);
    }
    for (const name of primaryNames) {
        const u = unitByName(allUnits, name);
        assert(u, `missing unit ${name}`);
        assert(!isSubdps(u), `${name} should not be subdps`);
    }
    const cissia = unitByName(allUnits, 'Cissia');
    assert(cissia, 'missing unit Cissia');
    assert(!isSubdps(cissia), 'Cissia should not be subdps without team context');
    const seed = unitByName(allUnits, 'Seed');
    if (seed) {
        assert(isSubdps(cissia, [seed]),
            'Cissia should be subdps beside Seed — two ELECTRIC attackers, self included');
    }
    // The element qualifier reaches the pull engine too, not just the scorer. Evelyn is an
    // attacker, so the old `countTag attack >= 2` promoted Cissia beside her; `hasRole
    // attack:electric` does not. [PRED-03]
    const evelyn = unitByName(allUnits, 'Evelyn');
    if (evelyn) {
        assert(!isSubdps(cissia, [evelyn]),
            'Cissia should NOT be subdps beside a FIRE attacker — the predicate is element-qualified');
    }
    const yanagi = unitByName(allUnits, 'Yanagi');
    assert(yanagi, 'missing unit Yanagi');
    assert(!isSubdps(yanagi), 'Yanagi should not be subdps without Miyabi');
    const miyabi = unitByName(allUnits, 'Miyabi');
    if (miyabi) {
        assert(isSubdps(yanagi, [miyabi]), 'Yanagi should be subdps when Miyabi is in the team');
    }
});

// TESTS 2-8: Conditional subdps in pull recommendations (integration) — the recommendation
// engine must account for conditional subdps roles in roster coverage and candidates.

await runTest(2, 'Yanagi counts as anomaly subdps when Miyabi is owned', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Yanagi', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    // Yanagi fills the slot, so the gap is no longer "you need one" — only the T1.5 upgrade. [GAP-06]
    const gap = findGap(result, 'subdps-anomaly');
    assert(!gap || (gap.score === 25 && /far behind/.test(gap.reason)),
        `Yanagi fills the subdps role when Miyabi is present; only the upgrade gap may fire: ${gap?.reason}`);
});

await runTest(3, 'Yanagi does NOT count as subdps without Miyabi', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Yanagi', 'Aria', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    // Yanagi (T1) + Aria (T0.5) give anomaly quality >= 50, triggering subdps check
    // But Yanagi without Miyabi is primary only — no subdps coverage
    if (result.coverage.dpsQuality.anomaly >= 50) {
        assert(hasGap(result, 'subdps-anomaly'),
            'subdps-anomaly gap SHOULD fire — Yanagi without Miyabi is primary only');
    }
});

await runTest(4, 'Yanagi recommended as subdps when Miyabi is owned', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'subdps-anomaly');
    assert(gap, 'subdps-anomaly gap should fire — Miyabi has no subdps partner');
    const yanagi = gap.units.find(u => u.id === 'yanagi');
    assert(yanagi, 'Yanagi should appear as a subdps-anomaly candidate (her condition is met by owned Miyabi)');
});

await runTest(5, 'Yanagi NOT a subdps candidate without Miyabi in roster', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Aria', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'subdps-anomaly');
    if (gap) {
        const yanagi = gap.units.find(u => u.id === 'yanagi');
        assert(!yanagi, 'Yanagi should NOT appear as subdps candidate — no Miyabi to activate her conditional role');
    }
});

await runTest(6, 'Cissia counts as attack subdps when a second electric attacker is owned', () => {
    // Owned coverage: Cissia fills subdps role, gap should not fire
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Evelyn', 'Cissia', 'Seed', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(!hasGap(result, 'subdps-attack'),
        'subdps-attack gap should NOT fire — Cissia fills the subdps role when Seed is present');

    // Candidate: without Cissia but with Seed, Cissia should appear as a candidate
    const { unitStates: us2, ownedUnits: ou2 } = buildSyntheticRoster(
        allUnits, ['Evelyn', 'Seed', 'Nicole', 'Anby', 'Billy']
    );
    const result2 = analyze(allUnits, us2, ou2, { maxRecommendations: 20 });
    const gap = findGap(result2, 'subdps-attack');
    if (gap) {
        const cissia = gap.units.find(u => u.id === 'cissia');
        assert(cissia, 'Cissia should appear as subdps-attack candidate when Seed is owned');
    }
});

await runTest(7, 'Cissia NOT a subdps candidate without a second electric attacker', () => {
    // Evelyn is an attacker but FIRE. Under the old `countTag attack >= 2` this roster activated
    // Cissia's sub-DPS role; under `hasRole attack:electric` it does not. The direct assertion is
    // the point — the gap check below is guarded and would pass vacuously on its own. [PRED-03]
    const cissia = unitByName(allUnits, 'Cissia');
    const evelyn = unitByName(allUnits, 'Evelyn');
    const sanby = unitByName(allUnits, 'SAnby');
    assert(cissia && evelyn && sanby, 'missing fixture units');
    assert(!isSubdps(cissia, [evelyn]),
        'Cissia must not be subdps beside a fire attacker');
    assert(isSubdps(cissia, [sanby]),
        'Cissia must be subdps beside SAnby — an electric attacker, which is the real condition');

    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Evelyn', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'subdps-attack');
    if (gap) {
        const c = gap.units.find(u => u.id === 'cissia');
        assert(!c, 'Cissia should NOT appear as attack subdps candidate — no electric attacker to activate her');
    }
});

await runTest(8, 'Enabler still recommended via primary gap', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Yanagi', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const miyabiRec = result.recommendations.find(r => r.units.some(u => u.id === 'miyabi'));
    assert(miyabiRec, 'Miyabi should be recommended (T0 anomaly DPS fills the dps-anomaly gap)');
});

// TEST 9
await runTest(9, 'Empty roster gap detection', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, ['Nicole', 'Anby', 'Billy']);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(hasGap(result, 'dps-attack'), 'expected attack DPS gap');
    assert(hasGap(result, 'dps-anomaly'), 'expected anomaly DPS gap');
    assert(hasGap(result, 'dps-rupture'), 'expected rupture DPS gap');
    assert(hasGap(result, 'support'), 'expected support gap');
    // An empty roster needs many things, but the priority budget keeps High to the top two. [PULL-08]
    const high = result.recommendations.filter(r => r.priority === 'High');
    assert(high.length === 2, `expected exactly 2 High recs under the priority budget, got ${high.length}`);
    assert(result.recommendations.some(r => r.budgetedFrom === 'High'),
        'an empty roster should have more High needs than the budget allows');
});

// TEST 10
await runTest(10, 'Attack-only roster', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Evelyn', 'Dialyn', 'Astra', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(hasGap(result, 'dps-anomaly'), 'expected anomaly DPS gap');
    assert(hasGap(result, 'dps-rupture'), 'expected rupture DPS gap');
    const anomalyGap = findGap(result, 'dps-anomaly');
    assert(anomalyGap && anomalyGap.score >= 70, 'anomaly gap should be high priority');
    // Structural gap reasons must not hard-code unit names as prescriptive recommendations.
    // Mech-synergy gaps are excluded — they legitimately name owned units to explain a pairing.
    const structuralReasons = result.allGaps
        .filter(g => !g.id.startsWith('mech-synergy-'))
        .map(g => g.reason).join(' ');
    assert(!structuralReasons.includes('Astra'), 'structural reasons should not reference Astra by name');
    assert(!structuralReasons.includes('Yuzuha'), 'structural reasons should not reference Yuzuha by name');
    assert(!structuralReasons.includes('Lucia'), 'structural reasons should not reference Lucia by name');
});

// TEST 11
await runTest(11, 'Anomaly-loaded roster', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Nangong', 'Yuzuha', 'Vivian', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    // Strong, not Elite, from 3.4: the roster's best anomaly carry is now T0.5 (owner).
    assert(result.coverage.dpsQuality.anomaly >= 75, `anomaly quality expected Strong, got ${result.coverage.dpsQuality.anomaly}`);
    assert(qualityLabel(result.coverage.dpsQuality.anomaly) === 'Strong', 'anomaly should be Strong');
    assert(!hasGap(result, 'subdps-anomaly'), 'anomaly sub-DPS gap should not fire when Vivian owned');
    assert(!hasGap(result, 'anomaly-partner'), 'anomaly partner gap should not fire with Vivian+Nangong');
    const hasAttackOrRuptureRec = result.recommendations.some(r =>
        r.title.includes('Attack') || r.title.includes('Rupture')
    );
    assert(hasAttackOrRuptureRec, 'should recommend attack or rupture DPS');
});

// TEST 12
await runTest(12, 'Support gap mechanics', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Yixuan', 'Evelyn', 'Koleda', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const supportGap = findGap(result, 'support');
    assert(supportGap, 'expected support gap');
    assert(!supportGap.reason.includes('must pull Astra'), 'support reason should not hardcode Astra');
    assert(!/\byuzuha\b/i.test(supportGap.reason), 'support reason should not hardcode Yuzuha');
    assert(supportGap.units.length > 0, 'support gap should list candidates');
});

// TEST 13
await runTest(13, 'Wind element coverage', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Evelyn', 'Dialyn', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits);
    assert(result.coverage.elementQuality.wind === 0,
        `wind element quality should be 0, got ${result.coverage.elementQuality.wind}`);
    const velina = unitByName(allUnits, 'Velina');
    if (velina && isSubdps(velina)) {
        assert(getUnitElement(velina) === 'wind', 'Velina should be wind');
    }
});

// TEST 14
await runTest(14, 'Loaded roster still produces recommendations', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Nangong', 'Yuzuha', 'Astra', 'Yixuan', 'Dialyn', 'Evelyn', 'Trigger', 'SAnby', 'Lucia', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 });
    const tier = result.assessment.ratingTier;
    // A loaded roster with remaining high-priority gaps is at most Well-Rounded;
    // Strong Coverage or Fully Loaded are still valid if gaps are all Medium/Low.
    const validTiers = ['Well-Rounded', 'Strong Coverage', 'Fully Loaded'];
    assert(validTiers.includes(tier), `expected a mid-to-high tier, got ${tier}`);
    assert(result.recommendations.length >= 3, 'should have at least 3 recommendations');
    const scored = result.recommendations.filter(r => r.score > 0);
    assert(scored.length >= 3, 'at least 3 recommendations with score > 0');
});

// TEST 15
await runTest(15, 'Mechanics synergy detection', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['SAnby', 'Trigger', 'Astra', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const pairedWith = (r, unit, partner) => r.allGaps.find(g =>
        g.id.startsWith('mech-synergy-') && g.bestPairName === partner && g.units.some(u => u.name === unit)
    );
    // Part 1: Orphie joins Trigger, who joins SAnby — a chained join, so the claim stands. [PULL-07]
    const orphieGap = pairedWith(result, 'Orphie', 'SAnby');
    assert(orphieGap, 'expected Orphie in the SAnby synergy gap');
    assert(orphieGap.score >= 15, `Orphie synergy score too low: ${orphieGap.score}`);

    // Part 2: Lighter joins Pulchra (faction), but Pulchra does not join Sunbringer — no chain, no claim.
    const sun = buildSyntheticRoster(allUnits, ['Sunbringer', 'Pulchra', 'Nicole', 'Anby', 'Billy']);
    const sunResult = analyze(allUnits, sun.unitStates, sun.ownedUnits, { maxRecommendations: 20 });
    assert(!pairedWith(sunResult, 'Lighter', 'Sunbringer'), 'Lighter should not be claimed as synergy with Sunbringer');

    // Part 3: only a stunner that joins on anomaly is for an anomaly carry. Lighter chains to
    // Promeia through Piper but does not join anomaly; Nangong does.
    const prom = buildSyntheticRoster(allUnits, ['Promeia', 'Piper', 'Nicole', 'Anby', 'Billy']);
    const promResult = analyze(allUnits, prom.unitStates, prom.ownedUnits, { maxRecommendations: 20 });
    assert(!pairedWith(promResult, 'Lighter', 'Promeia'), 'Lighter should not be claimed as synergy with Promeia');
    const miy = buildSyntheticRoster(allUnits, ['Miyabi', 'Nicole', 'Anby', 'Billy']);
    const miyResult = analyze(allUnits, miy.unitStates, miy.ownedUnits, { maxRecommendations: 20 });
    assert(pairedWith(miyResult, 'Nangong', 'Miyabi'), 'expected Nangong in the Miyabi synergy gap');

    // Part 4: an owned T1.5 Koleda does not cover Evelyn against a T0 Norma — coverage weighs tier.
    const eve = buildSyntheticRoster(allUnits, ['Evelyn', 'Koleda', 'Nicole', 'Anby', 'Billy']);
    const eveResult = analyze(allUnits, eve.unitStates, eve.ownedUnits, { maxRecommendations: 20 });
    assert(pairedWith(eveResult, 'Norma', 'Evelyn'), 'expected Norma in the Evelyn synergy gap despite Koleda');

    // Part 5: Nangong joins only on anomaly, so she is for no attack carry: no Sigrid for an owned Nangong.
    const nan = buildSyntheticRoster(allUnits, ['Evelyn', 'Nangong', 'Sunna', 'Nicole', 'Anby', 'Billy']);
    const nanResult = analyze(allUnits, nan.unitStates, nan.ownedUnits, { maxRecommendations: 20 });
    assert(!pairedWith(nanResult, 'Sigrid', 'Nangong'), 'Sigrid should not be claimed as synergy with Nangong');
});

// TEST 16
await runTest(16, 'SubDPS not counted as primary', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Vivian', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(result.coverage.dpsQuality.anomaly === 0,
        `anomaly dpsQuality should be 0 without primary, got ${result.coverage.dpsQuality.anomaly}`);
    assert(hasGap(result, 'dps-anomaly'), 'should recommend primary anomaly DPS');
});

// TEST 17
await runTest(17, 'Calibration does not flatten loaded rosters', () => {
    const loadedNames = [
        'Miyabi', 'Nangong', 'Yuzuha', 'Astra', 'Yixuan', 'Dialyn',
        'Evelyn', 'Trigger', 'SAnby', 'Lucia', 'Yanagi', 'Burnice',
        'Evelyn', 'Nicole', 'Anby', 'Billy'
    ];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, loadedNames);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    // 70 before 3.4; Miyabi, Nangong and Yuzuha moving to T0.5 took the roster to 69.2 (owner: lower it).
    assert(result.compositeScore > 65, `expected loaded composite > 65, got ${result.compositeScore}`);
    const scores = result.allGaps.map(g => g.score).filter(s => s > 0);
    assert(scores.length >= 2, 'need at least 2 scored gaps');
    const spread = Math.max(...scores) - Math.min(...scores);
    assert(spread > 15, `gap score spread should be > 15, got ${spread}`);
});

// TEST 18
await runTest(18, 'No disorder partner', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, ['Miyabi', 'Nicole', 'Anby', 'Billy']);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'anomaly-partner');
    assert(gap, 'expected anomaly-partner gap');
    assert(gap.reason.includes('no anomaly partner'), `unexpected reason: ${gap.reason}`);
    const ids = gap.units.map(u => u.id);
    assert(ids.includes('burnice') || ids.includes('vivian'), 'expected Burnice or Vivian as candidate');
});

// TEST 19
await runTest(19, 'Same-element sub-DPS', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Yanagi', 'Grace', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'anomaly-partner');
    assert(gap, 'expected anomaly-partner gap when Grace same element as Yanagi');
    assert(gap.reason.includes('element') || gap.reason.includes('low-tier'),
        `expected element or tier reason, got: ${gap.reason}`);
});


// TEST 20
await runTest(20, 'Pseudo-anomaly mitigates gap', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Nangong', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(!hasGap(result, 'anomaly-partner'),
        'anomaly-partner gap should not fire with Nangong pseudo-anomaly partner');
});

// TEST 21
await runTest(21, 'Strong partner covers holistically', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Aria', 'Vivian', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(!hasGap(result, 'anomaly-partner'),
        'anomaly-partner gap should not fire with strong Vivian cross-element partner');
});

// TEST 22
await runTest(22, 'Full coverage with Burnice', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Miyabi', 'Yanagi', 'Burnice', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(!hasGap(result, 'anomaly-partner'),
        'anomaly-partner gap should not fire with Burnice fire partner');
});

// TEST 23
await runTest(23, 'No primary anomaly DPS — partner gap skipped', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Evelyn', 'Dialyn', 'Trigger', 'Astra', 'Vivian', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(!hasGap(result, 'anomaly-partner'),
        'anomaly-partner gap should not fire without primary anomaly DPS');
});

// TEST 24
await runTest(24, 'Candidate ranking by element match', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(
        allUnits, ['Aria', 'Nicole', 'Anby', 'Billy']
    );
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'anomaly-partner');
    assert(gap, 'expected anomaly-partner gap for Aria-only roster');
    const ids = gap.units.map(u => u.id);
    const burniceIdx = ids.indexOf('burnice');
    const vivianIdx = ids.indexOf('vivian');
    if (burniceIdx >= 0 && vivianIdx >= 0) {
        assert(burniceIdx < vivianIdx,
            `Burnice (fire) should rank before Vivian (ether) for Aria roster`);
    }
});

// TEST 25 pins two things on one loaded roster:
// Bug 1 — Burnice (T1.5) owned means subdps-anomaly must not fire, and Vivian must not surface
//         via that gap. She may surface for other reasons (mechanical synergy with Miyabi).
// Bug 2 — Trigger (T1, electric off-field aftershock stunner) already owned means the
//         mech-synergy-sanby gap must not offer Ju Fufu, since Trigger beats him for that role; Ju
//         Fufu's only remaining signal is the lower-weight rupture-tag affinity gap. The gap may
//         still exist for another unit (Cecilia).
await runTest(25, 'Loaded roster: subdps-anomaly and mech-synergy-sanby bugs fixed', () => {
    const rosterNames = [
        // Limited S (18)
        'Astra', 'Banyue', 'Burnice', 'Caesar', 'Cissia', 'Ellen', 'Jane Doe',
        'Lighter', 'Lucia', 'Miyabi', 'Orphie', 'SAnby', 'Seed', 'Trigger',
        'Ye Shunguang', 'Yidhari', 'Yuzuha', 'Zhao',
        // Standard S (6)
        'Grace', 'Koleda', 'Lycaon', 'Nekomata', 'Rina', 'Soldier 11',
        // A-rank (13)
        'Anby', 'Anton', 'Ben', 'Billy', 'Corin', 'Komano', 'Lucy',
        'Nicole', 'Pan Yinhu', 'Piper', 'Pulchra', 'Seth', 'Soukaku'
    ];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, rosterNames);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 });

    assert(!hasGap(result, 'subdps-anomaly'),
        'subdps-anomaly gap should not fire when Burnice (T1.5) is owned');

    // Since her P6 Vivian may surface through mechanical synergy with Miyabi, but never as the
    // answer to a missing anomaly sub-DPS (owner, 2026-11-15).
    for (const rec of result.recommendations.filter(r => r.units.some(u => u.id === 'vivian'))) {
        const gapId = rec._card?.gap?.id;
        assert(gapId && gapId !== 'subdps-anomaly' && !/sub-?dps/i.test(rec.reason ?? ''),
            `Vivian surfaced via ${gapId} ("${rec.reason}") — Burnice already covers anomaly sub-DPS`);
    }

    // The gap may exist for another unit (Cecilia pairs with SAnby on her own merits); it must
    // not offer Ju Fufu.
    const sanbyGap = findGap(result, 'mech-synergy-sanby');
    assert(!sanbyGap?.units?.some(u => u.id === 'ju-fufu'),
        'mech-synergy-sanby gap should not offer Ju Fufu — Trigger already covers this mechanical role');

    // If Ju Fufu still appears (e.g. via rupture-tag affinity) it must be Low only — the
    // inflated mech-synergy score must be gone.
    const juFufuRec = result.recommendations.find(r => r.units.some(u => u.id === 'ju-fufu'));
    if (juFufuRec) {
        assert(juFufuRec.priority === 'Low',
            `Ju Fufu recommendation should be Low priority only, got ${juFufuRec.priority} — mech-synergy-sanby may still be inflating its score`);
    }
});

// TESTS 26-29: Codependent scaling (YSG veil dependency). See
// documentation/recommendations/codependency-gating.md. Fixture: Cissia's veils:1 falls short
// of YSG's scaling.veils:2, so this roster has no adequate veil provider. YSG is codependent;
// Aria is not.

const CODEPENDENT_ROSTER = [
    'Cissia', 'Lucia', 'Koleda', 'Nekomata',
    'Anby', 'Ben', 'Billy', 'Corin', 'Komano', 'Lucy',
    'Nicole', 'Pan Yinhu', 'Pulchra', 'Seth', 'Soukaku'
];

await runTest(26, 'YSG codependent — unmet veil dependency drops priority', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, CODEPENDENT_ROSTER);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    const ysgRec = result.recommendations.find(r => r.units.some(u => u.id === 'ysg'));
    assert(ysgRec, 'YSG should appear in recommendations');
    assert(ysgRec.teamDependencyNotes?.length > 0,
        'YSG recommendation should have teamDependencyNotes (veil providers missing)');

    const providerIds = ysgRec.teamDependencyNotes.flatMap(n => n.providers.map(p => p.id));
    assert(providerIds.includes('sunna'), 'Sunna should be listed as a veil provider');
    assert(providerIds.includes('zhao'), 'Zhao should be listed as a veil provider');

    // One rank lower than without the check.
    assert(ysgRec.priority !== 'High',
        `YSG priority should have been downgraded, got ${ysgRec.priority}`);
});

await runTest(27, 'YSG codependent — Sunna in roster satisfies dependency', () => {
    const roster = [...CODEPENDENT_ROSTER, 'Sunna'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    const ysgRec = result.recommendations.find(r => r.units.some(u => u.id === 'ysg'));
    if (ysgRec) {
        assert(!ysgRec.teamDependencyNotes?.length,
            'YSG should have no teamDependencyNotes when Sunna is owned');
    }
});

await runTest(28, 'YSG codependent — Zhao in roster satisfies dependency', () => {
    const roster = [...CODEPENDENT_ROSTER, 'Zhao'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    const ysgRec = result.recommendations.find(r => r.units.some(u => u.id === 'ysg'));
    if (ysgRec) {
        assert(!ysgRec.teamDependencyNotes?.length,
            'YSG should have no teamDependencyNotes when Zhao is owned');
    }
});

await runTest(29, 'Aria has no codependent flag — no dependency check runs', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, CODEPENDENT_ROSTER);

    // Aria's own unit-level check must be clean (card-level notes may still inherit from a
    // codependent co-card member — that's fine, only the unit-level check matters here).
    const aria = unitByName(allUnits, 'Aria');
    const dep = checkTeamDependencies(aria, ownedUnits, allUnits);
    assert(!dep.hasUnmetDependency,
        'checkTeamDependencies should return no unmet dependency for Aria (no codependent flag)');
});

// TESTS 30-35: Per-archetype support coverage

await runTest(30, 'Support coverage — Lucia alone does NOT cover attack support', () => {
    const roster = ['Evelyn', 'Lucia', 'Koleda', 'Nicole', 'Anby', 'Billy'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    assert(hasGap(result, 'support-attack'),
        'support-attack gap should fire — Lucia is a terrible fit for attack teams');

    const gap = findGap(result, 'support-attack');
    const sunna = gap.units.find(u => u.id === 'sunna');
    assert(sunna, 'Sunna should appear as a candidate in the support-attack gap');
});

await runTest(31, 'Support coverage — Astra covers attack support', () => {
    const roster = ['Evelyn', 'Astra', 'Koleda', 'Nicole', 'Anby', 'Billy'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    assert(!hasGap(result, 'support-attack'),
        'support-attack gap should NOT fire — Astra is a strong fit for attack teams');
});

await runTest(32, 'Support coverage — Yuzuha alone does NOT cover rupture support', () => {
    const roster = ['Yixuan', 'Yuzuha', 'Dialyn', 'Nicole', 'Anby', 'Billy'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    assert(hasGap(result, 'support-rupture'),
        'support-rupture gap should fire — Yuzuha is a poor fit for rupture teams');

    const gap = findGap(result, 'support-rupture');
    const lucia = gap.units.find(u => u.id === 'lucia');
    assert(lucia, 'Lucia should appear as a candidate in the support-rupture gap');
});

await runTest(33, 'Support coverage — Sunna is a High recommendation when Lucia is the only premium support', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, CODEPENDENT_ROSTER);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    // Lucia is a rupture specialist and covers almost nothing for attack teams; the gap must
    // fire even though attack DPS quality is low, since the player has A-rank attack DPS and
    // zero adequate support.
    assert(hasGap(result, 'support-attack'),
        'support-attack gap should fire — Lucia does not cover attack support needs');

    const gap = findGap(result, 'support-attack');
    assert(gap.units.some(u => u.id === 'sunna'),
        'Sunna should appear as a candidate in the support-attack gap');

    // One specialist premium support only -> gap is High priority.
    assert(gap.priority === 'High',
        `support-attack gap should be High priority, got ${gap.priority}`);

    const sunnaRec = result.recommendations.find(r =>
        r.units.some(u => u.id === 'sunna'));
    assert(sunnaRec, 'Sunna should appear in a recommendation card');
});

await runTest(34, 'Support coverage — Astra is a High recommendation when Lucia is the only premium support', () => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, CODEPENDENT_ROSTER);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    assert(hasGap(result, 'support-attack'),
        'support-attack gap should fire — Lucia does not cover attack support needs');

    const gap = findGap(result, 'support-attack');
    assert(gap.units.some(u => u.id === 'astra'),
        'Astra should appear as a candidate in the support-attack gap');

    assert(gap.priority === 'High',
        `support-attack gap should be High priority, got ${gap.priority}`);

    const astraRec = result.recommendations.find(r =>
        r.units.some(u => u.id === 'astra'));
    assert(astraRec, 'Astra should appear in a recommendation card');
});

await runTest(35, 'Support coverage — Lucia recommended for rupture, Sunna excluded (join incompatible)', () => {
    // Codependent roster with Lucia removed and Zhao added; Zhao can't join rupture teams.
    const roster = CODEPENDENT_ROSTER.filter(n => n !== 'Lucia').concat('Zhao');
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    assert(hasGap(result, 'support-rupture'),
        'support-rupture gap should fire — Zhao does not cover rupture support');

    const gap = findGap(result, 'support-rupture');
    assert(gap.units.some(u => u.id === 'lucia'),
        'Lucia should appear as a candidate in the support-rupture gap');

    // Sunna joins on ["attack", "faction"] — incompatible with rupture teams.
    assert(!gap.units.some(u => u.id === 'sunna'),
        'Sunna should NOT appear in the support-rupture gap — her join conditions are incompatible');

    assert(hasGap(result, 'support-attack'),
        'support-attack gap should also fire');
    const attackGap = findGap(result, 'support-attack');
    assert(attackGap.units.some(u => u.id === 'sunna'),
        'Sunna should appear in the support-attack gap instead');
});

// TESTS 36-37: Lumen / Remielle pull recommendations

await runTest(36, 'Remielle not recommended to synergize with join-incompatible units', () => {
    // Trigger joins on ["attack", "electric"] — no join overlap with Rem at all.
    // Rem should NOT appear in a mech-synergy gap paired with Trigger.
    const roster = ['Trigger', 'Evelyn', 'Astra', 'Nicole', 'Anby', 'Billy'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });

    const remTriggerGap = result.allGaps.find(g =>
        g.id.startsWith('mech-synergy-') &&
        g.units.some(u => u.id === 'ramiel') &&
        g.bestPairName === 'Trigger'
    );
    assert(!remTriggerGap,
        'Remielle should NOT be paired with Trigger — no join compatibility');
});

await runTest(37, 'Remielle does NOT count as disorder partner for other anomaly DPS', () => {
    // Roster: Miyabi + Remielle — Rem is lumen and can't generate disorders.
    // Miyabi should still need a non-lumen disorder partner.
    const roster = ['Miyabi', 'Remielle', 'Nicole', 'Anby', 'Billy'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });

    assert(hasGap(result, 'anomaly-partner'),
        'anomaly-partner gap should fire — Remielle (lumen) cannot generate disorders for Miyabi');
});

await runTest(38, 'Remielle codependent — no anomaly roster drops to Low or removed', () => {
    // Roster has zero anomaly agents — Rem can't form any valid team.
    // cannotFormTeam should fire, dropping TWO priority levels.
    const roster = [
        'Evelyn', 'Trigger', 'Harumasa', 'Lighter',
        'Astra', 'Yuzuha', 'Lycaon',
        'Nicole', 'Anby', 'Billy'
    ];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15 });

    const ramiel = unitByName(allUnits, 'Remielle');
    const dep = checkTeamDependencies(ramiel, ownedUnits, allUnits);
    assert(dep.cannotFormTeam, 'cannotFormTeam should be true with no anomaly roster');

    const remRec = result.recommendations.find(r => r.units.some(u => u.id === 'ramiel'));
    assert(!remRec, 'Rem should not appear in recommendations at all when she cannot form any team');
});

await runTest(39, 'Remielle excluded with single A-rank anomaly partner (Piper)', () => {
    // Piper alone can't enable triple-anomaly. Rem's best achievable buff is 2
    // (half of max 4) — cannotActivateBuffs should fire, excluding her from gaps.
    const baseRoster = [
        'Evelyn', 'Trigger', 'Harumasa', 'Lighter',
        'Astra', 'Yuzuha', 'Lycaon', 'Nangong',
        'Nicole', 'Anby', 'Billy'
    ];

    // Without Piper: zero anomaly → Rem excluded (cannotActivateBuffs)
    const { unitStates: states0, ownedUnits: owned0 } = buildSyntheticRoster(allUnits, baseRoster);
    const result0 = analyze(allUnits, states0, owned0, { maxRecommendations: 15 });
    const rem0 = result0.recommendations.find(r => r.units.some(u => u.id === 'ramiel'));
    assert(!rem0, 'Rem should not appear with zero anomaly agents');

    // With Piper: single A-rank anomaly → Rem STILL excluded (buff = 2/4 ≤ half)
    const withPiper = [...baseRoster, 'Piper'];
    const { unitStates: states1, ownedUnits: owned1 } = buildSyntheticRoster(allUnits, withPiper);
    const result1 = analyze(allUnits, states1, owned1, { maxRecommendations: 15 });
    const rem1 = result1.recommendations.find(r => r.units.some(u => u.id === 'ramiel'));
    assert(!rem1, 'Rem should not appear with only Piper — can\'t build triple-anomaly');

    // Verify the anomaly DPS gap itself stays HIGH without Piper (the NEED is real)
    const anomalyGap0 = result0.allGaps.find(g => g.id === 'dps-anomaly');
    assert(anomalyGap0, 'dps-anomaly gap should fire with zero anomaly agents');
    assert(anomalyGap0.priority === 'High',
        `dps-anomaly should be High with zero anomaly, got ${anomalyGap0.priority}`);

    // With Piper, anomaly DPS gap should still fire (Piper is borderline at best)
    const anomalyGap1 = result1.allGaps.find(g => g.id === 'dps-anomaly');
    assert(anomalyGap1, 'dps-anomaly gap should still fire with only Piper');
});

await runTest(40, 'Remielle without Velina is Medium, not High, even on an anomaly-loaded roster', () => {
    // Partner ladder (documentation/recommendations/partner-ladder.md): two S-rank anomaly agents
    // but no Velina is Medium — a triple-anomaly team, just not her ceiling.
    const roster = [
        'Miyabi', 'Alice', 'Promeia', 'Vivian', 'Nangong', 'Yuzuha',
        'Astra', 'Trigger', 'Nicole', 'Anby', 'Billy'
    ];
    assert(!roster.includes('Velina'), 'fixture intent: this roster must NOT contain Velina');
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 });

    // Her own verdict, before the priority budget ranks her against the roster's other needs.
    const remPriority = result.absoluteVerdicts.get('ramiel');
    assert(remPriority, 'Remielle should still be recommended for an anomaly-loaded roster');
    assert(remPriority !== 'High',
        `Without Velina, Remielle should not be High priority — her best line here is around ` +
        `Alice/Vivian/Remielle, not the Rem/Velina ceiling. Got ${remPriority}`);
    assert(remPriority === 'Medium',
        `Without Velina, Remielle should be Medium — she completes a triple-anomaly team, ` +
        `just not at her ceiling. Got ${remPriority}`);
});

await runTest(41, 'Adding Velina to the same roster raises Remielle above her no-Velina priority', () => {
    // Paired with TEST 40: same roster, plus Velina, must rate Remielle higher — the partner
    // ladder's top rung (see partner-ladder.md).
    const base = [
        'Miyabi', 'Alice', 'Promeia', 'Vivian', 'Nangong', 'Yuzuha',
        'Astra', 'Trigger', 'Nicole', 'Anby', 'Billy'
    ];
    const RANK = { Low: 0, Medium: 1, High: 2, Critical: 3 };

    const priorityOn = (roster) => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
        const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 });
        return result.absoluteVerdicts.get('ramiel') ?? null;
    };

    const without = priorityOn(base);
    const with_ = priorityOn([...base, 'Velina']);
    assert(without, 'Remielle should appear without Velina');
    assert(with_, 'Remielle should appear with Velina');
    assert(RANK[with_] > RANK[without],
        `Velina is the partner that unlocks Remielle's ceiling, so adding her must raise ` +
        `Remielle's priority: got ${without} without Velina and ${with_} with her`);
});

// TESTS 42-44: Claret (armorer/electric, light kit) must classify as primary armorer DPS,
// not a support unit, and credit electric-DPS coverage.

await runTest(42, 'Claret classifies as armorer DPS', () => {
    const claret = unitByName(allUnits, 'Claret');
    if (!claret) return; // unreleased data not present
    assert(hasDPSRole(claret), 'hasDPSRole(Claret) should be true');
    assert(getPrimaryDPSArchetype(claret) === 'armorer',
        `getPrimaryDPSArchetype(Claret) should be 'armorer', got ${getPrimaryDPSArchetype(claret)}`);
});

await runTest(43, 'Claret surfaces as armorer/electric DPS candidate', () => {
    const claret = unitByName(allUnits, 'Claret');
    if (!claret) return;
    // Roster with no armorer and no primary electric DPS.
    const roster = [
        'Miyabi', 'Nangong', 'Yuzuha', 'Astra', 'Rina',
        'Nicole', 'Anby', 'Billy'
    ];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });

    // Claret should appear in an armorer-DPS or electric-element gap card.
    const claretGaps = result.allGaps.filter(g =>
        g.units?.some(u => u.id === 'claret')
    );
    assert(claretGaps.length > 0,
        `Claret should appear in at least one gap; got: ${result.allGaps.map(g => g.id).join(', ')}`);

    const claretGapIds = claretGaps.map(g => g.id);
    const inDPSOrElemGap = claretGapIds.some(id =>
        id === 'dps-armorer' || id === 'element-electric' || id === 'depth-armorer'
    );
    assert(inDPSOrElemGap,
        `Claret should appear in dps-armorer / element-electric / depth-armorer, got: ${claretGapIds.join(', ')}`);

    // She should NOT be classified into a support gap.
    const supportGap = result.allGaps.find(g => g.id.startsWith('support'));
    if (supportGap) {
        assert(!supportGap.units?.some(u => u.id === 'claret'),
            'Claret should not appear in support gaps');
    }
});

await runTest(44, 'Electric DPS coverage improves when Claret is added to roster', () => {
    const claret = unitByName(allUnits, 'Claret');
    if (!claret) return;
    // Base roster has electric support (Rina) and electric stun (Anby) but no primary
    // electric DPS, so electric-DPS element coverage should be zero until Claret arrives.
    const baseRoster = [
        'Miyabi', 'Nangong', 'Yuzuha', 'Astra', 'Rina',
        'Nicole', 'Anby', 'Billy'
    ];
    const { unitStates: s0, ownedUnits: o0 } = buildSyntheticRoster(allUnits, baseRoster);
    const r0 = analyze(allUnits, s0, o0, { maxRecommendations: 10 });
    const electric0 = r0.coverage.elementQuality?.electric ?? 0;

    const withClaret = [...baseRoster, 'Claret'];
    const { unitStates: s1, ownedUnits: o1 } = buildSyntheticRoster(allUnits, withClaret);
    const r1 = analyze(allUnits, s1, o1, { maxRecommendations: 10 });
    const electric1 = r1.coverage.elementQuality?.electric ?? 0;

    assert(electric1 > electric0,
        `Electric coverage should improve when Claret is added — before: ${electric0}, after: ${electric1}`);
});

await runTest(45, 'An element covered only by a sub-DPS is not reported as having no options', () => {
    // Velina is a T0 wind anomaly SUB-DPS. Element quality counts primary carries only, so
    // wind reads 0 either way — but the reason line must not claim there is nothing. [GAP-01]
    const withVelina = ['Miyabi', 'Velina', 'Nangong', 'Astra', 'Nicole', 'Anby'];
    const { unitStates: s1, ownedUnits: o1 } = buildSyntheticRoster(allUnits, withVelina);
    const r1 = analyze(allUnits, s1, o1, { maxRecommendations: 20 });
    const windGap = r1.allGaps.find(g => g.id === 'element-wind');
    assert(windGap, 'a wind element gap should still fire — there is no primary wind carry');
    assert(!/no DPS options/i.test(windGap.reason),
        `wind reason must not claim no options while Velina is owned; got: "${windGap.reason}"`);
    assert(/sub-DPS/i.test(windGap.reason),
        `wind reason should name the sub-DPS; got: "${windGap.reason}"`);

    // Without any wind unit the original wording is still the right one.
    const noWind = ['Miyabi', 'Nangong', 'Astra', 'Nicole', 'Anby'];
    const { unitStates: s0, ownedUnits: o0 } = buildSyntheticRoster(allUnits, noWind);
    const r0 = analyze(allUnits, s0, o0, { maxRecommendations: 20 });
    const windGap0 = r0.allGaps.find(g => g.id === 'element-wind');
    assert(windGap0 && /no DPS options/i.test(windGap0.reason),
        `a wind-less roster should still read "no DPS options"; got: "${windGap0?.reason}"`);
});

await runTest(46, 'A carry whose only burst is a chain attack earns no recovery-debuff synergy', () => {
    // Severian's damage is `ultimate:strong: 2` + `chain: 3`. A MAX over those values read 3 —
    // the same as a 6000% ultimate — which paid Nangong's recovery debuff enough to clear the
    // synergy threshold and print "Severian has mechanical synergy with your Nangong". [PULL-03]
    const severian = unitByName(allUnits, 'Severian');
    if (!severian) return;
    const roster = ['Miyabi', 'Velina', 'Nangong', 'Astra', 'Nicole', 'Anby'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 30 });

    const claimsNangong = result.allGaps.some(g =>
        /Severian/.test(g.reason || '') && /Nangong/.test(g.reason || '')
    );
    assert(!claimsNangong,
        'no gap should claim Severian has mechanical synergy with Nangong');

    // The wind gap itself is legitimate and Severian should still be suggested for it.
    const windGap = result.allGaps.find(g => g.id === 'element-wind');
    assert(windGap?.units?.some(u => u.id === 'severian'),
        'Severian should still be a wind DPS candidate');
});

await runTest(47, 'A self-targeted buff credits only the teammate who switches it on', () => {
    // Severian's `buffs.cd` targets himself and fires beside another wind unit. Roxy earns that
    // fit; Dialyn and Norma do not, and his wind case must not read as a teammate conditional
    // (a 0.2 fit discount on every non-wind stunner, or an unmet codependency). [PULL-04]
    const severian = unitByName(allUnits, 'Severian');
    if (!severian) return;
    const { buffs: _drop, ...bareMechanics } = severian.mechanics;
    const stripped = { ...severian, mechanics: bareMechanics };
    const [roxy, dialyn, norma] = ['Roxy', 'Dialyn', 'Norma'].map(n => unitByName(allUnits, n));

    assert(mechanicsFitScore(roxy, severian) > mechanicsFitScore(roxy, stripped),
        `Roxy's fit for Severian must include his passive: ${mechanicsFitScore(roxy, severian)} vs ${mechanicsFitScore(roxy, stripped)}`);
    for (const s of [dialyn, norma]) {
        assert(mechanicsFitScore(s, severian) === mechanicsFitScore(s, stripped),
            `${s.name}'s fit for Severian must not move: ${mechanicsFitScore(s, severian)} vs ${mechanicsFitScore(s, stripped)}`);
    }

    // The dependency check only runs for codependent units, so ask it about a codependent clone —
    // otherwise this half passes whatever the accessor does.
    const codep = u => ({ ...u, mechanics: { ...u.mechanics, scaling: { ...u.mechanics.scaling, codependent: 3 } } });
    const { ownedUnits } = buildSyntheticRoster(allUnits, ['Dialyn', 'Astra', 'Nicole']);
    const deps = JSON.stringify(checkTeamDependencies(codep(severian), ownedUnits, allUnits));
    const depsBare = JSON.stringify(checkTeamDependencies(codep(stripped), ownedUnits, allUnits));
    assert(deps === depsBare, `a self-targeted buff must not create a team dependency: ${deps} vs ${depsBare}`);
});

// TEST 48: a narrow anomaly roster (from a player's share URL). Velina read "No" on her banner
// tile and the roster rated Well-Rounded. Covers PULL-05/06/07 and GAP-02/03/04.

await runTest(48, 'Narrow anomaly roster: banner T0 is High, join locks respected, rating reads narrow', () => {
    const roster = [
        'Aria', 'Claret', 'Jane Doe', 'Nangong', 'Remielle', 'Yanagi', 'Yuzuha',
        'Grace', 'Soldier 11', 'Pyrois',
        'Anton', 'Billy', 'Corin', 'Piper', 'Komano', 'Ben', 'Lucy', 'Nicole',
        'Pan Yinhu', 'Seth', 'Soukaku', 'Anby', 'Pulchra'
    ];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    assert(ownedUnits.length === roster.length, `fixture: expected ${roster.length} owned units, got ${ownedUnits.length}`);

    // (a) A T0 on a current/upcoming banner is High; off every banner she gets no such floor.
    const onBanner = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10, opportunityIds: ['velina'] });
    assert(onBanner.absoluteVerdicts.get('velina') === 'High',
        `Velina on a banner should be High, got ${onBanner.absoluteVerdicts.get('velina') ?? 'No'}`);
    const offBanner = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 });
    assert(offBanner.absoluteVerdicts.get('velina') !== 'High',
        `Velina off every banner should not be floored to High, got ${offBanner.absoluteVerdicts.get('velina')}`);

    // (b) Nangong joins anomaly teams only, so she does not cover attack or armorer stun.
    const stunGap = findGap(onBanner, 'stunner');
    assert(stunGap, 'the stunner gap should fire: Nangong cannot join the attack/armorer carries');
    assert(/Nangong/.test(stunGap.reason), `stunner reason should name Nangong: ${stunGap.reason}`);
    const tc = onBanner.coverage.teamCoverage;
    assert(tc.armorer.stunner?.id !== 'nangong' && tc.attack.stunner?.id !== 'nangong',
        'Nangong must not be the fieldable stunner for attack or armorer teams');
    assert(tc.anomaly.stunner?.id === 'nangong', 'Nangong should be the anomaly stunner');

    // (c) No mechanical-synergy pair with a unit Nangong can't legally share a team with.
    const nangongSyn = findGap(onBanner, 'mech-synergy-nangong');
    for (const u of nangongSyn?.units ?? []) {
        assert(u.tags.includes('anomaly'), `${u.name} cannot join Nangong, so must not pair with her`);
    }

    // (d) Remielle is lumen: she does not hold the anomaly sub-DPS slot shut. Without Grace the
    // only other anomaly sub-DPS is gone, so the gap must open even though Remielle is owned.
    const noGrace = buildSyntheticRoster(allUnits, roster.filter(n => n !== 'Grace'));
    const noGraceResult = analyze(allUnits, noGrace.unitStates, noGrace.ownedUnits, { maxRecommendations: 10 });
    assert(hasGap(noGraceResult, 'subdps-anomaly'),
        'subdps-anomaly should fire when Remielle is the only anomaly sub-DPS — she triggers no reaction');

    // (e) Narrow roster: only anomaly has premium stun and support.
    const { assessment } = onBanner;
    const ORDER = ['Significant Gaps', 'Partial Coverage', 'Solid Foundation', 'Well-Rounded', 'Strong Coverage', 'Fully Loaded'];
    assert(ORDER.indexOf(assessment.ratingTier) <= ORDER.indexOf('Partial Coverage'),
        `a narrow anomaly roster should rate at most Partial Coverage, got ${assessment.ratingTier}`);
    assert(assessment.shapeLabel === 'Narrow: Anomaly', `shape label should be "Narrow: Anomaly", got ${assessment.shapeLabel}`);
});

// TEST 49: Remielle off-banner — the owner's triple-anomaly table, not a Depth card.
await runTest(49, 'Remielle verdict follows whether a triple-anomaly team can be assembled', () => {
    const filler = ['Nicole', 'Anby', 'Billy', 'Astra', 'Trigger'];
    const verdictFor = (names) => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, [...names, ...filler]);
        return analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 }).absoluteVerdicts.get('ramiel') ?? 'No';
    };
    const cases = [
        [['Aria'], 'No'],                   // fewer than two other anomaly agents
        [['Aria', 'Piper'], 'Low'],         // only works through A-rank Piper
        [['Aria', 'Jane Doe'], 'Medium'],   // two S-rank anomaly, no Velina
        [['Aria', 'Velina'], 'High'],       // Velina plus another S-rank anomaly
    ];
    for (const [names, want] of cases) {
        const got = verdictFor(names);
        assert(got === want, `Remielle with ${names.join(' + ')} should be ${want}, got ${got}`);
    }
    // A Depth card would claim she adds carry depth; she is a sub-DPS.
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, ['Aria', 'Jane Doe', ...filler]);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 10 });
    assert(!(findGap(result, 'depth-anomaly')?.units ?? []).some(u => u.id === 'ramiel'),
        'Remielle must not appear as an Anomaly Depth candidate');
});

// TEST 50: two on-field anomaly carries of different elements react with each other. [GAP-02]
await runTest(50, 'Two anomaly carries of different elements are each other\'s reaction partner', () => {
    // Alice, not Jane: two T1.5 carries are "outclassed" by an available T0, which is a different gap.
    const pair = buildSyntheticRoster(allUnits, ['Alice', 'Yanagi', 'Nicole', 'Anby', 'Billy']);
    const pairResult = analyze(allUnits, pair.unitStates, pair.ownedUnits, { maxRecommendations: 10 });
    assert(!hasGap(pairResult, 'anomaly-partner'),
        'Alice (physical) and Yanagi (electric) disorder together — no reaction-partner gap');
    const subdps = findGap(pairResult, 'subdps-anomaly');
    assert(subdps && /react with each other/.test(subdps.reason),
        `the sub-DPS gap is still the upgrade, worded as such: ${subdps?.reason}`);

    // A lone carry is not her own partner.
    const solo = buildSyntheticRoster(allUnits, ['Miyabi', 'Nicole', 'Anby', 'Billy']);
    const soloGap = findGap(analyze(allUnits, solo.unitStates, solo.ownedUnits, { maxRecommendations: 10 }), 'anomaly-partner');
    assert(soloGap && /no anomaly partner/.test(soloGap.reason), `Miyabi alone has no partner: ${soloGap?.reason}`);
});

// TEST 51: the priority budget ranks pulls the way the owner reads this roster. [PULL-08]
await runTest(51, 'Priority budget: Velina and Norma are the two Highs on a narrow anomaly roster', () => {
    const roster = [
        'Aria', 'Claret', 'Jane Doe', 'Nangong', 'Remielle', 'Yanagi', 'Yuzuha',
        'Grace', 'Soldier 11', 'Pyrois',
        'Anton', 'Billy', 'Corin', 'Piper', 'Komano', 'Ben', 'Lucy', 'Nicole',
        'Pan Yinhu', 'Seth', 'Soukaku', 'Anby', 'Pulchra'
    ];
    const banners = ['roxy', 'promeia', 'phoenix', 'velina', 'severian', 'norma'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 50, opportunityIds: banners });
    const recs = result.recommendations;

    // (a) Two Highs: the banner T0s Velina and Norma, each its own entry.
    const high = recs.filter(r => r.priority === 'High');
    assert(high.length === 2, `expected exactly 2 High entries, got ${high.length}: ${high.map(r => r.title).join(', ')}`);
    assert(high.some(r => r.units[0].id === 'velina'), 'Velina should lead a High entry');
    assert(high.some(r => r.units[0].id === 'norma'), 'Norma should lead a High entry');

    // (b) Norma serves Claret and Pyrois too, so Roxy sits below her.
    const RANK = { High: 2, Medium: 1, Low: 0 };
    assert(RANK[result.unitVerdicts.get('roxy')] < RANK[result.unitVerdicts.get('norma')],
        `Roxy (${result.unitVerdicts.get('roxy')}) should be below Norma (${result.unitVerdicts.get('norma')})`);

    // (c) At most four Mediums; deepening the narrow anomaly core is not a priority.
    assert(recs.filter(r => r.priority === 'Medium').length <= 4, 'at most 4 Medium entries');
    const depth = recs.find(r => r.title === 'Anomaly Depth');
    assert(!depth || depth.priority === 'Low', `Anomaly Depth should be Low on a narrow anomaly roster, got ${depth?.priority}`);

    // (d) Tiles agree with entries: no unit's verdict exceeds its entry's priority.
    for (const r of recs) for (const u of r.units) {
        assert(RANK[result.unitVerdicts.get(u.id)] <= RANK[r.priority],
            `${u.name} reads ${result.unitVerdicts.get(u.id)} in a ${r.priority} entry`);
    }

    // (e) The budget only demotes when a tier is already full.
    for (const r of recs.filter(x => x.budgetedFrom)) {
        const full = r.budgetedFrom === 'High' ? high.length === 2 : recs.filter(x => x.priority === 'Medium').length === 4;
        assert(full, `${r.title} was demoted from ${r.budgetedFrom} without its tier being full`);
    }
});

// TEST 52: sub-DPS buckets follow the archetypes a unit joins; a filled slot is still a gap
// when the best candidate is far ahead. [GAP-05] [GAP-06]
await runTest(52, 'Roxy/Norma back the archetypes they join; Grace does not hold the anomaly sub-DPS slot shut', () => {
    const [roxy, norma, grace] = ['Roxy', 'Norma', 'Grace'].map(n => unitByName(allUnits, n));
    assert(subdpsArchetypes(roxy).join() === 'attack,armorer,rupture', `Roxy: ${subdpsArchetypes(roxy)}`);
    assert(subdpsArchetypes(norma).join() === 'attack,rupture', `Norma: ${subdpsArchetypes(norma)}`);
    assert(subdpsArchetypes(grace).join() === 'anomaly', `a tagged sub-DPS keeps its tag: ${subdpsArchetypes(grace)}`);

    // (a) An owned Roxy or Norma is an attack sub-DPS: the gap closes, and unowned they are candidates.
    for (const stunner of ['Roxy', 'Norma']) {
        const r = buildSyntheticRoster(allUnits, ['Ye Shunguang', stunner, 'Nicole', 'Anby', 'Billy']);
        const res = analyze(allUnits, r.unitStates, r.ownedUnits, { maxRecommendations: 20 });
        assert(!hasGap(res, 'subdps-attack'), `${stunner} owned should close subdps-attack`);
    }
    const bare = buildSyntheticRoster(allUnits, ['Sigrid', 'Nicole', 'Anby', 'Billy']);
    const bareGap = findGap(analyze(allUnits, bare.unitStates, bare.ownedUnits, { maxRecommendations: 20 }), 'subdps-attack');
    assert(bareGap && ['roxy', 'norma'].every(id => bareGap.units.some(u => u.id === id)),
        'Roxy and Norma should be subdps-attack candidates on a strong attack roster without one');

    // (b) Grace (T1.5) beside Aria/Jane/Yanagi: the sub-DPS gap opens on Velina; the partner gap stays shut.
    const roster = ['Aria', 'Jane Doe', 'Yanagi', 'Grace', 'Nangong', 'Yuzuha', 'Nicole', 'Anby', 'Billy'];
    const g = buildSyntheticRoster(allUnits, roster);
    const gRes = analyze(allUnits, g.unitStates, g.ownedUnits, { maxRecommendations: 20 });
    const gGap = findGap(gRes, 'subdps-anomaly');
    assert(gGap && gGap.units.some(u => u.id === 'velina'), 'Grace T1.5 should leave the sub-DPS gap open on Velina');
    assert(!hasGap(gRes, 'anomaly-partner'), 'Aria covers the partner gap');

    // (c) The margin is a full 1.5 tiers: a T1 sub-DPS (Burnice) still closes the gap.
    const b = buildSyntheticRoster(allUnits, ['Yanagi', 'Burnice', 'Nicole', 'Anby', 'Billy']);
    assert(!hasGap(analyze(allUnits, b.unitStates, b.ownedUnits, { maxRecommendations: 20 }), 'subdps-anomaly'),
        'Burnice (T1) must still close subdps-anomaly');
});

// TEST 53: Phoenix's declared partner requirement, a priority ceiling. Owner: Velina + Remielle is 3
// (no cap), Velina alone 2 (Medium), Remielle alone 1 (Low), neither 0 (never recommended). Her
// `scaling.codependent` is a `{ cases }` spec read off her best legal team. [CODEP-03] [CODEP-04]
//
// Every verdict is compared against the same roster run with a clone of Phoenix whose declaration
// is stripped, so the assertion is "this ceiling capped her" and not a hard-coded rank. It reads
// her absolute verdict, before the priority budget [PULL-08] ranks her against the roster.
await runTest(53, 'Phoenix codependent — a ceiling set by Velina and Remielle', () => {
    const BASE = ['Anby', 'Billy', 'Nicole', 'Corin', 'Piper', 'Lucy', 'Soukaku', 'Seth', 'Ben', 'Koleda', 'Yuzuha'];
    const RANK = ['High', 'Medium', 'Low'];
    const capAt = (p, ceiling) => RANK[Math.max(RANK.indexOf(p), RANK.indexOf(ceiling))];
    const phoenix = unitByName(allUnits, 'Phoenix');
    assert(typeof phoenix.mechanics.scaling.codependent === 'object',
        'fixture: Phoenix must declare her partner requirement as a { cases } spec');
    const undeclared = allUnits.map(u => u.id !== 'phoenix' ? u
        : { ...u, mechanics: { ...u.mechanics, scaling: { ...u.mechanics.scaling, codependent: undefined } } });

    const phoenixRun = (units, names) => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(units, names);
        const result = analyze(units, unitStates, ownedUnits, { maxRecommendations: 20 });
        return {
            verdict: result.absoluteVerdicts.get('phoenix') ?? null,
            notes: result.recommendations.find(r => r.units.some(u => u.id === 'phoenix'))?.teamDependencyNotes ?? []
        };
    };
    const levelOn = names => codependenceCeiling(phoenix, buildSyntheticRoster(allUnits, names).ownedUnits, allUnits).level;

    // (A) Neither partner: level 0, never recommended.
    assert(levelOn(BASE) === 0, `(A) neither partner must be level 0, got ${levelOn(BASE)}`);
    assert(phoenixRun(undeclared, BASE).verdict, '(A) fixture: the stripped clone must be recommended, or removal is untestable');
    assert(!phoenixRun(allUnits, BASE).verdict, '(A) Phoenix must not be recommended without Velina or Remielle');

    // (B-D) Each partner set caps her at its level, and names the partner that would lift it.
    const cases = [
        [['Velina', 'Remielle'], 3, 'High', null],
        [['Velina'], 2, 'Medium', 'ramiel'],
        [['Remielle'], 1, 'Low', 'velina'],
    ];
    let bites = false;
    for (const [extra, level, ceiling, missing] of cases) {
        const names = [...BASE, ...extra];
        const label = extra.join(' + ');
        assert(levelOn(names) === level, `(${label}) expected level ${level}, got ${levelOn(names)}`);
        const got = phoenixRun(allUnits, names);
        const ref = phoenixRun(undeclared, names);
        assert(got.verdict && ref.verdict, `(${label}) fixture: Phoenix must be recommended in both runs`);
        assert(got.verdict === capAt(ref.verdict, ceiling),
            `(${label}) expected ${ref.verdict} capped at ${ceiling}, got ${got.verdict}`);
        if (got.verdict !== ref.verdict) bites = true;
        const named = got.notes.flatMap(n => n.providers.map(p => p.id));
        if (missing) assert(named.includes(missing), `(${label}) the note must name ${missing}, got [${named.join(', ')}]`);
        else assert(got.notes.length === 0, `(${label}) her card must carry no dependency note`);
    }
    assert(bites, 'fixture: at least one ceiling must lower her below the stripped clone, or this proves nothing');
});

// TEST 54: the codependent ceiling is generic. [CODEP-04] [CODEP-05] [PULL-01]
await runTest(54, 'Codependent ceiling: element clash, SAnby buff consumer, level 0, generic team card', () => {
    const filler = ['Nicole', 'Anby', 'Billy', 'Astra', 'Trigger'];
    const run = (units, names, opts = {}) => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(units, names);
        return analyze(units, unitStates, ownedUnits, { maxRecommendations: 50, ...opts });
    };
    const recOf = (result, id) => result.recommendations.find(r => r.units.some(u => u.id === id));
    const withScaling = (id, codependent) => allUnits.map(u => u.id !== id ? u
        : { ...u, mechanics: { ...u.mechanics, scaling: { ...u.mechanics.scaling, codependent } } });

    // (a) Alice and Jane Doe are both physical: a triple-anomaly team, but nothing reacts — Low, with a note.
    const clash = run(allUnits, ['Alice', 'Jane Doe', ...filler]);
    assert(clash.absoluteVerdicts.get('ramiel') === 'Low',
        `(a) Remielle with Alice + Jane Doe should be Low, got ${clash.absoluteVerdicts.get('ramiel')}`);
    const clashNotes = (recOf(clash, 'ramiel')?.teamDependencyNotes ?? []).map(n => n.text).join(' | ');
    assert(/share an element/.test(clashNotes), `(a) Remielle's card must say they share an element: ${clashNotes}`);

    // (b) SAnby's aftershock buff needs an aftershock dealer; without one she drops a rank.
    const sanby = unitByName(allUnits, 'SAnby');
    const noDealer = ['Nicole', 'Anby', 'Billy', 'Corin', 'Lucy', 'Soukaku', 'Seth', 'Ben', 'Koleda'];
    const dep = checkTeamDependencies(sanby, buildSyntheticRoster(allUnits, noDealer).ownedUnits, allUnits);
    assert(dep.hasUnmetDependency && !dep.cannotFormTeam && !dep.cannotActivateBuffs,
        '(b) no aftershock dealer must be a partial, unmet dependency');
    assert(dep.notes.some(n => n.providers.some(p => p.id === 'trigger')), '(b) the note must name Trigger');
    const withDealer = checkTeamDependencies(sanby, buildSyntheticRoster(allUnits, [...noDealer, 'Trigger']).ownedUnits, allUnits);
    assert(!withDealer.hasUnmetDependency, '(b) Trigger owned must meet the dependency');
    const RANK = ['High', 'Medium', 'Low'];
    const got = run(allUnits, noDealer).absoluteVerdicts.get('sanby');
    const ref = run(withScaling('sanby', undefined), noDealer).absoluteVerdicts.get('sanby');
    assert(ref && ref !== 'Low', `(b) fixture: SAnby must read above Low without her flag, got ${ref}`);
    const want = RANK[RANK.indexOf(ref) + 1];
    assert(got === want, `(b) SAnby should drop one rank from ${ref} to ${want}, got ${got}`);

    // (c) codependent: 0 is never recommended, even as a T0 on a banner.
    const banned = run(withScaling('velina', 0), ['Miyabi', 'Nicole', 'Anby', 'Billy'], { opportunityIds: ['velina'] });
    assert(!recOf(banned, 'velina') && !banned.absoluteVerdicts.has('velina'),
        '(c) a unit at codependent: 0 must never be recommended');

    // (d) Any unit declaring a `countTag` spec gets a team card, not just Remielle.
    const declared = withScaling('sanby', { cases: [
        { when: { countTag: 'electric', minCount: 2 }, value: 2 },
        { value: 0 }
    ] });
    const card = run(declared, ['Trigger', 'Nicole', 'Billy', 'Anby']);
    const gap = card.allGaps.find(g => g.id === 'ladder-sanby');
    assert(gap && gap.title === 'SAnby: Double-Electric Team', `(d) expected a Double-Electric team card, got ${gap?.title}`);
    assert(card.absoluteVerdicts.get('sanby') === 'Medium',
        `(d) the card's level 2 is her verdict, got ${card.absoluteVerdicts.get('sanby')}`);
});

// TEST 55: Phoenix beside Burnice/Velina/Remielle. Owner: that roster already has fire-anomaly
// coverage, so Phoenix is not a High pull; without Burnice she can be. Two defects made her High:
// Burnice's conditional sub-DPS role was read in a vacuum, so the roster had "no anomaly carry"
// [GAP-07], and Miyabi's titled-T0 Depth bypass lifted every anomaly carry with her [GAP-08].
// Part (d): that promotion only stands in for candidates with an assist no better than its own [GAP-09].
await runTest(55, 'Phoenix is Low beside Burnice/Velina/Remielle, High without Burnice', () => {
    const filler = ['Nicole', 'Anby', 'Billy', 'Astra', 'Trigger'];
    const run = names => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, [...names, ...filler]);
        return analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    };
    const full = run(['Burnice', 'Velina', 'Remielle']);
    const noBurnice = run(['Velina', 'Remielle']);

    // (a) The owner's two verdicts.
    assert(full.absoluteVerdicts.get('phoenix') === 'Low',
        `(a) Phoenix beside Burnice/Velina/Remielle should be Low, got ${full.absoluteVerdicts.get('phoenix') ?? 'No'}`);
    assert(noBurnice.absoluteVerdicts.get('phoenix') === 'High',
        `(a) Phoenix beside Velina/Remielle alone should be High, got ${noBurnice.absoluteVerdicts.get('phoenix') ?? 'No'}`);

    // (b) Burnice leads a team beside an owned Velina, so the roster has an anomaly carry and a fire one.
    const dpsGap = findGap(full, 'dps-anomaly');
    assert(!dpsGap || !/no primary anomaly DPS/.test(dpsGap.reason),
        `(b) Burnice beside Velina is a primary anomaly DPS: ${dpsGap?.reason}`);
    assert(!hasGap(full, 'element-fire'), '(b) Burnice beside Velina covers fire');
    // ...and without Velina she is a sub-DPS again.
    const noVelina = findGap(run(['Burnice', 'Remielle']), 'dps-anomaly');
    assert(noVelina && /no primary anomaly DPS/.test(noVelina.reason),
        `(b) Burnice without Velina is a sub-DPS: ${noVelina?.reason}`);

    // (c) The titled bypass belongs to the titled unit: the Depth card does not carry Phoenix at 70.
    // Miyabi is T0.5 from 3.4, so a T0 copy of her plays the titled carry. [GAP-08]
    const titledPool = allUnits.map(u => u.id === 'miyabi' ? { ...u, tier: 0 } : u);
    const titled = (() => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(titledPool, ['Burnice', 'Velina', 'Remielle', ...filler]);
        return analyze(titledPool, unitStates, ownedUnits, { maxRecommendations: 20 });
    })();
    const depth = findGap(titled, 'depth-anomaly');
    assert(depth && depth.units.some(u => u.id === 'miyabi'), '(c) fixture: Miyabi should hold the anomaly Depth card');
    assert(!depth.units.some(u => u.id === 'phoenix'), '(c) Phoenix must not ride Miyabi\'s titled-T0 bypass');
    // (d) A promoted carry stands in only for candidates whose assist is no better than its own;
    // defensive beats evasive. Clones of Yanagi with no sub-DPS condition play the candidates. [GAP-09]
    const yanagi = unitByName(allUnits, 'Yanagi');
    const carryClone = (id, name, element, assist) => ({ ...yanagi, id, name, tier: 0.5, limited: true,
        tags: yanagi.tags.filter(t => !t.startsWith('assist:') && t !== 'title' && t !== 'electric').concat(element, assist),
        mechanics: { ...yanagi.mechanics, pseudoRole: undefined } });
    const pool = [...allUnits,
        carryClone('kafka', 'Kafka', 'electric', 'assist:defensive'),
        carryClone('temelo', 'Temelo', 'electric', 'assist:evasive'),
        carryClone('ember', 'Ember', 'fire', 'assist:evasive')];
    assert(unitByName(allUnits, 'Grace').tags.includes('assist:evasive'), '(d) fixture: Grace is evasive');
    assert(unitByName(allUnits, 'Burnice').tags.includes('assist:defensive'), '(d) fixture: Burnice is defensive');
    const runPool = names => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(pool, [...names, ...filler]);
        return analyze(pool, unitStates, ownedUnits, { maxRecommendations: 30 });
    };
    const anomalyGapFor = (result, id) =>
        result.allGaps.find(g => /^dps-anomaly(:evasive)?$/.test(g.id) && g.units.some(u => u.id === id));
    const noPrimary = g => /no primary anomaly DPS/.test(g?.reason ?? '');

    const grace = runPool(['Grace', 'Velina']);
    // Grace (evasive) does not stand in for Kafka (defensive): Kafka reads as on a roster without her.
    assert(noPrimary(anomalyGapFor(grace, 'kafka')),
        `(d) Grace must not cover defensive Kafka: ${anomalyGapFor(grace, 'kafka')?.reason}`);
    assert(grace.absoluteVerdicts.get('kafka') === runPool(['Velina']).absoluteVerdicts.get('kafka'),
        '(d) Kafka\'s verdict must not depend on owning an evasive Grace');
    // Grace does stand in for Temelo (evasive).
    const temeloGap = anomalyGapFor(grace, 'temelo');
    assert(temeloGap && !noPrimary(temeloGap), `(d) Grace must cover evasive Temelo: ${temeloGap?.reason}`);
    // Burnice (defensive) stands in for an evasive candidate too.
    const emberGap = anomalyGapFor(runPool(['Burnice', 'Velina']), 'ember');
    assert(!emberGap || !noPrimary(emberGap), `(d) defensive Burnice must cover evasive Ember: ${emberGap?.reason}`);
});

// TESTS 56-60: the community review (PULL-016). Each pins one child ticket's reproduction and
// is KNOWN_RED until that ticket is fixed. Rosters are rebuilt from the complaint, starters included.
const starters = ['Nicole', 'Anby', 'Billy'];
const runRoster = (names, pool = allUnits) => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(pool, [...starters, ...names]);
    return analyze(pool, unitStates, ownedUnits, { maxRecommendations: 20 });
};
const idOf = name => unitByName(allUnits, name).id;
const gapsListing = (result, name, idPattern = /./) =>
    result.allGaps.filter(g => idPattern.test(g.id) && g.units.some(u => u.id === idOf(name)));

// TEST 56 (PULL-017): Velina is a wind anomaly sub-DPS, not a Severian attack partner. Severian's
// wind self-buff [PULL-04] must not make her "mechanical synergy with your Severian".
await runTest(56, 'Velina is not sold as synergy with Severian beside Remielle', () => {
    const result = runRoster(['Severian', 'Remielle', 'Phoenix', 'Yuzuha']);
    const offenders = gapsListing(result, 'Velina').filter(g =>
        g.bestPairName === 'Severian' || /Severian/.test(`${g.title} ${g.reason}`));
    assert(offenders.length === 0,
        `Velina should not be pitched through Severian: ${offenders.map(g => `${g.id} "${g.reason}"`).join('; ')}`);
});

// TEST 57 (PULL-018): Lighter reaches Sunbringer only through a Calydon third (Pulchra). The Fire
// Stunner gap must use the same join-chain rule as the synergy detector. [PULL-07]
await runTest(57, 'Lighter is not a Fire Stunner candidate for Sunbringer', () => {
    const result = runRoster(['Sunbringer', 'Piper', 'Pulchra', 'Lucy', 'Soukaku']);
    const fire = findGap(result, 'stunner-element-fire');
    assert(!fire || !fire.units.some(u => u.id === idOf('Lighter')),
        `Lighter should not be offered as a premium fire stunner for Sunbringer: ${fire?.units.map(u => u.name).join(', ')}`);
});

// TEST 58 (PULL-019): no list puts a unit first for being titled. Stripping the title from every
// unit but Remielle must leave every non-Depth gap's order unchanged. Owner: for an attack gap,
// Ye Shunguang, Sigrid and Severian are "any of the above" — YSG, codependent on Sunna or Zhao,
// must not be advocated past the other two.
await runTest(58, 'Titled units are not sorted first; Ye Shunguang shares the attack card with Sigrid and Severian', () => {
    const roster = ['Norma', 'Caesar', 'Lucy'];
    const result = runRoster(roster);
    const untitled = allUnits.map(u => (u.tags.includes('title') && u.name !== 'Remielle')
        ? { ...u, tags: u.tags.filter(t => t !== 'title') } : u);
    const control = runRoster(roster, untitled);

    // (a) Same order with and without titles.
    const moved = [];
    for (const g of result.allGaps) {
        if (g.id.startsWith('depth-')) continue;
        const twin = control.allGaps.find(x => x.id === g.id);
        if (!twin) continue;
        const a = g.units.map(u => u.name).join(', ');
        const b = twin.units.map(u => u.name).join(', ');
        if (a !== b) moved.push(`${g.id}: [${a}] vs untitled [${b}]`);
    }
    assert(moved.length === 0, `(a) the title tag reorders candidates:\n        ${moved.join('\n        ')}`);

    // (b) Sigrid (510.1) and Severian (529.0) out-team Ye Shunguang (354.8) on this roster.
    const rank = { High: 3, Medium: 2, Low: 1 };
    const v = name => rank[result.absoluteVerdicts.get(idOf(name))] ?? 0;
    for (const name of ['Sigrid', 'Severian']) {
        assert(v(name) >= v('Ye Shunguang'),
            `(b) ${name} (${result.absoluteVerdicts.get(idOf(name))}) should not be below Ye Shunguang (${result.absoluteVerdicts.get(idOf('Ye Shunguang'))})`);
    }

    // (c) "Any of the above": no card of her own. The card that holds YSG holds Sigrid and Severian.
    const ysgCard = result.recommendations.find(c => c.units.some(u => u.id === idOf('Ye Shunguang')));
    if (ysgCard) {
        const names = ysgCard.units.map(u => u.name);
        assert(names.includes('Sigrid') && names.includes('Severian'),
            `(c) Ye Shunguang's card "${ysgCard.title}" should also offer Sigrid and Severian: ${names.join(', ')}`);
    }
});

// TEST 59 (PULL-020): every stunner card respects legality [PULL-07], including the "own none" and
// "own one" branches. Nangong joins only on anomaly; Dialyn and Norma do not join anomaly.
await runTest(59, 'Stunner cards only offer stunners who can stun for the roster', () => {
    const stunGaps = /^stunner/;
    const listed = (result, name) => gapsListing(result, name, stunGaps).map(g => g.id);

    // (a) no limited stunner, attack-only roster: no Nangong.
    const zhu = listed(runRoster(['Zhu Yuan', 'Seth']), 'Nangong');
    assert(zhu.length === 0, `(a) Nangong offered to a Zhu Yuan roster in ${zhu.join(', ')}`);

    // (b) no limited stunner, anomaly-only roster: no Dialyn, no Norma.
    const anomaly = runRoster(['Miyabi', 'Yanagi', 'Soukaku']);
    for (const name of ['Dialyn', 'Norma']) {
        const ids = listed(anomaly, name);
        assert(ids.length === 0, `(b) ${name} offered to a Miyabi/Yanagi roster in ${ids.join(', ')}`);
    }

    // (c) exactly one limited stunner (Norma), attack-only roster: no Nangong in Stunner Coverage.
    const norma = listed(runRoster(['Norma', 'Caesar', 'Lucy']), 'Nangong');
    assert(norma.length === 0, `(c) Nangong offered to a Norma/Caesar/Lucy roster in ${norma.join(', ')}`);
});

// TEST 60 (PULL-021): the Premium Support card respects legality and fit, including when the
// roster owns no limited support. Lucia is the rupture support and declares avoid: attack.
await runTest(60, 'Support cards fit the carry: Lucia for Yixuan, never for an attack roster', () => {
    const supportGaps = /^support/;

    // (a) Yixuan only: Lucia leads, and the attack/armorer supports are not offered.
    const yix = runRoster(['Yixuan']);
    const cards = yix.allGaps.filter(g => supportGaps.test(g.id));
    assert(cards.length > 0, '(a) a Yixuan-only roster should get a support card');
    for (const g of cards) {
        assert(g.units[0]?.id === idOf('Lucia'),
            `(a) ${g.id} should lead with Lucia: ${g.units.map(u => u.name).join(', ')}`);
        const wrong = g.units.filter(u => ['Sunna', 'Astra', 'Cecilia', 'Robin'].includes(u.name));
        assert(wrong.length === 0, `(a) ${g.id} offers non-rupture supports: ${wrong.map(u => u.name).join(', ')}`);
    }

    // (b) attack-only roster: no Lucia.
    const atk = gapsListing(runRoster(['Zhu Yuan', 'Ellen', 'Soldier 11']), 'Lucia', supportGaps);
    assert(atk.length === 0, `(b) Lucia offered to an attack roster in ${atk.map(g => g.id).join(', ')}`);
});

// TEST 61 (PULL-022): a codependent pull is never recommended without the partner it needs.
// Owner: on a Remielle + Vivian base, Phoenix without Velina is not worth recommending; if Phoenix
// is recommended at all, Velina must be, at least as high. Vivian is never a carry.
await runTest(61, 'Phoenix on a Remielle + Vivian roster brings Velina with her', () => {
    const rank = { High: 3, Medium: 2, Low: 1 };
    const result = runRoster(['Remielle', 'Vivian']);
    const verdict = name => result.absoluteVerdicts.get(idOf(name));

    // (a) The owner's case.
    if (verdict('Phoenix')) {
        assert((rank[verdict('Velina')] ?? 0) >= rank[verdict('Phoenix')],
            `(a) Phoenix is ${verdict('Phoenix')} but Velina is ${verdict('Velina') ?? 'No'}`);
    }

    // (b) The rule in general, on the same roster: every recommended card whose dependency note
    // names missing partners has at least one of those partners recommended too.
    for (const card of result.recommendations) {
        for (const note of card.teamDependencyNotes ?? []) {
            const ids = note.providers.map(p => p.id);
            assert(ids.some(id => result.absoluteVerdicts.has(id)),
                `(b) "${card.title}" needs one of [${note.providers.map(p => p.name ?? p.id).join(', ')}], none recommended`);
        }
    }
});

// TEST 62 (PULL-023): a card answers a roster gap, but must also say how its candidates compare,
// with ladder operators (documentation/ux/ladders.md). Ju Fufu (T0.5, P6) is clearly ahead of
// Lighter (T1) and Qingyi (T2) in a low-stunner roster's stunner gap.
await runTest(62, 'Stunner gap orders Ju Fufu above Lighter and Qingyi with ladder markers', () => {
    // Rungs of a ladder string: [{ names, op }] where op joins this rung to the next.
    const rungsOf = ladder => {
        const parts = ladder.replace(/[()[\]]/g, '').split(/\s*(>>|>|=|~)\s*/);
        const rungs = [];
        for (let i = 0; i < parts.length; i += 2) {
            rungs.push({ names: parts[i].split(',').map(s => s.trim()), op: parts[i + 1] ?? null });
        }
        return rungs;
    };
    const strictlyAbove = (rungs, a, b) => {
        const ia = rungs.findIndex(r => r.names.includes(a));
        const ib = rungs.findIndex(r => r.names.includes(b));
        return ia >= 0 && ib > ia && rungs.slice(ia, ib).some(r => r.op === '>' || r.op === '>>');
    };

    for (const roster of [['Ellen', 'Soukaku', 'Lycaon'], ['Zhu Yuan', 'Seth']]) {
        const gap = findGap(runRoster(roster), 'stunner');
        const label = roster.join('/');
        assert(gap, `(${label}) fixture: expected a stunner gap`);
        assert(typeof gap.ladder === 'string',
            `(${label}) the stunner gap should carry a ladder string ranking its candidates, got ${gap.ladder}`);
        const rungs = rungsOf(gap.ladder);
        assert(strictlyAbove(rungs, 'Ju Fufu', 'Lighter'),
            `(${label}) Ju Fufu should be strictly above Lighter: ${gap.ladder}`);
        // Qingyi (T2) is not recommended at all once PULL-025 lands; if listed, she is below Ju Fufu.
        if (rungs.some(r => r.names.includes('Qingyi'))) {
            assert(strictlyAbove(rungs, 'Ju Fufu', 'Qingyi'),
                `(${label}) Ju Fufu should be strictly above Qingyi: ${gap.ladder}`);
        }
    }
});

// TEST 63 (PULL-024): flex weight 2+ makes a unit joinable as the third slot in the pull engine's
// team legality [PULL-07]. Owner: Yuzuha is flex 2 — attackers do not miss her anomaly buildup.
await runTest(63, 'Flex 2+ units join any legal pair: Yuzuha supports Norma / Severian', () => {
    const yuzuha = unitByName(allUnits, 'Yuzuha');
    const roster = ['Norma', 'Severian', 'Caesar', 'Lucy'];
    const supportGapsListing = result => gapsListing(result, 'Yuzuha', /^support/);
    const withYuzuhaFlex = flex => allUnits.map(u => u.id === yuzuha.id ? { ...u, flex } : u);

    // (a) Data: Yuzuha is flex 2.
    assert(yuzuha.flex === 2, `(a) Yuzuha's flex weight should be 2, got ${yuzuha.flex}`);

    // (b) At flex 2 she is an attack-support candidate for this roster.
    const two = supportGapsListing(runRoster(roster, withYuzuhaFlex(2)));
    assert(two.length > 0, '(b) a flex-2 Yuzuha should be offered as support for Norma / Severian');

    // (c) At flex 1 she is not: the change must come from the flex weight, not from her join.
    const one = supportGapsListing(runRoster(roster, withYuzuhaFlex(1)));
    assert(one.length === 0, `(c) a flex-1 Yuzuha should not be offered to attack: ${one.map(g => g.id).join(', ')}`);
});

// TEST 64 (PULL-025): who may never be a pull. Owner: nothing at T2 or below, nothing on behalf of an
// owned T2-or-below unit, T1.5 only in narrow cases (Orphie beside Trigger + SAnby), and never a
// loss-pool (Caesar, Yanagi, Zhu Yuan) or free (SAnby, Jane Doe, Hugo) unit, whatever its tier.
// Violations are collected across the whole sweep so one run lists them all.
await runTest(64, 'No T2-or-below, loss-pool or free pulls; T1.5 only in narrow cases', () => {
    const EXCLUDED = ['Caesar', 'Yanagi', 'Zhu Yuan', 'SAnby', 'Jane Doe', 'Hugo'];
    const SWEEP = [
        [], ['Zhu Yuan', 'Seth'], ['Ellen', 'Soukaku', 'Lycaon'], ['Harumasa', 'Seth', 'Anton'],
        ['Norma', 'Caesar', 'Lucy'], ['Severian', 'Remielle', 'Vivian'], ['Yixuan'],
        ['Miyabi', 'Yanagi', 'Soukaku'], ['Evelyn', 'Lucy', 'Burnice'], ['Caesar', 'Ellen'],
        ['Harumasa', 'Qingyi'],
    ];
    const problems = [];
    for (const roster of SWEEP) {
        const label = roster.length ? roster.join('/') : 'starters';
        const owned = new Set([...starters, ...roster]);
        const result = runRoster(roster);
        const verdictOf = u => result.absoluteVerdicts.get(u.id);

        for (const u of allUnits) {
            if (owned.has(u.name)) continue;
            const v = verdictOf(u);
            // (a) loss pool and free: no verdict, no gap.
            if (EXCLUDED.includes(u.name)) {
                const gaps = result.allGaps.filter(g => g.units.some(x => x.id === u.id)).map(g => g.id);
                if (v || gaps.length) problems.push(`(a) ${label}: ${u.name} ${v ?? 'No'} in [${gaps.join(', ')}]`);
                continue;
            }
            // (b) T2 or below: no verdict.
            if (u.tier >= 2 && v) problems.push(`(b) ${label}: ${u.name} T${u.tier} is ${v}`);
            // (d) T1.5: no verdict without Trigger + SAnby owned.
            if (u.tier === 1.5 && v) problems.push(`(d) ${label}: ${u.name} T1.5 is ${v}`);
        }

        // (c) nothing on behalf of an owned T2-or-below S-rank.
        const low = [...owned].map(n => unitByName(allUnits, n)).filter(u => u.rank === 'S' && u.tier >= 2);
        for (const g of result.allGaps) {
            for (const u of low) {
                if (g.bestPairName === u.name || new RegExp(`your ${u.name}\\b`).test(g.reason)) {
                    problems.push(`(c) ${label}: ${g.id} "${g.reason}"`);
                }
            }
        }
    }

    // (e) The allowed T1.5 case still works: Orphie beside an owned Trigger + SAnby.
    const orphie = runRoster(['Trigger', 'SAnby']).absoluteVerdicts.get(idOf('Orphie'));
    if (!orphie) problems.push('(e) Trigger/SAnby: Orphie should still be recommended');

    assert(problems.length === 0, `${problems.length} violation(s):\n        ${problems.join('\n        ')}`);
});

// Tests that are red ON PURPOSE. Same contract as test-mechanics.mjs's and test-rankings.mjs's
// KNOWN_RED: exits 0 only
// when the failing set is EXACTLY this map's keys — exits 1 the instant an entry starts
// passing (stale, remove it) or anything else fails. Every entry needs a reason; never add
// one just to silence a regression.
const KNOWN_RED = new Map([
    [56, 'PULL-017: Velina pitched as synergy with Severian'],
    [57, 'PULL-018: Lighter offered as a Fire Stunner for Sunbringer'],
    [58, 'PULL-019: titled units sorted first; Ye Shunguang on a card of her own'],
    [59, 'PULL-020: no-limited / one-limited stunner branches skip legality'],
    [60, 'PULL-021: no-limited support branch skips legality and fit'],
    [61, 'PULL-022: Phoenix recommended without Velina'],
    [62, 'PULL-023: cards carry no ladder of relative strength'],
    [63, 'PULL-024: Yuzuha flex 1, and the pull engine ignores flex'],
    [64, 'PULL-025: T2-or-below, loss-pool and free units recommended'],
]);

const failedNums = new Set(failures);
const stale = [...KNOWN_RED.keys()].filter(n => ranTests.has(n) && !failedNums.has(n));
const unexpected = [...failedNums].filter(n => !KNOWN_RED.has(n)).sort((a, b) => a - b);

console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0 && KNOWN_RED.size > 0) {
    const red = [...failedNums].filter(n => KNOWN_RED.has(n)).sort((a, b) => a - b);
    if (red.length > 0) {
        console.log(`\n${red.length} of those are KNOWN_RED (expected):`);
        for (const n of red) console.log(`  - TEST ${n}: ${KNOWN_RED.get(n)}`);
    }
}
if (stale.length > 0) {
    console.log(`\nSTALE KNOWN_RED: test(s) ${stale.join(', ')} are listed as expected-red but PASSED.`);
    console.log('That is good news, but remove the entry so the list keeps meaning something.');
}
if (unexpected.length > 0) {
    console.log(`\n${unexpected.length} UNEXPECTED failure(s): ${unexpected.map(n => `TEST ${n}`).join(', ')}`);
}

process.exit(unexpected.length > 0 || stale.length > 0 ? 1 : 0);
