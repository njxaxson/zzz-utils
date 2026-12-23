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
    mechanicsFitScore,
    makeTeamLegality
} from './app/public/lib/common/pull-engine.js';

// The titled-T0 Depth pitch. [GAP-08]
const TITLED_PITCH = /Void hunters and grandmasters tend to have significant power and longevity/;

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

// Yanagi is in the loss pool and never a pull [PULL-09], so a pullable T1 copy plays her here.
await runTest(4, 'Yanagi recommended as subdps when Miyabi is owned', () => {
    const roster = ['Miyabi', 'Nicole', 'Anby', 'Billy'];
    const pool = allUnits.map(u => u.id === 'yanagi' ? { ...u, acquisition: undefined, tier: 1 } : u);
    const { unitStates, ownedUnits } = buildSyntheticRoster(pool, roster);
    const result = analyze(pool, unitStates, ownedUnits, { maxRecommendations: 20 });
    const gap = findGap(result, 'subdps-anomaly');
    assert(gap, 'subdps-anomaly gap should fire — Miyabi has no subdps partner');
    const yanagi = gap.units.find(u => u.id === 'yanagi');
    assert(yanagi, 'Yanagi should appear as a subdps-anomaly candidate (her condition is met by owned Miyabi)');

    const real = buildSyntheticRoster(allUnits, roster);
    const realResult = analyze(allUnits, real.unitStates, real.ownedUnits, { maxRecommendations: 20 });
    assert(!realResult.absoluteVerdicts.has('yanagi'), 'the real Yanagi is loss-pool and must not be recommended');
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
    // No carry worth building on, so no archetype to support: support gaps are per archetype. [PULL-14]
    assert(!result.allGaps.some(g => g.id.startsWith('support')), 'expected no support gap without a carry to support');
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
    const supportGap = result.allGaps.find(g => g.id.startsWith('support-'));
    assert(supportGap, 'expected a per-archetype support gap');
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

    // Ju Fufu may surface on her own merits (her ultimate-damage buff on Ye Shunguang [BUFF-13]),
    // never through SAnby's synergy gap.
    for (const rec of result.recommendations.filter(r => r.units.some(u => u.id === 'ju-fufu'))) {
        assert(rec._card?.gap?.id !== 'mech-synergy-sanby',
            `Ju Fufu surfaced via mech-synergy-sanby (${rec.priority}) — Trigger already covers that role`);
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
    // On a banner, so her titled-T0 Depth card is in play and the drop has something to drop. [GAP-08]
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 15, opportunityIds: ['ysg'] });

    const ysgRec = result.recommendations.find(r => r.units.some(u => u.id === 'ysg'));
    assert(ysgRec, 'YSG should appear in recommendations');
    assert(ysgRec.teamDependencyNotes?.length > 0,
        'YSG recommendation should have teamDependencyNotes (veil providers missing)');

    const providerIds = ysgRec.teamDependencyNotes.flatMap(n => n.providers.map(p => p.id));
    assert(providerIds.includes('sunna'), 'Sunna should be listed as a veil provider');
    assert(providerIds.includes('zhao'), 'Zhao should be listed as a veil provider');

    // One rank lower than without the check.
    assert(result.absoluteVerdicts.get('ysg') !== 'High',
        `YSG priority should have been downgraded, got ${result.absoluteVerdicts.get('ysg')}`);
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
    // Codependent roster with Lucia removed and Zhao added; Zhao can't join rupture teams. Banyue
    // is the rupture carry: Komano (T2.5) is never the basis of a suggestion. [PULL-09]
    const roster = CODEPENDENT_ROSTER.filter(n => n !== 'Lucia').concat('Zhao', 'Banyue');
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
    // Cards show units in ladder order [PULL-11], so "leads" is the verdict, not the list position.
    for (const id of ['velina', 'norma']) {
        assert(result.unitVerdicts.get(id) === 'High' && high.some(r => r.units.some(u => u.id === id)),
            `${id} should be a High pull on a High entry (verdict ${result.unitVerdicts.get(id)})`);
    }

    // (b) Norma serves Claret and Pyrois too, so Roxy sits below her.
    const RANK = { High: 2, Medium: 1, Low: 0 };
    assert(RANK[result.unitVerdicts.get('roxy')] < RANK[result.unitVerdicts.get('norma')],
        `Roxy (${result.unitVerdicts.get('roxy')}) should be below Norma (${result.unitVerdicts.get('norma')})`);

    // (c) At most four Mediums; deepening the narrow anomaly core is not a priority.
    assert(recs.filter(r => r.priority === 'Medium').length <= 4, 'at most 4 Medium entries');
    const depth = recs.find(r => r.title === 'Anomaly Depth');
    assert(!depth || depth.priority === 'Low', `Anomaly Depth should be Low on a narrow anomaly roster, got ${depth?.priority}`);

    // (d) Tiles agree with entries: no unit's verdict exceeds the best entry listing it. A unit
    // is listed on every gap it fills, so one entry may sit below her verdict. [PULL-13]
    for (const u of new Set(recs.flatMap(r => r.units))) {
        const best = Math.max(...recs.filter(r => r.units.includes(u)).map(r => RANK[r.priority]));
        assert(RANK[result.unitVerdicts.get(u.id)] <= best,
            `${u.name} reads ${result.unitVerdicts.get(u.id)} but the best entry listing it is ${Object.keys(RANK).find(k => RANK[k] === best)}`);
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

// TEST 54: the codependent ceiling is generic. [CODEP-04] [CODEP-06] [PULL-01]
await runTest(54, 'Codependent ceiling: element clash, SAnby buff consumer, level 0, generic team card', () => {
    const filler = ['Nicole', 'Anby', 'Billy', 'Astra', 'Trigger'];
    const run = (units, names, opts = {}) => {
        const { unitStates, ownedUnits } = buildSyntheticRoster(units, names);
        return analyze(units, unitStates, ownedUnits, { maxRecommendations: 50, ...opts });
    };
    const recOf = (result, id) => result.recommendations.find(r => r.units.some(u => u.id === id));
    // SAnby is free to new players and never a pull [PULL-09]; a pullable T1 copy plays her.
    const pullableSAnby = allUnits.map(u => u.id === 'sanby' ? { ...u, acquisition: undefined, tier: 1 } : u);
    const withScaling = (id, codependent) => pullableSAnby.map(u => u.id !== id ? u
        : { ...u, mechanics: { ...u.mechanics, scaling: { ...u.mechanics.scaling, codependent } } });

    // (a) Alice and Jane Doe are both physical: a triple-anomaly team that stays Low. Jane's anomaly-crit
    //     can still make a reaction, so the card doesn't claim they share an element (display only).
    const clash = run(allUnits, ['Alice', 'Jane Doe', ...filler]);
    assert(clash.absoluteVerdicts.get('ramiel') === 'Low',
        `(a) Remielle with Alice + Jane Doe should be Low, got ${clash.absoluteVerdicts.get('ramiel')}`);
    const clashNotes = (recOf(clash, 'ramiel')?.teamDependencyNotes ?? []).map(n => n.text).join(' | ');
    assert(!/share an element/.test(clashNotes), `(a) Remielle's card must not claim nothing reacts: ${clashNotes}`);

    // (b) SAnby's aftershock buff needs an aftershock dealer; without one she drops a rank.
    const sanby = unitByName(allUnits, 'SAnby');
    // Miyabi is a carry worth building on, so the stunner gap keeps its weight [GAP-11]; she deals no aftershock.
    const noDealer = ['Nicole', 'Anby', 'Billy', 'Corin', 'Lucy', 'Soukaku', 'Seth', 'Ben', 'Koleda', 'Miyabi'];
    const dep = checkTeamDependencies(sanby, buildSyntheticRoster(allUnits, noDealer).ownedUnits, allUnits);
    assert(dep.hasUnmetDependency && !dep.cannotFormTeam && !dep.cannotActivateBuffs,
        '(b) no aftershock dealer must be a partial, unmet dependency');
    assert(dep.notes.some(n => n.providers.some(p => p.id === 'trigger')), '(b) the note must name Trigger');
    const withDealer = checkTeamDependencies(sanby, buildSyntheticRoster(allUnits, [...noDealer, 'Trigger']).ownedUnits, allUnits);
    assert(!withDealer.hasUnmetDependency, '(b) Trigger owned must meet the dependency');
    const RANK = ['High', 'Medium', 'Low'];
    const got = run(pullableSAnby, noDealer).absoluteVerdicts.get('sanby');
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
        // The bypass is for a titled T0 you can pull now. [GAP-08]
        return analyze(titledPool, unitStates, ownedUnits, { maxRecommendations: 20, opportunityIds: ['miyabi'] });
    })();
    const depth = findGap(titled, 'depth-anomaly');
    assert(depth && depth.units.some(u => u.id === 'miyabi'), '(c) fixture: Miyabi should hold the anomaly Depth card');
    assert(!depth.units.some(u => u.id === 'phoenix'), '(c) Phoenix must not ride Miyabi\'s titled-T0 bypass');
    // (d) A promoted carry stands in only for candidates whose assist is no better than its own;
    // defensive beats evasive. Clones of Yanagi with no sub-DPS condition play the candidates. [GAP-09]
    const yanagi = unitByName(allUnits, 'Yanagi');
    const carryClone = (id, name, element, assist) => ({ ...yanagi, id, name, tier: 0.5, limited: true, acquisition: undefined,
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

// TEST 57 (PULL-018): Lighter reaches Sunbringer only through a Calydon third (Pulchra), so no gap
// offers her. Stunners are chosen by archetype, never element: no element stunner gap exists. [PULL-07]
await runTest(57, 'Lighter is offered for Sunbringer by no gap; no stunner gap is element-based', () => {
    const result = runRoster(['Sunbringer', 'Piper', 'Pulchra', 'Lucy', 'Soukaku']);
    const offering = gapsListing(result, 'Lighter');
    assert(offering.length === 0, `Lighter should not be offered for Sunbringer: ${offering.map(g => g.id).join(', ')}`);
    for (const roster of [['Sunbringer'], ['Yixuan'], ['Nangong', 'Yixuan'], ['Miyabi'], ['Severian', 'Remielle']]) {
        const r = runRoster(roster);
        const el = r.allGaps.filter(g => /^stunner-element-/.test(g.id) || /limited \w+ stunner/i.test(g.reason));
        assert(el.length === 0, `[${roster}] element stunner gap: ${el.map(g => `${g.id} "${g.reason}"`).join('; ')}`);
    }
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

    // (d) Owner: Nangong is an anomaly stunner (`archetypes.intended`). Even beside Sunna or
    // Cecilia, an attack roster is never offered her, in any gap; an anomaly roster still is.
    for (const support of ['Sunna', 'Cecilia']) {
        const ids = gapsListing(runRoster(['Severian', support]), 'Nangong').map(g => g.id);
        assert(ids.length === 0, `(d) Nangong offered to Severian + ${support} in ${ids.join(', ')}`);
    }
    assert(listed(runRoster(['Aria', 'Remielle']), 'Nangong').length > 0,
        '(d) Nangong should still be offered as the stunner for an Aria/Remielle roster');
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
// owned T2-or-below unit, never a loss-pool (Caesar, Yanagi, Zhu Yuan) or starter (SAnby, Jane Doe,
// Hugo) unit, whatever its tier. T1.5 (Orphie beside Trigger + SAnby) only to complete a pairing;
// free holiday units only for a strong mechanical reason (Zhao for YSG without Sunna, Robin for Claret).
// Violations are collected across the whole sweep so one run lists them all.
await runTest(64, 'No T2-or-below, loss-pool or starter pulls; T1.5 and free units only in pairings', () => {
    const FREE = ['Zhao', 'Robin'];
    const PAIRING = /^(mech-synergy-|synergy-|ladder-|partner-)/;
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
            // (f) free units: no ordinary gap on these rosters, none of which needs one.
            if (FREE.includes(u.name)) {
                const loose = result.allGaps.filter(g => !PAIRING.test(g.id) && g.units.some(x => x.id === u.id));
                if (loose.length) problems.push(`(f) ${label}: ${u.name} in ${loose.map(g => g.id).join(', ')}`);
            }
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

    // (g) The allowed free cases: Zhao completes YSG without Sunna; Robin pairs with Claret.
    // Only for a Ye Shunguang you own: no partners are offered for a unit you do not. [PULL-10]
    const ysg = runRoster(['Ye Shunguang', 'Norma']);
    if (!ysg.absoluteVerdicts.has(idOf('Zhao'))) problems.push('(g) Ye Shunguang/Norma: Zhao should be recommended');
    const claret = runRoster(['Claret']);
    if (!claret.absoluteVerdicts.has(idOf('Robin'))) problems.push('(g) Claret: Robin should be recommended');

    assert(problems.length === 0, `${problems.length} violation(s):\n        ${problems.join('\n        ')}`);
});

// TEST 65 (PULL-026): one legality rule everywhere. Every stunner or support a stunner/support
// card offers must serve an owned carry (join it directly or through a legal third, flex 2+
// joinable, stunner intent honoured), and a card never says an owned stunner "can't join" a team
// type whose carry that stunner serves. Owner: Dialyn joins Yixuan; a missing third is no
// reason to blame her.
await runTest(65, 'Stunner and support cards apply one legality rule; no false "can\'t join"', () => {
    const problems = [];
    const SWEEP = [
        ['Yixuan', 'Dialyn'], ['Severian', 'Sunna'], ['Sunbringer', 'Pulchra'], ['Zhu Yuan', 'Seth'],
        ['Miyabi', 'Yanagi', 'Soukaku'], ['Norma', 'Caesar', 'Lucy'], ['Aria', 'Remielle'],
        ['Yixuan'], ['Claret'], ['Severian', 'Remielle', 'Vivian'],
    ];
    for (const names of SWEEP) {
        const label = names.join('/');
        const result = runRoster(names);
        const owned = allUnits.filter(u => [...starters, ...names].includes(u.name));
        const legality = makeTeamLegality(owned, allUnits);
        const carries = DPS_ARCHETYPES.flatMap(a => legality.carriesByArch[a]);
        // (a) every candidate on a stunner or support card serves some owned carry.
        if (carries.length > 0) {
            for (const gap of result.allGaps.filter(g => /^(stunner|support)/.test(g.id))) {
                for (const u of gap.units) {
                    if (!carries.some(c => legality.serves(u, c)))
                        problems.push(`(a) ${label}: ${u.name} in ${gap.id} serves no owned carry`);
                }
            }
        }
        // (b) no "can't join your X teams" naming a stunner who serves an owned X carry.
        for (const gap of result.allGaps) {
            const m = gap.reason?.match(/stunners? (.+) can't join your (.+) teams/);
            if (!m) continue;
            for (const s of owned.filter(u => m[1].includes(u.name))) {
                for (const arch of DPS_ARCHETYPES.filter(a => m[2].includes(a))) {
                    if (legality.carriesByArch[arch].some(c => legality.serves(s, c)))
                        problems.push(`(b) ${label}: says ${s.name} can't join ${arch}, but she serves it`);
                }
            }
        }
    }
    assert(problems.length === 0, `${problems.length} violation(s):\n        ${problems.join('\n        ')}`);
});

// TEST 69: the owner's walk of Severian / Remielle / Phoenix / Yuzuha.
await runTest(69, 'Severian/Remielle/Phoenix/Yuzuha: no Nangong, no off-banner title, no partners for the unowned, attack support', () => {
    const problems = [];
    const roster = ['Severian', 'Remielle', 'Phoenix', 'Yuzuha'];
    const r = runRoster(roster);
    const cardOf = name => r.recommendations.find(c => c.units.some(u => u.name === name));
    // (a) Phoenix declares her whole team (Velina + Remielle): no stunner is for her, so Nangong
    // has no carry to stun for. [CODEP-06]
    if (gapsListing(r, 'Nangong').length) problems.push(`(a) Nangong offered in ${gapsListing(r, 'Nangong').map(g => g.id).join(', ')}`);
    // (b) ...and her partner or sub-DPS can only be one she names: Velina.
    for (const g of r.allGaps.filter(g => /^(anomaly-partner|subdps-anomaly)$/.test(g.id))) {
        const extra = g.units.filter(u => u.name !== 'Velina').map(u => u.name);
        if (extra.length) problems.push(`(b) ${g.id} offers ${extra.join(', ')} for Phoenix`);
    }
    // (c) Ye Shunguang is off-banner: no titled pitch, no card of her own; she competes in her
    // coverage gaps. [GAP-08] [PULL-02]
    const ysg = cardOf('Ye Shunguang');
    if (ysg && ysg.units.length === 1 && ysg.title === 'Ye Shunguang') problems.push('(c) Ye Shunguang has a card of her own');
    if (r.allGaps.some(g => TITLED_PITCH.test(g.reason))) problems.push('(c) a gap pitches a title off-banner');
    // (d) no partner card for a unit you do not own. [PULL-10]
    if (r.recommendations.some(c => /^Partner for/.test(c.title))) problems.push('(d) a "Partner for" card');
    // (e) Yuzuha is not attack coverage (intended anomaly): Severian gets a support card leading
    // with Cecilia / Sunna. [PULL-07]
    const support = r.allGaps.find(g => g.id === 'support-attack');
    if (!support || !support.units.some(u => ['Cecilia', 'Sunna'].includes(u.name)))
        problems.push(`(e) no attack support card offering Cecilia or Sunna for Severian (${support?.units.map(u => u.name).join(', ') ?? 'none'})`);
    // (e2) Even a Yuzuha whose fit would cover attack is not attack coverage: an owned support
    // covers only its intended archetypes. Crit buffs lift her fit for Severian over the bar.
    const strongYuzuha = allUnits.map(u => u.name !== 'Yuzuha' ? u
        : { ...u, mechanics: { ...u.mechanics, buffs: { ...u.mechanics.buffs, cd: 3, cr: 3, 'stun-multiplier': 2 },
            scaling: { ...u.mechanics.scaling, 'anomaly:wind': 2 } } });
    const yz = strongYuzuha.find(u => u.name === 'Yuzuha');
    const sev = strongYuzuha.find(u => u.name === 'Severian');
    if (mechanicsFitScore(yz, sev) < 15) problems.push('(e2) fixture: the strong Yuzuha should fit Severian');
    else if (!findGap(runRoster(roster, strongYuzuha), 'support-attack'))
        problems.push('(e2) a strong-fitting Yuzuha closed the attack support gap');
    // (f) Phoenix alone: no stunner or support card at all.
    const alone = runRoster(['Phoenix']);
    const opened = alone.allGaps.filter(g => /^(stunner|support)/.test(g.id)).map(g => g.id);
    if (opened.length) problems.push(`(f) Phoenix alone opens ${opened.join(', ')}`);
    // (g) on a banner, the titled bypass still works: Ye Shunguang gets her Depth pitch.
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, [...starters, ...roster]);
    const onBanner = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20, opportunityIds: ['ysg'] });
    if (!onBanner.allGaps.some(g => g.id === 'depth-attack' && TITLED_PITCH.test(g.reason))) problems.push('(g) on a banner, Ye Shunguang should get the titled Depth pitch');
    assert(problems.length === 0, `${problems.length} violation(s):\n        ${problems.join('\n        ')}`);
});

// ---------------------------------------------------------------------------------------------
// SCENARIO TABLES (TESTs 70-71). One row per roster a player could have, with what they should and
// should not be told, in words. A failure names the row and the expectation. Add a row whenever a
// bug report shows a roster. Base "starters" is Nicole/Anby/Billy only; "broad" adds every A-rank
// and standard S-rank. No row reads banners.json: a row that needs banners lists them.
// ---------------------------------------------------------------------------------------------
const RANK = { High: 2, Medium: 1, Low: 0 };
const broadBase = allUnits.filter(u => u.rank === 'A' || (u.rank === 'S' && !u.limited)).map(u => u.name);
const run = ({ roster, base = 'starters', banners = [] }) => {
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits,
        [...starters, ...(base === 'broad' ? broadBase : []), ...roster]);
    return analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 30, opportunityIds: banners });
};
const textOf = c => [c.title, c.reason, ...(c.additionalReasons ?? []).map(a => a.reason),
    ...(c.teamDependencyNotes ?? []).map(n => n.text)].join(' | ');
const cardsWith = (r, name) => r.recommendations.filter(c => c.units.some(u => u.name === name));
const verdictOf = (r, name) => r.unitVerdicts.get(idOf(name));
// Expectations: each returns null when met, or what went wrong.
const offered = name => r => cardsWith(r, name).length ? null : `${name} is not recommended`;
const notOffered = name => r => cardsWith(r, name).length
    ? `${name} is recommended (${cardsWith(r, name).map(c => c.title).join(', ')})` : null;
const atLeast = (name, level) => r => RANK[verdictOf(r, name)] >= RANK[level]
    ? null : `${name} reads ${verdictOf(r, name) ?? 'nothing'}, expected at least ${level}`;
const firstCard = name => r => r.recommendations[0]?.units.some(u => u.name === name)
    ? null : `the first card is ${r.recommendations[0]?.title}, not one with ${name}`;
const saysWith = (name, re) => r => cardsWith(r, name).some(c => re.test(textOf(c)))
    ? null : `no card with ${name} says ${re}`;
const onCard = (titleRe, names) => r => {
    const card = r.recommendations.find(c => titleRe.test(c.title));
    if (!card) return `no card titled ${titleRe}`;
    const missing = names.filter(n => !card.units.some(u => u.name === n));
    return missing.length ? `${card.title} lacks ${missing.join(', ')} (has ${card.units.map(u => u.name).join(', ')})` : null;
};
const cardLeads = (titleRe, names) => r => {
    const card = r.recommendations.find(c => titleRe.test(c.title));
    if (!card) return `no card titled ${titleRe}`;
    return names.includes(card.units[0].name) ? null : `${card.title} leads with ${card.units[0].name}, not ${names.join(' or ')}`;
};
const cardAtLeast = (titleRe, n) => r => {
    const card = r.recommendations.find(c => titleRe.test(c.title));
    return card && card.units.length >= n ? null : `${card?.title ?? titleRe} lists ${card?.units.length ?? 0} units, expected ${n}+`;
};
const cardLevel = (titleRe, level) => r => {
    const card = r.recommendations.find(c => titleRe.test(c.title));
    return card && RANK[card.priority] >= RANK[level] ? null : `${card?.title ?? titleRe} is ${card?.priority ?? 'missing'}, expected at least ${level}`;
};
const noCard = titleRe => r => r.recommendations.some(c => titleRe.test(c.title))
    ? `a card titled ${titleRe} exists` : null;
const neverSays = re => r => {
    const hit = r.recommendations.find(c => re.test(textOf(c)));
    return hit ? `${hit.title} says ${re}: ${textOf(hit)}` : null;
};
// A fixed banner list for rows about ordering, written here so no row depends on banners.json.
const BANNERS = ['sunbringer', 'kafka', 'alice', 'cecilia', 'hugie'];
const before = (aRe, bRe) => r => {
    const i = r.recommendations.findIndex(c => aRe.test(c.title)), j = r.recommendations.findIndex(c => bRe.test(c.title));
    if (i < 0) return `no card titled ${aRe}`;
    return j < 0 || i < j ? null : `${r.recommendations[j].title} (#${j + 1}) is above ${r.recommendations[i].title} (#${i + 1})`;
};
const NEVER_PULLS = ['Caesar', 'Yanagi', 'Zhu Yuan', 'SAnby', 'Jane Doe', 'Hugo', 'Harumasa', 'Ellen', 'Qingyi', 'Pan Yinhu'];
const onStunnerCard = name => r => r.recommendations.some(c => /Stunner/.test(c.title) && c.units.some(u => u.name === name))
    ? null : `${name} is not on a stunner card`;
const noGap = idRe => r => { const g = r.allGaps.find(g => idRe.test(g.id)); return g ? `gap ${g.id} opened: ${g.reason}` : null; };
const cardOnly = (titleRe, arch) => r => {
    const card = r.recommendations.find(c => titleRe.test(c.title));
    const off = card?.units.filter(u => getPrimaryDPSArchetype(u) !== arch) ?? [];
    return off.length ? `${card.title} holds ${off.map(u => u.name).join(', ')}` : null;
};
// Checked on every row: things no player should ever be told.
const ALWAYS = [
    // Synergy is a reason line on a gap card, never a card of its own. [PULL-13]
    r => { const bad = r.recommendations.filter(c => /^mech-synergy-/.test(c._card?.gap.id ?? ''));
        return bad.length ? `synergy-only card: ${bad.map(c => c.title).join(', ')}` : null; },
    // Support gaps are per archetype: a generic "Premium Support" card is never a gap. [PULL-14]
    r => r.recommendations.some(c => c.title === 'Premium Support') ? 'a generic Premium Support card' : null,
    // The Trigger/SAnby/Orphie card may offer SAnby, a starter. [CODEP-08]
    r => { const bad = r.recommendations.filter(c => c._card?.gap.id !== 'trigger-sanby-orphie').flatMap(c => c.units).filter(u => !(u.rank === 'S' && u.limited) || u.tier >= 2
            || (u.acquisition ?? []).some(a => a === 'loss-pool' || a === 'starter'));
        return bad.length ? `never-pulls recommended: ${[...new Set(bad.map(u => u.name))].join(', ')}` : null; },
    r => { const bad = r.recommendations.filter(c => c.units.some(u => u.tier >= 1.5) && !/^(mech-synergy-|synergy-|ladder-|trigger-sanby-orphie$)/.test(c._card?.gap.id ?? ''));
        return bad.length ? `T1.5 outside a pairing: ${bad.map(c => c.title).join(', ')}` : null; },
    r => r.recommendations.some(c => /^Partner for/.test(c.title)) ? 'a "Partner for" card (partners for a unit you do not own)' : null,
    // Suggested never contradicts the ladder: each unit's rung is at or after the previous one's. [PULL-11]
    r => { for (const c of r.recommendations) {
            if (!c.ladder) continue;
            const rungs = c.ladder.split(/\s*(?:>>|>)\s*/).map(x => x.replace(/[[\]]/g, '').split(',').map(n => n.trim()));
            const idx = c.units.map(u => rungs.findIndex(rg => rg.includes(u.name)));
            if (idx.some((v, i) => v < 0 || (i > 0 && v < idx[i - 1]))) return `${c.title}: Suggested ${c.units.map(u => u.name).join(', ')} contradicts ${c.ladder}`;
        } return null; },
    // Units a synergy line names as equals (one group) appear in the card's ladder order. [PULL-11]
    r => { for (const c of r.recommendations) {
            if (!c.ladder) continue;
            const order = c.ladder.split(/\s*(?:>>|>)\s*/).map(x => x.replace(/[[\]]/g, '').split(',').map(n => n.trim()));
            const rungOf = (n) => order.findIndex(rg => rg.includes(n));
            for (const x of c.additionalReasons ?? []) {
                const m = /^(.+?) (?:has|have) (?:the strongest )?mechanical synergy/.exec(x.reason);
                if (!m) continue;
                for (const group of [m[1], ...(/, then (.+)$/.exec(x.reason)?.[1].split(', then ') ?? [])]) {
                    const idx = group.split(/, | and /).filter(n => rungOf(n) >= 0).map(rungOf);
                    if (idx.some((v, i) => i > 0 && v < idx[i - 1])) return `${c.title}: "${x.reason}" lists ${group} against ${c.ladder}`;
                }
            }
        } return null; },
    // Ladders use only `>`; `>>` reads as a strength claim users misread. [PULL-11]
    r => r.recommendations.find(c => c.ladder?.includes('>>')) ? `ladder uses >>: ${r.recommendations.find(c => c.ladder?.includes('>>')).ladder}` : null,
    // Element lines on a card are merged into one sentence. [PULL-13]
    r => { for (const c of r.recommendations) {
            const el = (c.additionalReasons ?? []).filter(x => /^You have no DPS options for \w+ content$|^You have only .+ (Ice|Fire|Electric|Ether|Physical|Wind) DPS$/.test(x.reason));
            if (el.length > 1) return `${c.title} has ${el.length} separate element lines: ${el.map(x => x.reason).join(' | ')}`;
        } return null; },
    // "X provides sufficient E coverage" only when E has no open gap of its own. [PULL-11]
    r => { for (const c of r.recommendations) for (const x of c.additionalReasons ?? []) {
            const m = /provides (?:sufficient|some) (\w+) coverage/.exec(x.reason);
            if (m && r.recommendations.some(o => o.title === `${m[1]} DPS`)) return `${c.title}: "${x.reason}" while a ${m[1]} DPS card is open`;
        } return null; },
    // One synergy line per owned partner set, never one per candidate. [PULL-13]
    r => { for (const c of r.recommendations) {
            const targets = (c.additionalReasons ?? []).map(x => /mechanical synergy with your (.+)$/.exec(x.reason)?.[1]).filter(Boolean);
            const dup = targets.find((t, i) => targets.indexOf(t) !== i);
            if (dup) return `${c.title} has two synergy lines for your ${dup}`;
        } return null; },
    // A card speaks for its own category: no bullet repeats another shown card's headline. Element
    // lines on an archetype card you play are the exception; rows pin those. [PULL-13]
    r => { for (const c of r.recommendations) {
            if (c.title === 'Top-Tier Banner Agent') continue;
            const other = r.recommendations.find(o => o !== c && !/^(Fire|Ice|Electric|Ether|Physical|Wind) DPS$/.test(o.title)
                && (c.additionalReasons ?? []).some(x => x.reason === o.reason));
            if (other) return `${c.title} repeats ${other.title}'s reason "${other.reason}"`;
        } return null; },
    // "Can't join" is said only when no legal team exists with what you own. [PULL-07]
    (r, owned) => { const legality = makeTeamLegality(owned, allUnits);
        for (const g of r.allGaps) for (const m of g.reason.matchAll(/stunners? ([A-Z][\w ,]+?) can't join your ([a-z, or]+) teams/g)) {
            const stunners = owned.filter(u => m[1].split(/, | and /).includes(u.name));
            const archs = m[2].split(/, | or /);
            const c = owned.find(c => archs.includes(getPrimaryDPSArchetype(c)) && stunners.some(st => legality.canShareTeam(st, c)));
            if (c) return `"${m[0]}", but ${c.name} has a legal team with ${stunners.map(u => u.name).join('/')}`;
        } return null; },
    // Stunners are chosen by archetype, not element. [PULL-07]
    r => { const g = r.allGaps.find(g => /^stunner-element-/.test(g.id) || /^(Fire|Ice|Electric|Ether|Physical|Wind) Stunner$/.test(g.title)
            || /limited (fire|ice|electric|ether|physical|wind) stunner/i.test(g.reason));
        return g ? `element stunner gap: ${g.title} "${g.reason}"` : null; },
    // Every gap card ladders its units; the banner card is opportunity, not a gap, and never does. [PULL-11]
    r => { const c = r.recommendations.find(c => c.units.length > 1 && !c.ladder && c.title !== 'Top-Tier Banner Agent'); return c ? `${c.title} has no ladder` : null; },
    r => { const c = r.recommendations.find(c => c.title === 'Top-Tier Banner Agent' && c.ladder); return c ? `the banner card has a ladder: ${c.ladder}` : null; },
    // Ladder syntax (ux/ladders.md): a same-tier rung is `[A, B]`, no claim; `(…)` would claim an order. [PULL-11]
    r => { const c = r.recommendations.find(c => c.ladder && /\(/.test(c.ladder)); return c ? `${c.title} ladder uses (…): ${c.ladder}` : null; },
    (r, owned) => { for (const c of r.recommendations) for (const m of textOf(c).matchAll(/with your ([A-Z][\w. ]+?)(?: and|,|$| \||\.)/g)) {
            const u = owned.find(o => o.name === m[1].trim());
            if (!u) return `"${m[0]}" on ${c.title} names a unit you do not own`;
            if (u.tier >= 2) return `"${m[0]}" on ${c.title} is built on a T${u.tier} unit`;
        } return null; }
];
const runScenarios = (rows) => {
    const problems = [];
    for (const row of rows) {
        const owned = allUnits.filter(u => [...starters, ...(row.base === 'broad' ? broadBase : []), ...row.roster].includes(u.name));
        const r = run(row);
        for (const check of [...row.expect, ...ALWAYS]) { const p = check(r, owned); if (p) problems.push(`${row.name}: ${p}`); }
    }
    assert(problems.length === 0, `${problems.length} expectation(s) failed:\n        ${problems.join('\n        ')}`);
};

await runTest(70, 'Scenario table: what a player with this roster should and should not be told', () => {
    runScenarios([
        { name: 'Severian/Remielle/Phoenix/Yuzuha: Velina comes first, High, for Phoenix', roster: ['Severian', 'Remielle', 'Phoenix', 'Yuzuha'],
          expect: [firstCard('Velina'), atLeast('Velina', 'High'), saysWith('Velina', /Phoenix/), notOffered('Nangong'),
              noCard(/^Partner for/), cardLeads(/Support$/, ['Cecilia', 'Sunna']), atLeast('Cecilia', 'Medium'),
              onCard(/Armorer DPS/, ['Claret']), onCard(/Electric DPS/, ['Claret']), cardAtLeast(/Attack Depth/, 3),
              cardLevel(/Premium Stunner/, 'Medium'), neverSays(/borderline/), neverSays(TITLED_PITCH)] },
        { name: 'Same roster on a broad base: still Velina first, still no Nangong', base: 'broad', roster: ['Severian', 'Remielle', 'Phoenix', 'Yuzuha'],
          expect: [firstCard('Velina'), atLeast('Velina', 'High'), saysWith('Velina', /Phoenix/), notOffered('Nangong'),
              cardLeads(/Support$/, ['Cecilia', 'Sunna'])] },
        { name: 'Phoenix + Velina: Remielle completes the team', roster: ['Phoenix', 'Velina'],
          expect: [firstCard('Remielle'), atLeast('Remielle', 'High'), saysWith('Remielle', /Phoenix/)] },
        { name: 'Phoenix alone: no stunner or support for her, no Nangong, Vivian or Burnice as her partner', roster: ['Phoenix'],
          expect: [noCard(/Stunner/), noCard(/Support/), notOffered('Nangong'), notOffered('Vivian'), notOffered('Burnice'), offered('Velina')] },
        { name: 'Remielle + Vivian: Phoenix never reads above Velina (and is not offered without her)', roster: ['Remielle', 'Vivian'],
          expect: [r => !verdictOf(r, 'Phoenix') || RANK[verdictOf(r, 'Velina')] >= RANK[verdictOf(r, 'Phoenix')] ? null : 'Phoenix reads above Velina'] },
        { name: 'Starters only: no loss-pool, starter, free-for-nothing, T2 or A-rank pulls', roster: [],
          expect: NEVER_PULLS.map(notOffered) },
        { name: 'Broad base only: the same pulls are still never offered', base: 'broad', roster: [],
          expect: NEVER_PULLS.map(notOffered) },
        { name: 'Starters only: Physical says "only A-rank", truthful about Billy without naming him', roster: [],
          expect: [r => /^You have only A-rank Physical DPS/.test(r.allGaps.find(g => g.id === 'element-physical')?.reason ?? '')
              ? null : `physical gap says: ${r.allGaps.find(g => g.id === 'element-physical')?.reason}`] },
        { name: 'Zhu Yuan: Ether is borderline (T2.5), and nothing is built on Zhu Yuan', roster: ['Zhu Yuan', 'Seth'],
          expect: [r => r.allGaps.some(g => /Ether DPS is borderline \(Zhu Yuan, T2\.5\)/.test(g.reason)) ? null : 'Ether is not called borderline (Zhu Yuan, T2.5)',
              neverSays(/with your Zhu Yuan/), notOffered('Nangong')] },
        { name: 'Ellen + Harumasa: no suggestion built on either T2.5 unit', roster: ['Ellen', 'Harumasa'],
          expect: [neverSays(/with your Ellen/), neverSays(/with your Harumasa/)] },
        { name: 'Severian alone: support offers Cecilia, Sunna and Astra, Cecilia or Sunna first; no Nangong, no Lucia', roster: ['Severian'],
          expect: [cardLeads(/Support/, ['Cecilia', 'Sunna']), onCard(/Support/, ['Cecilia', 'Sunna', 'Astra']),
              notOffered('Nangong'), notOffered('Lucia')] },
        { name: 'Severian alone: a stunner for him outranks a Fire DPS card that only repeats Sunbringer', roster: ['Severian'], banners: BANNERS,
          expect: [before(/Premium Stunner/, /Fire DPS/), before(/Anomaly DPS/, /Fire DPS/)] },
        { name: 'Severian/Remielle/Phoenix/Yuzuha: his missing stunner outranks more element coverage', roster: ['Severian', 'Remielle', 'Phoenix', 'Yuzuha'], banners: BANNERS,
          expect: [before(/Premium Stunner/, /Electric DPS/), before(/Premium Stunner/, /Physical DPS/)] },
        { name: 'Yixuan: a stunner outranks a second attack carry', roster: ['Yixuan'], banners: BANNERS, expect: [before(/Premium Stunner/, /Attack DPS/)] },
        { name: 'Severian + Sunna: still no Nangong', roster: ['Severian', 'Sunna'], expect: [notOffered('Nangong')] },
        { name: 'Severian alone: Ye Shunguang off-banner gets no card or title pitch of her own', roster: ['Severian'],
          expect: [noCard(/^Ye Shunguang$/), neverSays(TITLED_PITCH), noCard(/^Partner for/)] },
        { name: 'Severian with Ye Shunguang on a banner: the titled pitch is back', roster: ['Severian'], banners: ['ysg'],
          expect: [saysWith('Ye Shunguang', TITLED_PITCH)] },
        { name: 'Sunbringer: Lighter is not her Fire stunner', roster: ['Sunbringer'], expect: [notOffered('Lighter')] },
        { name: 'Miyabi: Nangong is offered as her anomaly stunner', roster: ['Miyabi'], expect: [onStunnerCard('Nangong')] },
        { name: 'Aria: Nangong is offered as her anomaly stunner', roster: ['Aria'], expect: [onStunnerCard('Nangong')] },
        { name: 'Kafka: Nangong is her stunner; Trigger, who cannot stun for anomaly, is not offered', roster: ['Kafka'],
          expect: [onStunnerCard('Nangong'), atLeast('Nangong', 'Medium'), notOffered('Trigger')] },
        { name: 'Alice: no Physical Stunner card built on Billy (T3.5)', roster: ['Alice'], expect: [noGap(/^stunner-element-physical$/)] },
        { name: 'Jane Doe: Zhao, a free unit, is not offered without a reason', roster: ['Jane Doe'], expect: [notOffered('Zhao')] },
        { name: 'Promeia: Zhao, a free unit, is not offered without a reason', roster: ['Promeia'], expect: [notOffered('Zhao')] },
        { name: 'Yixuan: Lucia leads the support card; no attack supports', roster: ['Yixuan'],
          expect: [cardLeads(/Support/, ['Lucia']), notOffered('Astra'), notOffered('Cecilia')] },
        { name: 'Norma + Severian: Yuzuha is offered as their support', roster: ['Norma', 'Severian', 'Caesar', 'Lucy'],
          expect: [offered('Yuzuha')] },
        // The owner's own roster. [PULL-11] [PULL-13]
        { name: 'Owner roster: no Ju Fufu/Lighter synergy card, Armorer Depth sits at its own Low, Attack Sub-DPS puts Cissia last',
          roster: ['Alice', 'Astra', 'Dialyn', 'Evelyn', 'Grace', 'Harumasa', 'Koleda', 'Komano', 'Lucia', 'Lucy', 'Lycaon', 'Miyabi',
              'Nangong', 'Nekomata', 'Pan Yinhu', 'Phoenix', 'Piper', 'Promeia', 'Pulchra', 'Pyrois', 'Remielle', 'Rina', 'Seth', 'Soldier 11',
              'Soukaku', 'Sunbringer', 'Sunna', 'Trigger', 'Velina', 'Vivian', 'Yanagi', 'Ye Shunguang', 'Yixuan', 'Yuzuha', 'Zhao', 'Anton', 'Ben', 'Corin'], banners: BANNERS,
          expect: [noCard(/Ju Fufu|Lighter/),
              r => { const c = r.recommendations.find(c => c.title === 'Armorer Depth'); return !c || c.priority === 'Low' ? null : `Armorer Depth is ${c.priority}`; },
              r => { const c = r.recommendations.find(c => c.title === 'Attack Sub-DPS'); return c?.ladder === 'Norma > Roxy > Cissia' ? null : `Attack Sub-DPS ladder: ${c?.ladder}`; }] },
        // The one hand-written team: two of Trigger, SAnby and Orphie offer the third, SAnby included,
        // at Medium at most, with a line saying the team isn't essential. [CODEP-08]
        { name: 'Trigger + SAnby: Orphie completes the team, with the not-essential line and no repeated synergy line', roster: ['Trigger', 'SAnby'],
          expect: [onCard(/^Completes your Trigger \+ SAnby team$/, ['Orphie']),
              saysWith('Orphie', /This team isn't essential, but SAnby and Orphie get the most out of each other with the full team/),
              neverSays(/Orphie has .*synergy with your SAnby/)] },
        { name: 'SAnby + Orphie: Trigger completes the team', roster: ['SAnby', 'Orphie'],
          expect: [onCard(/^Completes your SAnby \+ Orphie team$/, ['Trigger'])] },
        { name: 'Trigger + Orphie: SAnby, though a starter, is offered to complete it', roster: ['Trigger', 'Orphie'],
          expect: [onCard(/^Completes your Trigger \+ Orphie team$/, ['SAnby'])] },
        { name: 'Owner roster + SAnby: the Trigger/SAnby/Orphie card is never High, even before the budget', banners: BANNERS,
          roster: ['Alice', 'Astra', 'Dialyn', 'Evelyn', 'Grace', 'Harumasa', 'Koleda', 'Komano', 'Lucia', 'Lucy', 'Lycaon', 'Miyabi',
              'Nangong', 'Nekomata', 'Pan Yinhu', 'Phoenix', 'Piper', 'Promeia', 'Pulchra', 'Pyrois', 'Remielle', 'Rina', 'Seth', 'Soldier 11',
              'Soukaku', 'Sunbringer', 'Sunna', 'Trigger', 'Velina', 'Vivian', 'Yanagi', 'Ye Shunguang', 'Yixuan', 'Yuzuha', 'Zhao', 'Anton', 'Ben', 'Corin', 'SAnby'],
          expect: [r => { const c = r.recommendations.find(c => /^Completes your Trigger \+ SAnby team$/.test(c.title));
              if (!c) return 'no Trigger + SAnby completion card';
              return c.priority === 'High' || c.budgetedFrom === 'High' ? `card is ${c.budgetedFrom ?? c.priority} before the budget` : null; }] },
        // Stunner depth is per team type: one with at most one premium stunner. [GAP-12]
        { name: 'Owner roster: Stunner Depth names Dialyn for attack and rupture and offers Norma, Ju Fufu, Roxy and Lighter', banners: BANNERS,
          roster: ['Alice', 'Astra', 'Dialyn', 'Evelyn', 'Grace', 'Harumasa', 'Koleda', 'Komano', 'Lucia', 'Lucy', 'Lycaon', 'Miyabi',
              'Nangong', 'Nekomata', 'Pan Yinhu', 'Phoenix', 'Piper', 'Promeia', 'Pulchra', 'Pyrois', 'Remielle', 'Rina', 'Seth', 'Soldier 11',
              'Soukaku', 'Sunbringer', 'Sunna', 'Trigger', 'Velina', 'Vivian', 'Yanagi', 'Ye Shunguang', 'Yixuan', 'Yuzuha', 'Zhao', 'Anton', 'Ben', 'Corin'],
          expect: [onCard(/^Stunner Depth$/, ['Norma', 'Ju Fufu', 'Roxy', 'Lighter']),
              saysWith('Norma', /Dialyn is your only premium stunner for your attack and rupture teams/),
              neverSays(/Nangong is your only premium stunner|anomaly teams have no premium stunner/)] },
        { name: 'Severian + Trigger: a T1 stunner leaves attack with no premium stunner', roster: ['Severian', 'Trigger'],
          expect: [onCard(/^Stunner Depth$/, ['Roxy', 'Norma', 'Dialyn']), saysWith('Roxy', /Your attack teams have no premium stunner/)] },
        { name: 'Miyabi + Nangong: no Stunner Depth, since no candidate can stun anomaly teams', roster: ['Miyabi', 'Nangong'],
          expect: [noCard(/^Stunner Depth$/)] },
        { name: 'Yixuan + Dialyn + Norma: two premium stunners for rupture, no Stunner Depth', roster: ['Yixuan', 'Dialyn', 'Norma'],
          expect: [noCard(/^Stunner Depth$/)] },
        { name: 'Claret: Robin is offered as her free, best-fit support', roster: ['Claret'], expect: [offered('Robin')] },
        { name: 'Ye Shunguang + Norma, no Sunna: Zhao is offered', roster: ['Ye Shunguang', 'Norma'], expect: [offered('Zhao')] },
        { name: 'Zhu Yuan + Seth, few stunners: Ju Fufu ranks above Lighter on the stunner card', roster: ['Zhu Yuan', 'Seth'],
          expect: [r => { const c = r.recommendations.find(c => /Stunner/.test(c.title) && c.ladder);
              if (!c) return 'no stunner card with a ladder';
              return !/Lighter/.test(c.ladder) || /Ju Fufu.*>.*Lighter/.test(c.ladder) ? null : `stunner ladder: ${c.ladder}`; }] },
        { name: 'Starters only: no reason mentions Billy, Anby or Nicole, or "A-rank options"', roster: [],
          expect: [neverSays(/\b(?<!Starlight )Billy\b|\bAnby\b|\bNicole\b/), neverSays(/A-rank options/)] },
        { name: 'Starters only: Ether says Pyrois closes it through the story', roster: [],
          expect: [r => r.allGaps.some(g => /^Until you acquire Pyrois through the story, you have no/.test(g.reason))
              ? null : 'no gap mentions Pyrois through the story'] },
        { name: 'Pyrois owned: no gap mentions acquiring Pyrois', roster: ['Pyrois'], expect: [neverSays(/through the story/)] },
        { name: 'PULL-018 roster: the stunner reason names Pulchra as an A-rank, never a "standard S-rank"',
          roster: ['Sunbringer', 'Pulchra', 'Lucy', 'Piper', 'Soukaku'],
          expect: [saysWith('Norma', /Your best stunner is Pulchra \(A-rank, T2\.5\)/), neverSays(/standard S-rank/)] },
        { name: 'PULL-018 roster: attack is "only A-rank" until Pyrois; Pyrois is named on no other card',
          roster: ['Sunbringer', 'Pulchra', 'Lucy', 'Piper', 'Soukaku'],
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Attack DPS');
                  return c && /^Until you acquire Pyrois through the story, you have only A-rank attack DPS/.test(c.reason) ? null : `Attack DPS says: ${c?.reason}`; },
              r => { const c = r.recommendations.find(c => !/^(Attack|Ether) DPS$/.test(c.title) && /Pyrois/.test(textOf(c)));
                  return c ? `${c.title} mentions Pyrois` : null; }] },
        // Support gaps are per archetype; there is no generic Premium Support card. [PULL-14]
        { name: 'PULL-018 roster with Cecilia on a banner: Armorer Support lists Robin, not Cecilia',
          roster: ['Sunbringer', 'Pulchra', 'Lucy', 'Piper', 'Soukaku'], banners: BANNERS,
          expect: [onCard(/^Armorer Support$/, ['Robin']), noCard(/^Premium Support$/),
              r => (r.recommendations.find(c => c.title === 'Armorer Support')?.units ?? []).some(u => u.name === 'Cecilia') ? 'Cecilia offered as an armorer support' : null] },
        // The owner's walk-throughs, every note, with and without today's banners. [PULL-017] [PULL-018]
        ...[[], BANNERS].flatMap(banners => {
            const tag = banners.length ? ' (banners)' : '';
            const p17 = ['Severian', 'Remielle', 'Phoenix', 'Yuzuha'];
            const p18 = ['Sunbringer', 'Pulchra', 'Lucy', 'Piper', 'Soukaku'];
            const etherSaysPyrois = r => { const c = r.recommendations.find(c => c.title === 'Ether DPS');
                return !c || /^Until you acquire Pyrois through the story/.test(c.reason) ? null : `Ether DPS says: ${c.reason}`; };
            const pyroisOnlyInCategory = r => { const c = r.recommendations.find(c => !/^(Attack|Ether) DPS$/.test(c.title) && /Pyrois/.test(textOf(c)));
                return c ? `${c.title} mentions Pyrois` : null; };
            const noStarterTalk = [neverSays(/\b(?<!Starlight )Billy\b|\bAnby\b|\bNicole\b/), neverSays(/A-rank options/),
                neverSays(/standard S-rank/), neverSays(/far below the meta/), neverSays(/borderline/)];
            return [
                { name: `PULL-017 walk${tag}: Velina first and High for Phoenix; no Nangong, no titled or partner pitch`, roster: p17, banners,
                  expect: [firstCard('Velina'), atLeast('Velina', 'High'), saysWith('Velina', /Phoenix/), notOffered('Nangong'),
                      noCard(/^Partner for/), noCard(/^Ye Shunguang$/),
                      r => { const c = r.recommendations.find(c => TITLED_PITCH.test(textOf(c)) && c.units.some(u => u.name === 'Ye Shunguang'));
                          return c ? `${c.title} pitches Ye Shunguang as titled off-banner` : null; }] },
                { name: `PULL-017 walk${tag}: Severian's support card offers Cecilia, Sunna and Astra, Cecilia or Sunna first`, roster: p17, banners,
                  expect: [cardLeads(/Support$/, ['Cecilia', 'Sunna']), onCard(/Support$/, ['Cecilia', 'Sunna', 'Astra'])] },
                { name: `PULL-017 walk${tag}: gaps are categorical (Claret twice, Attack Depth full) and the stunner holds Medium`, roster: p17, banners,
                  expect: [onCard(/Armorer DPS/, ['Claret']), onCard(/Electric DPS/, ['Claret']), cardAtLeast(/Attack Depth/, 3),
                      cardLevel(/Premium Stunner/, 'Medium'), before(/Premium Stunner/, /Electric DPS/)] },
                { name: `PULL-017 walk${tag}: no starter talk; Ether names Pyrois, and only Attack and Ether do`, roster: p17, banners,
                  expect: [...noStarterTalk, etherSaysPyrois, pyroisOnlyInCategory] },
                { name: `PULL-018 walk${tag}: stunner names Pulchra (A-rank, T2.5); attack is "only A-rank" until Pyrois`, roster: p18, banners,
                  expect: [saysWith('Norma', /Your best stunner is Pulchra \(A-rank, T2\.5\)/), neverSays(/standard S-rank/),
                      r => { const c = r.recommendations.find(c => c.title === 'Attack DPS');
                          return c && /^Until you acquire Pyrois through the story, you have only A-rank attack DPS/.test(c.reason) ? null : `Attack DPS says: ${c?.reason}`; },
                      pyroisOnlyInCategory, etherSaysPyrois] },
                { name: `PULL-018 walk${tag}: Lighter is not offered for Sunbringer; no starter talk`, roster: p18, banners,
                  expect: [notOffered('Lighter'), neverSays(/\b(?<!Starlight )Billy\b|\bAnby\b|\bNicole\b/), neverSays(/A-rank options/)] },
                ...(banners.length ? [{ name: 'PULL-018 walk (banners): Armorer Support lists Robin, not Cecilia', roster: p18, banners,
                  expect: [onCard(/^Armorer Support$/, ['Robin']), noCard(/^Premium Support$/),
              r => (r.recommendations.find(c => c.title === 'Armorer Support')?.units ?? []).some(u => u.name === 'Cecilia') ? 'Cecilia offered as an armorer support' : null] }] : [])
            ];
        }),
        { name: 'PULL-017: a lone Severian is offered Cecilia, Sunna and Astra as supports', roster: ['Severian'], banners: BANNERS,
          expect: [onCard(/Support$/, ['Cecilia', 'Sunna', 'Astra'])] },
        // PULL-019 walk: every banner T0 sits on one banner card, even one a coverage card also lists. [PULL-06]
        { name: 'PULL-019 walk (banners): the banner card lists Sunbringer and Cecilia, in banner order, and leads High',
          roster: ['Norma', 'Caesar', 'Lucy'], banners: BANNERS,
          expect: [onCard(/^Top-Tier Banner Agent$/, ['Sunbringer', 'Cecilia']), before(/^Top-Tier Banner Agent$/, /Anomaly DPS/),
              cardLevel(/^Top-Tier Banner Agent$/, 'High'), onCard(/Armorer DPS/, ['Sunbringer', 'Claret']),
              r => r.recommendations.filter(c => c.title === 'Top-Tier Banner Agent').length === 1 ? null : 'more than one banner card',
              r => { const c = r.recommendations.find(c => c.title === 'Top-Tier Banner Agent');
                  const n = c?.units.map(u => u.name) ?? []; return n.indexOf('Sunbringer') < n.indexOf('Cecilia') ? null : `banner order: ${n}`; },
              notOffered('Caesar'), neverSays(/with your Caesar/)] },
        { name: 'Starters only (banners): every unowned banner T0 is on the banner card', roster: [], banners: BANNERS,
          expect: [onCard(/^Top-Tier Banner Agent$/, ['Sunbringer', 'Cecilia'])] },
        { name: 'Severian + Nangong: Nangong "can\'t join" attack teams', roster: ['Severian', 'Nangong'],
          expect: [saysWith('Norma', /Nangong can't join your attack teams/)] },
        ...['Sunna', 'Cecilia'].map(enabler => ({ name: `Severian + Nangong + ${enabler}: Nangong "isn't enough coverage" for attack, never "can't join"`,
          roster: ['Severian', 'Nangong', enabler],
          expect: [saysWith('Norma', /Nangong isn't enough coverage for your attack teams/), neverSays(/Nangong can't join/)] })),
        { name: 'Severian/Remielle/Phoenix/Yuzuha: an archetype card you own nothing in says nothing about elements', roster: ['Severian', 'Remielle', 'Phoenix', 'Yuzuha'],
          expect: [r => { const bad = r.recommendations.filter(c => /^(Anomaly|Rupture|Attack|Armorer) (DPS|Depth)$/.test(c.title) && /DPS at all/.test(c.reason))
                  .flatMap(c => (c.additionalReasons ?? []).filter(x => /DPS options for|Physical DPS|Ice|Electric|Ether|Wind|Fire/.test(x.reason) && !/provides (sufficient|some) \w+ coverage/.test(x.reason)).map(x => `${c.title}: ${x.reason}`));
              return bad.length ? `element lines on archetype cards: ${bad.join(' | ')}` : null; }] },
        { name: 'Starters + Severian: Anomaly DPS says "no anomaly DPS" and nothing about elements', roster: ['Severian'],
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Anomaly DPS');
              const extra = (c?.additionalReasons ?? []).filter(x => !/mechanical synergy/.test(x.reason));
              return extra.length ? `Anomaly DPS also says: ${extra.map(x => x.reason).join(' | ')}` : null; }] },
        { name: 'PULL-018 roster: gaps fold only within their category (Wind has its own card, Electric says nothing about armorer)',
          roster: ['Sunbringer', 'Pulchra', 'Lucy', 'Piper', 'Soukaku'], depth: 15,
          expect: [onCard(/^Wind DPS$/, ['Severian']), onCard(/^Armorer Depth$/, ['Claret']),
              r => { const bad = r.recommendations.filter(c => /^(Attack|Electric) DPS$/.test(c.title))
                  .flatMap(c => (c.additionalReasons ?? []).filter(x => /Wind|armorer/.test(x.reason)).map(x => `${c.title}: ${x.reason}`));
                  return bad.length ? bad.join(' | ') : null; }] },
        { name: 'Miyabi (ice anomaly) alone: Anomaly Depth says which elements are missing, so Kafka over another ice unit', roster: ['Miyabi'], depth: 15,
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Anomaly Depth');
              return c && (c.additionalReasons ?? []).some(x => /Electric/.test(x.reason)) ? null : `Anomaly Depth says: ${c ? [c.reason, ...(c.additionalReasons ?? []).map(x => x.reason)].join(' | ') : 'no card'}`; }] },
        // The ladder is recommendation strength: how many open gaps a unit fills, then how large. [PULL-11]
        { name: 'Yidhari owned: Ether ladder is Aria > Yixuan (Aria also fills anomaly)', roster: ['Yidhari'],
          expect: [r => /^Aria > Yixuan$/.test(r.recommendations.find(c => c.title === 'Ether DPS')?.ladder ?? '') ? null : `Ether ladder: ${r.recommendations.find(c => c.title === 'Ether DPS')?.ladder}`] },
        { name: 'Miyabi owned: Ether ladder is Yixuan > Aria (Yixuan also fills rupture)', roster: ['Miyabi'],
          expect: [r => /^Yixuan > Aria$/.test(r.recommendations.find(c => c.title === 'Ether DPS')?.ladder ?? '') ? null : `Ether ladder: ${r.recommendations.find(c => c.title === 'Ether DPS')?.ladder}`] },
        { name: 'Severian owned (needs anomaly and rupture): Aria and Yixuan tie; a title decides nothing across archetypes', roster: ['Severian'],
          expect: [r => /^\[(Aria, Yixuan|Yixuan, Aria)\]$/.test(r.recommendations.find(c => c.title === 'Ether DPS')?.ladder ?? '') ? null : `Ether ladder: ${r.recommendations.find(c => c.title === 'Ether DPS')?.ladder}`] },
        { name: 'Severian owned (banners): the banner card lists Sunbringer, Cecilia in banner order, with no ladder', roster: ['Severian'], banners: BANNERS,
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Top-Tier Banner Agent');
              const n = c?.units.map(u => u.name).join(', ');
              return c && n === 'Sunbringer, Cecilia' && !c.ladder ? null : `banner card: ${n} | ladder: ${c?.ladder}`; }] },
        // Team completion is dynamic: any owned codependent carry, case-based or plain. [CODEP-07]
        { name: 'Dialyn + Ye Shunguang: Cecilia, Sunna or Zhao completes her team, first and High; no mate named', roster: ['Dialyn', 'Ye Shunguang'],
          expect: [firstCard('Sunna'), atLeast('Sunna', 'High'), onCard(/^Completes your Ye Shunguang team$/, ['Cecilia', 'Sunna', 'Zhao']),
              saysWith('Sunna', /One more pull completes your Ye Shunguang team —/), neverSays(/Ye Shunguang and \w+ team/)] },
        { name: 'Deep roster with Phoenix, Remielle and Ye Shunguang: one completion card per team, each its own ladder',
          roster: ['Aria', 'Astra', 'Caesar', 'Cissia', 'Lucia', 'Miyabi', 'Nangong', 'Phoenix', 'Qingyi', 'Remielle', 'Robin', 'Roxy', 'Sigrid', 'Ye Shunguang',
              'Koleda', 'Lycaon', 'Nekomata', 'Pyrois', 'Rina', 'Soldier 11', 'Anton', 'Ben', 'Corin', 'Komano', 'Lucy', 'Pan Yinhu', 'Piper', 'Pulchra', 'Seth', 'Soukaku'],
          expect: [onCard(/^Completes your Phoenix \+ Remielle team$/, ['Velina']), onCard(/^Completes your Ye Shunguang team$/, ['Sunna', 'Zhao']),
              noCard(/^Completes your .*Phoenix.*Ye Shunguang|^Completes your .*Ye Shunguang.*Phoenix/),
              saysWith('Velina', /Velina completes your Phoenix \+ Remielle team — Phoenix is far below full strength until then/),
              neverSays(/Remielle (and|are) .*far below|Remielle is far below/),
              neverSays(/(Sunna|Zhao) has mechanical synergy with your Ye Shunguang/),
              saysWith('Sunna', /Sunna has mechanical synergy with your Aria/), neverSays(/Velina has .*synergy with your .*Miyabi/)] },
        // Wind reacts by vortex, never disorder; frost vortexes poorly. [PULL-16]
        { name: 'Miyabi alone: neither Velina (wind) nor Remielle (lumen) is pitched as synergy with her', roster: ['Miyabi'],
          expect: [neverSays(/Velina has .*synergy with your .*Miyabi/), neverSays(/Remielle has .*synergy with your .*Miyabi/)] },
        { name: 'Neither wind (Velina) nor lumen (Remielle) earns disorder credit with Miyabi: both fits stay under the synergy bar', roster: ['Miyabi'],
          expect: [() => { const by = n => allUnits.find(u => u.name === n); const miyabi = by('Miyabi');
              const bad = ['Velina', 'Remielle'].filter(n => mechanicsFitScore(by(n), miyabi) >= 15);
              return bad.length ? `${bad.join(', ')} fit Miyabi at the synergy bar or above` : null; }] },
        { name: 'Miyabi + Yanagi: Velina is never pitched as synergy with Miyabi', roster: ['Miyabi', 'Yanagi'],
          expect: [neverSays(/Velina has .*synergy with your .*Miyabi/)] },
        { name: 'Ye Shunguang + Sunna: her team is complete, no completion card', roster: ['Ye Shunguang', 'Sunna'],
          expect: [noCard(/^Completes your/)] },
        { name: 'SAnby: only units that can play attack complete her team (no Lucia, Robin, or T1.5 Orphie)', roster: ['SAnby'],
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Completes your SAnby team');
              if (!c) return 'no SAnby completion card';
              const bad = c.units.filter(u => ['Lucia', 'Robin', 'Orphie'].includes(u.name)).map(u => u.name);
              const named = ['Lucia', 'Robin', 'Orphie'].filter(n => c.reason.includes(n));
              return bad.length || named.length ? `SAnby card offers ${[...bad, ...named].join(', ')}` : null; }] },
        { name: 'Severian: one support synergy line, Cecilia named strongest, in ladder order', roster: ['Severian'],
          expect: [saysWith('Cecilia', /Cecilia has the strongest mechanical synergy with your Severian, then Sunna and Astra(?: \||$)/),
              r => r.recommendations.find(c => /Support$/.test(c.title))?.ladder === 'Cecilia > Sunna > Astra > Yuzuha' ? null
                  : `support ladder: ${r.recommendations.find(c => /Support$/.test(c.title))?.ladder}`] },
        { name: 'PULL-018 roster: the synergy line says Roxy fits Sunbringer better than Norma', roster: ['Sunbringer', 'Piper', 'Pulchra', 'Lucy', 'Soukaku'],
          expect: [saysWith('Roxy', /Roxy has the strongest mechanical synergy with your Sunbringer, then Norma(?: \||$)/),
              neverSays(/Norma and Roxy have mechanical synergy/)] },
        // PULL-018 walk 2: the ladder weighs fit to your carries, then resolved tier (tiershift). [PULL-11]
        { name: 'PULL-018 roster: Roxy > Norma for Sunbringer; Sigrid and Severian (tiershift T0) share a rung',
          roster: ['Sunbringer', 'Piper', 'Pulchra', 'Lucy', 'Soukaku'],
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Premium Stunner');
                  return c?.ladder === 'Roxy > Norma' ? null : `Premium Stunner ladder: ${c?.ladder}`; },
              r => { const c = r.recommendations.find(c => c.title === 'Attack DPS');
                  return /^\[(Sigrid, Severian|Severian, Sigrid)\]/.test(c?.ladder ?? '') ? null : `Attack DPS ladder: ${c?.ladder}`; }] },
        // PULL-017 walk 3: a 20-point Sub-DPS slot or weak fit never buries the anchor stunner. [PULL-11]
        { name: 'Severian: Dialyn (T0) is never laddered below Ju Fufu or Trigger; fit lifts at most the clear best by half a tier', roster: ['Severian'],
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Premium Stunner');
              const rungs = (c?.ladder ?? '').split(/\s*>>?\s*/).map(x => x.replace(/[[\]]/g, '').split(', '));
              const at = (n) => rungs.findIndex(rg => rg.includes(n));
              const bad = ['Ju Fufu', 'Trigger'].filter(n => at(n) >= 0 && at('Dialyn') > at(n));
              return at('Dialyn') < 0 ? `no Dialyn on ${c?.ladder}` : bad.length ? `Dialyn below ${bad.join(', ')}: ${c.ladder}` : null; }] },
        { name: 'Sigrid: Dialyn (T0) is never laddered below Ju Fufu or Trigger; fit lifts at most the clear best by half a tier', roster: ['Sigrid'],
          expect: [r => { const c = r.recommendations.find(c => c.title === 'Premium Stunner');
              const rungs = (c?.ladder ?? '').split(/\s*>>?\s*/).map(x => x.replace(/[[\]]/g, '').split(', '));
              const at = (n) => rungs.findIndex(rg => rg.includes(n));
              const bad = ['Ju Fufu', 'Trigger'].filter(n => at(n) >= 0 && at('Dialyn') > at(n));
              return at('Dialyn') < 0 ? `no Dialyn on ${c?.ladder}` : bad.length ? `Dialyn below ${bad.join(', ')}: ${c.ladder}` : null; }] },
        // A stunless carry is recommended only the stunners its synergy names (owner ruling). [PULL-15]
        ...[['Ye Shunguang'], ['Ye Shunguang', 'Sunna']].map(roster => ({ name: `${roster.join(' + ')}: the only stunner offered is Dialyn, her named synergy`, roster,
            expect: [r => { const c = r.recommendations.find(c => /Stunner/.test(c.title));
                const names = c?.units.map(u => u.name) ?? [];
                return names.length === 1 && names[0] === 'Dialyn' ? null : `stunner card lists ${names.join(', ') || 'nothing'}`; }] })),
        { name: 'Ye Shunguang + Severian: Severian still gets his stunners', roster: ['Ye Shunguang', 'Severian'],
          expect: [onCard(/^Premium Stunner$/, ['Dialyn', 'Norma', 'Roxy'])] },
        { name: 'Severian: Roxy > [Norma, Dialyn] > Ju Fufu > Trigger', roster: ['Severian'],
          expect: [r => { const l = r.recommendations.find(c => c.title === 'Premium Stunner')?.ladder;
              return /^Roxy > \[(Norma, Dialyn|Dialyn, Norma)\] > Ju Fufu > Trigger$/.test(l ?? '') ? null : `ladder: ${l}`; }] },
        // PULL-019 walk 3: gap size only counts when clear-cut; owned synergy lifts a DPS. [PULL-11]
        { name: 'PULL-019 roster: Sigrid (T0, synergy with Norma) tops Ice DPS alone', roster: ['Norma', 'Caesar', 'Lucy'],
          expect: [r => { const l = r.recommendations.find(c => c.title === 'Ice DPS')?.ladder ?? '';
              return /^Sigrid >/.test(l) ? null : `Ice DPS ladder: ${l}`; },
              r => { const l = r.recommendations.find(c => c.title === 'Fire DPS')?.ladder ?? '';
              return /^Sunbringer > Evelyn > Banyue$/.test(l) ? null : `Fire DPS ladder (Evelyn has Norma synergy, Banyue none): ${l}`; }] },
        // Gap count over tier is right, but said aloud. [PULL-11]
        { name: 'Yidhari: Sigrid sits last on Attack DPS, and the card says Yidhari covers Ice', roster: ['Yidhari'],
          expect: [r => /> Sigrid$/.test(r.recommendations.find(c => c.title === 'Attack DPS')?.ladder ?? '') ? null
                  : `Attack DPS ladder: ${r.recommendations.find(c => c.title === 'Attack DPS')?.ladder}`,
              saysWith('Sigrid', /Yidhari provides sufficient Ice coverage, so other attack agents are recommended before Sigrid/)] },
        { name: 'Sigrid owned: one coverage line names both held-back anomaly units', roster: ['Sigrid'],
          expect: [saysWith('Promeia', /Sigrid provides some Ice coverage, so other anomaly agents are recommended before Promeia and Miyabi/)] },
        // PULL-020 walk: a codependent with none of her partners owned is not a pull, unless on a banner. [PULL-10]
        { name: 'Aria: no Ye Shunguang (owns neither Sunna nor Zhao)', roster: ['Aria'], expect: [r => verdictOf(r, 'Ye Shunguang') ? `Ye Shunguang rated ${verdictOf(r, 'Ye Shunguang')} with no partner owned` : null] },
        { name: 'Starters only: no Ye Shunguang', roster: [], expect: [r => verdictOf(r, 'Ye Shunguang') ? `Ye Shunguang rated ${verdictOf(r, 'Ye Shunguang')} with no partner owned` : null] },
        { name: 'Dialyn: no Ye Shunguang', roster: ['Dialyn'], expect: [r => verdictOf(r, 'Ye Shunguang') ? `Ye Shunguang rated ${verdictOf(r, 'Ye Shunguang')} with no partner owned` : null] },
        { name: 'Norma/Caesar/Lucy: no Ye Shunguang', roster: ['Norma', 'Caesar', 'Lucy'], expect: [r => verdictOf(r, 'Ye Shunguang') ? `Ye Shunguang rated ${verdictOf(r, 'Ye Shunguang')} with no partner owned` : null] },
        { name: 'Sunna owned: Ye Shunguang is offered', roster: ['Sunna'], expect: [offered('Ye Shunguang')] },
        { name: 'Aria, Ye Shunguang on a banner: the opportunity keeps her', roster: ['Aria'], banners: [...BANNERS, 'ysg'],
          expect: [r => verdictOf(r, 'Ye Shunguang') ? null : 'Ye Shunguang dropped despite her banner'] },
        { name: 'Remielle + Vivian: Phoenix is not offered without Velina being offered too', roster: ['Remielle', 'Vivian'],
          expect: [r => verdictOf(r, 'Phoenix') && !verdictOf(r, 'Velina') ? 'Phoenix offered without Velina' : null] },
        // PULL-020 walk 2: a title breaks only a fully tied ladder. [PULL-11]
        { name: 'Severian: Rupture is all one rung mechanically, so Yixuan (titled) leads it', roster: ['Severian'],
          expect: [r => /^Yixuan > \[[^\]]+\]$/.test((r.recommendations.find(c => c.title === 'Rupture DPS')?.ladder ?? '')) ? null : `Rupture ladder: ${(r.recommendations.find(c => c.title === 'Rupture DPS')?.ladder ?? '')}`] },
        { name: 'Miyabi/Yanagi/Soukaku: Rupture has a mechanical split, so the title changes nothing', roster: ['Miyabi', 'Yanagi', 'Soukaku'],
          expect: [r => /^\[[^\]]*Yixuan[^\]]*\] > /.test((r.recommendations.find(c => c.title === 'Rupture DPS')?.ladder ?? '')) ? null : `Rupture ladder: ${(r.recommendations.find(c => c.title === 'Rupture DPS')?.ladder ?? '')}`] },
        // PULL-020 walk 2: an owned archetype is not fresh coverage; a banner lifts only fresh coverage. [PULL-08]
        { name: 'Miyabi/Yanagi/Soukaku (banners): Electric DPS is not pushed up by Kafka\'s banner', roster: ['Miyabi', 'Yanagi', 'Soukaku'], banners: BANNERS,
          expect: [cardLevel(/^Electric DPS$/, 'Low'), before(/^Attack DPS$/, /^Electric DPS$/), before(/^Ether DPS$/, /^Electric DPS$/)] },
        // PULL-020 walk 3: every coverage-driven split says why. [PULL-11]
        { name: 'Miyabi/Yanagi/Soukaku: Rupture says Miyabi covers Ice; nothing claims Yanagi covers Electric', roster: ['Miyabi', 'Yanagi', 'Soukaku'],
          expect: [saysWith('Hugie', /Miyabi provides some Ice coverage, so other rupture agents are recommended before Hugie and Yidhari/),
              neverSays(/Yanagi provides (sufficient|some)/)] },
        // PULL-021 walk: element lines on one card merge; "optimal" papers over A-rank options. [PULL-13]
        { name: 'Yixuan: Rupture Depth has one element line, "no optimal DPS options for Ice, Fire, and Physical"', roster: ['Yixuan'],
          expect: [saysWith('Yidhari', /You have no optimal DPS options for Ice, Fire, and Physical content/)] },
        { name: 'Severian: a merge of lines with no A-rank options omits "optimal"', roster: ['Severian'],
          expect: [r => r.recommendations.some(c => (c.additionalReasons ?? []).some(x => /^You have no DPS options for \w+(, \w+)*,? and \w+ content$/.test(x.reason))) ? null : 'no merged plain element line',
              neverSays(/no optimal DPS options/)] },
        // PULL-021 walk 2: fit credits Ju Fufu's ultimate-damage buff [BUFF-13]; a clear (not decisive) fit joins its tier's rung. [PULL-11]
        { name: 'Yixuan: stunners read [Dialyn, Norma, Ju Fufu] > Roxy, and the synergy line puts Roxy after them', roster: ['Yixuan'],
          expect: [r => { const l = r.recommendations.find(c => c.title === 'Premium Stunner')?.ladder ?? '';
                  const m = /^\[([^\]]+)\] > Roxy$/.exec(l);
                  return m && ['Dialyn', 'Norma', 'Ju Fufu'].every(n => m[1].split(', ').includes(n)) ? null : `Premium Stunner ladder: ${l}`; },
              saysWith('Roxy', /Dialyn and Ju Fufu have the strongest mechanical synergy with your Yixuan, then Roxy/)] },
        // PULL-021 walk 3: Ju Fufu's fit joins the top rung; a tie past five continues for owned synergy. [PULL-11]
        { name: 'Zhu Yuan/Ellen/Soldier 11: [Norma, Dialyn, Ju Fufu] > Roxy > [Trigger, Lighter]', roster: ['Zhu Yuan', 'Ellen', 'Soldier 11'],
          expect: [r => { const l = r.recommendations.find(c => c.title === 'Premium Stunner')?.ladder ?? '';
              const m = /^\[([^\]]+)\] > Roxy > \[([^\]]+)\]$/.exec(l);
              const same = (x, want) => x.split(', ').sort().join() === [...want].sort().join();
              return m && same(m[1], ['Norma', 'Dialyn', 'Ju Fufu']) && same(m[2], ['Trigger', 'Lighter']) ? null : `Premium Stunner ladder: ${l}`; }] },
        { name: 'Severian alone: the Trigger rung is not extended to Lighter (no synergy with Severian)', roster: ['Severian'],
          expect: [r => (r.recommendations.find(c => c.title === 'Premium Stunner')?.units ?? []).some(u => u.name === 'Lighter') ? 'Lighter on the Severian stunner card' : null] },
        // PULL-021 walk 4: anomaly and crit coverage only partly overlap. [PULL-11]
        { name: 'Yixuan: Anomaly DPS says Yixuan provides "some" Ether coverage (crit covering anomaly)', roster: ['Yixuan'],
          expect: [saysWith('Aria', /Yixuan provides some Ether coverage, so other anomaly agents are recommended before Aria/), neverSays(/Yixuan provides sufficient/)] },
        // PULL-022 walk 2: Vivian is strictly a sub-DPS; no transitive codependent credit. [CODEP-07] [PULL-11]
        { name: 'Remielle + Vivian: no "completes your team" card (Velina/Remielle/Vivian is not a team)', roster: ['Remielle', 'Vivian'],
          expect: [noCard(/^Completes your/), neverSays(/completes your Remielle/)] },
        { name: 'Remielle + Vivian: [Kafka, Promeia, Miyabi] > Alice > Aria (Aria is Ether, like Vivian); Phoenix never leads', roster: ['Remielle', 'Vivian'],
          expect: [r => { const l = (r.recommendations.find(c => c.title === 'Anomaly DPS')?.ladder ?? ''); const m = /^\[([^\]]+)\] > (.+)$/.exec(l);
              const top = m?.[1].split(', ').sort().join();
              return top === 'Kafka,Miyabi,Promeia' && m[2] === 'Alice > Aria' ? null : `Anomaly DPS ladder: ${l}`; },
              r => /^Phoenix/.test((r.recommendations.find(c => c.title === 'Anomaly DPS')?.ladder ?? '')) || /^Phoenix/.test((r.recommendations.find(c => c.title === 'Fire DPS')?.ladder ?? '')) ? 'Phoenix leads a ladder without Velina' : null] },
        { name: 'Remielle + Kafka: Phoenix, held without Velina, sits last on every ladder she is on', roster: ['Remielle', 'Kafka'],
          expect: [r => r.recommendations.map(c => c.ladder ?? '')
              .filter(l => /Phoenix/.test(l) && !/> Phoenix$/.test(l)).map(l => `Phoenix not last: ${l}`)[0] ?? null] },
        { name: 'Phoenix + Velina: Remielle still completes the Phoenix team (one pure sub-DPS is fine)', roster: ['Phoenix', 'Velina'],
          expect: [onCard(/^Completes your Phoenix/, ['Remielle'])] },
        // Sigrid's anomaly:wind need is switched on by Roxy's wind procs: Roxy is in her top rung. [SCAL-08]
        { name: 'Sigrid: [Norma, Dialyn, Roxy] > Ju Fufu (Roxy switches on Sigrid\'s wind kit)', roster: ['Sigrid'],
          expect: [r => { const l = r.recommendations.find(c => c.title === 'Premium Stunner')?.ladder ?? '';
              const m = /^\[([^\]]+)\] > Ju Fufu/.exec(l);
              return m && m[1].split(', ').sort().join() === 'Dialyn,Norma,Roxy' ? null : `Premium Stunner ladder: ${l}`; }] },
        // A same-element clash explains itself, so "why is T1 Alice above T0.5 Aria?" is answered. [PULL-11]
        { name: 'Remielle + Vivian: the Anomaly DPS card says why Alice is above Aria', roster: ['Remielle', 'Vivian'],
          expect: [saysWith('Aria', /Aria shares Vivian's Ether element, so they trigger no disorders together — Alice is recommended before Aria/)] },
        { name: 'Remielle + Vivian + Velina: Velina clears the Ether clash, so Aria shares the top anomaly rung', roster: ['Remielle', 'Vivian', 'Velina'],
          expect: [r => { const l = r.recommendations.find(c => /^Anomaly (DPS|Depth)$/.test(c.title))?.ladder ?? '';
              const top = /\[([^\]]+)\]/.exec(l)?.[1].split(', ') ?? [];
              return ['Aria', 'Promeia', 'Kafka', 'Miyabi'].every(n => top.includes(n)) ? null : `Anomaly ladder: ${l}`; },
              neverSays(/trigger no disorders together/)] },
        { name: 'Remielle + Kafka: no clash line where nothing clashes', roster: ['Remielle', 'Kafka'],
          expect: [neverSays(/trigger no disorders together/)] },
        // Past two candidates, the completion sentence names their role; the ladder lists them. [CODEP-07]
        { name: 'Remielle + Velina: "An anomaly DPS completes your Remielle and Velina team", no list of names', roster: ['Remielle', 'Velina'],
          expect: [r => r.recommendations.some(c => [c.reason, ...(c.additionalReasons ?? []).map(x => x.reason ?? x)].some(t => /^An anomaly DPS completes your Remielle and Velina team/.test(t))) ? null : 'no "An anomaly DPS completes…" line',
              neverSays(/ or \w+ or /)] },
        // Display exception: Jane's anomaly-crit:physical can still make a reaction, so the card keeps
        // the Remielle triple-anomaly pitch but doesn't claim there is nothing to react with. [CODEP-07]
        { name: 'Jane Doe + Alice: Remielle is offered as an anomaly support, without "nothing for them to react with"', roster: ['Jane Doe', 'Alice'],
          expect: [onCard(/^Anomaly Support$/, ['Remielle']),
              r => r.recommendations.some(c => (c.teamDependencyNotes ?? []).some(n => /nothing for them to react with/.test(n.text ?? n))) ? 'the share-an-element warning is shown' : null] },
        { name: 'Alice + Piper: the share-an-element warning still shows (no anomaly-crit)', roster: ['Alice', 'Piper'],
          expect: [r => r.recommendations.some(c => (c.teamDependencyNotes ?? []).some(n => /Your Alice and Piper share an element — nothing for them to react with/.test(n.text ?? n))) ? null : 'warning missing'] },
        // PULL-024 coverage matrix [PULL-14]: one row per cell. full = no support card; partial,
        // stopgap and none name the owned support's level. Nicole (always owned) is never named.
        ...[
            ['attack', 'Severian', [['Sunna'], 'full'], [['Yuzuha'], 'partial'], [['Rina'], 'partial'],
                [[], 'stopgap'], [['Lucy'], 'stopgap'], [['Caesar'], 'stopgap']],
            ['anomaly', 'Miyabi', [['Yuzuha'], 'full'], [['Rina'], 'partial'], [['Cecilia', 'Nangong'], 'partial'], [['Cecilia', 'Lycaon'], 'stopgap'], [['Zhao'], 'partial'],
                [[], 'stopgap'], [['Soukaku'], 'stopgap'], [['Cecilia'], 'stopgap']],
            ['rupture', 'Yixuan', [['Lucia'], 'full'], [['Pan Yinhu'], 'stopgap'], [[], 'none'], [['Astra'], 'none'], [['Zhao'], 'none']],
            ['armorer', 'Sunbringer', [['Robin'], 'full'], [['Rina'], 'partial'], [[], 'stopgap'], [['Cecilia'], 'none-but-nicole']],
        ].flatMap(([arch, carry, ...cells]) => cells.map(([extra, level]) => {
            const lvl = level === 'none-but-nicole' ? 'stopgap' : level;
            const want = { none: 0, stopgap: 1, partial: 2 }[lvl];
            const reason = { none: new RegExp(`^You have no ${arch} support`),
                stopgap: new RegExp(`^(You have only A-rank ${arch} supports|Your best ${arch} support is [A-Z][\\w ]+, an A-rank stopgap)`),
                partial: new RegExp(`^Your best ${arch} support is [A-Z][\\w ]+(, who works on ${arch} teams|, a standard S-rank| \\(T)`) }[lvl];
            return { name: `${capitalize(arch)} support, ${carry} + ${extra.join(', ') || 'nothing'}: ${lvl} coverage`, roster: [carry, ...extra],
                expect: [r => { const g = r.allGaps.find(x => x.id === `support-${arch}`);
                    if (lvl === 'full') return g ? `expected no support-${arch} gap, got "${g.reason}"` : null;
                    if (!g) return `expected a support-${arch} gap at ${lvl}`;
                    if (g.coverage !== want) return `coverage ${g.coverage}, expected ${want} (${lvl})`;
                    return reason.test(g.reason) ? null : `reason: ${g.reason}`; },
                    neverSays(/\bNicole\b/), neverSays(/\bCaesar\b/)] };
        })),
        // Partial and stopgap lower the card, each by less than one priority level (30 points).
        ...[['attack', 'Severian', ['Yuzuha'], []], ['anomaly', 'Miyabi', ['Rina'], []], ['rupture', 'Yixuan', ['Pan Yinhu'], []],
            ['armorer', 'Sunbringer', ['Rina'], []]].map(([arch, carry, better, worse]) => ({
            name: `${capitalize(arch)} support: ${better.join(', ')} scores below ${worse.join(', ') || 'nothing'}, less than one level below no support`, roster: [carry, ...better],
            expect: [r => { const lo = r.allGaps.find(x => x.id === `support-${arch}`)?.score;
                const hi = run({ roster: [carry, ...worse] }).allGaps.find(x => x.id === `support-${arch}`)?.score;
                const none = run({ roster: ['Yixuan'] }).allGaps.find(x => x.id === 'support-rupture')?.score; // rupture has no stopgap-free floor
                return lo < hi && none - lo < 30 ? null : `scores ${lo} vs ${hi}, no-support ${none}`; }] })),
        { name: 'Rupture support: Pan (stopgap) scores below no support at all', roster: ['Yixuan', 'Pan Yinhu'],
          expect: [r => { const pan = r.allGaps.find(x => x.id === 'support-rupture')?.score, none = run({ roster: ['Yixuan'] }).allGaps.find(x => x.id === 'support-rupture')?.score;
              return pan < none ? null : `Pan ${pan}, none ${none}`; }] },
        { name: 'Rupture support: no S-rank gives partial coverage today, and Lucia has no alternate', roster: ['Yixuan'],
          expect: [r => (r.allGaps.find(x => x.id === 'support-rupture')?.alternates?.size ?? 0) ? 'a rupture alternate is offered' : null,
              () => { const bad = allUnits.filter(u => u.rank === 'S' && u.name !== 'Lucia' && !u.tags.includes('stun') && (u.tags.includes('support') || u.tags.includes('defense')))
                  .filter(u => run({ roster: ['Yixuan', u.name] }).allGaps.find(x => x.id === 'support-rupture')?.coverage === 2);
                  return bad.length ? `partial rupture coverage from ${bad.map(u => u.name).join(', ')}: update the matrix` : null; }] },
        // Bridges [PULL-07]: a unit that doesn't join the carry needs an owned third better than T2, and
        // one of the two built for the carry's archetype. Flex 2+ needs no join. One row per ruled team.
        ...[['Trigger', 'Sunbringer', ['Rina'], true], ['Trigger', 'Sunbringer', [], false], ['Trigger', 'Sunbringer', ['Claret'], false],
            ['Lighter', 'Sunbringer', ['Caesar'], false], ['Lighter', 'Sunbringer', ['Pulchra'], false], ['Lighter', 'Claret', ['Caesar'], false],
            ['Lighter', 'Yixuan', ['Lucy'], false], ['Trigger', 'Starlight Billy', [], false], ['Zhao', 'Yidhari', ['Lucy'], false], ['Zhao', 'Yidhari', ['Soukaku'], false],
            ['Cecilia', 'Kafka', [], false], ['Sunna', 'Miyabi', ['Cecilia'], true], ['Cecilia', 'Miyabi', ['Sunna'], true], ['Cecilia', 'Miyabi', ['Nangong'], true], ['Cecilia', 'Miyabi', ['Lycaon'], false],
            ['Sunna', 'Miyabi', ['Nangong'], true], ['Sunna', 'Miyabi', [], false], ['Nicole', 'Severian', [], true]]
            .map(([x, c, extra, want]) => ({ name: `bridge: ${x} ${want ? 'serves' : 'does not serve'} ${c}${extra.length ? ' beside your ' + extra.join(', ') : ' on starters'}`, roster: [c, ...extra],
                expect: [(r, owned) => makeTeamLegality(owned, allUnits).serves(allUnits.find(u => u.name === x), allUnits.find(u => u.name === c)) === want
                    ? null : `${x} -> ${c} is ${!want}`] })),
        { name: 'bridge: Sunbringer + Rina offers Trigger as a stunner', roster: ['Sunbringer', 'Rina'],
          expect: [onStunnerCard('Trigger')] },
        { name: 'bridge: Lighter is never offered for Sunbringer beside Caesar', roster: ['Sunbringer', 'Caesar'], expect: [notOffered('Lighter')] },
        { name: 'bridge: Cecilia is not an anomaly support for Kafka when Anby is the only stunner', roster: ['Kafka'],
          expect: [r => r.recommendations.some(c => /^Anomaly Support$/.test(c.title) && c.units.some(u => u.name === 'Cecilia')) ? 'Cecilia on Anomaly Support' : null] },
        // No carry worth building on: the stunner card stays, below every DPS card. [GAP-11]
        ...[['Velina'], ['Remielle'], ['Vivian', 'Burnice'], []].map(extra => ({ name: `${extra.join(' + ') || 'starters'}: a stunner card, below the DPS cards`, roster: extra,
            expect: [onCard(/^Premium Stunner$/, []), r => { const i = r.recommendations.findIndex(c => c.title === 'Premium Stunner');
                const dps = r.recommendations.findIndex((c, j) => j > i && / DPS$/.test(c.title) && c.priority !== 'Low' && RANK[c.priority] >= RANK[r.recommendations[i].priority]);
                return dps >= 0 ? `${r.recommendations[dps].title} (${r.recommendations[dps].priority}) is below the stunner card` : null; },
                saysWith('Norma', /pull the DPS first/)] })),
        { name: 'Evelyn: an owned carry keeps the stunner card at Medium', roster: ['Evelyn'], expect: [cardLevel(/^Premium Stunner$/, 'Medium')] },
        // A title breaks a tie only inside one archetype: Yixuan (rupture) and Aria (anomaly) tie. [PULL-11]
        { name: 'Norma/Caesar/Lucy: Ether DPS ties Yixuan and Aria; a title decides nothing across archetypes', roster: ['Norma', 'Caesar', 'Lucy'],
          expect: [r => { const l = r.recommendations.find(c => c.title === 'Ether DPS')?.ladder;
              return /^\[(Aria, Yixuan|Yixuan, Aria)\]$/.test(l ?? '') ? null : `Ether DPS ladder: ${l}`; }] },
        // The stunner reason names the DPS as the team's anchor, crit or anomaly by the carries owned.
        { name: 'Severian: "Your crit DPS units want optimal stunners"', roster: ['Severian'],
          expect: [saysWith('Norma', /Your crit DPS units want optimal stunners to maximize their damage potential/), neverSays(/anchor a team/)] },
        { name: 'Miyabi: "Your anomaly DPS units want optimal stunners"', roster: ['Miyabi'],
          expect: [saysWith('Nangong', /Your anomaly DPS units want optimal stunners to maximize their damage potential/)] },
        // A team line covering the same owned units replaces the synergy line; the upgrade note names
        // its unit and says "better potential", not "full potential". [PULL-13]
        { name: 'Miyabi/Yanagi/Soukaku: Remielle gets the triple-anomaly line, not a synergy line too', roster: ['Miyabi', 'Yanagi', 'Soukaku'],
          expect: [saysWith('Remielle', /Remielle completes a triple-anomaly team with your Miyabi and Yanagi/),
              neverSays(/Remielle[\w, ]* (?:has|have)[\w ]* mechanical synergy/), saysWith('Yuzuha', /Yuzuha has mechanical synergy with your Miyabi/),
              saysWith('Remielle', /Remielle can work with these anomaly agents, but your best teams would include Velina/), neverSays(/full potential/)] },
        // An owned support with no legal team yet is named as waiting on partners, not called A-rank. [PULL-14]
        { name: 'Miyabi + Sunna: Sunna is named as waiting on partners', roster: ['Miyabi', 'Sunna'],
          expect: [saysWith('Yuzuha', /Sunna can work on anomaly teams, but only once you acquire the right partners/), neverSays(/only A-rank anomaly supports/)] },
        { name: 'Miyabi alone: the A-rank line stays when no support is waiting', roster: ['Miyabi'],
          expect: [saysWith('Yuzuha', /You have only A-rank anomaly supports/)] },
        { name: 'Promeia + Alice: the Velina note never implies swapping out an owned anomaly agent', roster: ['Promeia', 'Alice'],
          expect: [saysWith('Remielle', /Remielle can work with these anomaly agents, but your best teams would include Velina/), neverSays(/works with your Promeia/)] },
        // The PULL-024 reproductions.
        { name: 'PULL-024: Norma/Severian/Yuzuha: Yuzuha is partial attack coverage, named', roster: ['Norma', 'Severian', 'Yuzuha'],
          expect: [r => /^Your best attack support is Yuzuha, who works on attack teams but isn't built for them/.test(r.allGaps.find(x => x.id === 'support-attack')?.reason ?? '') ? null
              : `reason: ${r.allGaps.find(x => x.id === 'support-attack')?.reason}`] },
        { name: 'PULL-024: Norma/Severian/Caesar: Caesar never named; Yuzuha last, with the reason', roster: ['Norma', 'Severian', 'Caesar'],
          expect: [neverSays(/\bCaesar\b/), r => /> Yuzuha$/.test(r.recommendations.find(c => c.title === 'Attack Support')?.ladder ?? '') ? null
              : `ladder: ${r.recommendations.find(c => c.title === 'Attack Support')?.ladder}`,
              saysWith('Yuzuha', /Yuzuha works on attack teams, but Cecilia, Sunna and Astra are built for them/)] },
        { name: 'Ye Shunguang: Yuzuha, an attack alternate, sits alone below every dedicated attack support', roster: ['Ye Shunguang'],
          expect: [r => /[^\[,] > Yuzuha$/.test(r.recommendations.find(c => c.title === 'Attack Support')?.ladder ?? '') ? null
              : `ladder: ${r.recommendations.find(c => c.title === 'Attack Support')?.ladder}`] },
        // Anomaly candidates.
        { name: 'Miyabi: Yuzuha leads Anomaly Support; no Sunna without Nangong or Cecilia', roster: ['Miyabi'],
          expect: [cardLeads(/^Anomaly Support$/, ['Yuzuha']), r => (r.allGaps.find(x => x.id === 'support-anomaly')?.units ?? []).some(u => u.name === 'Sunna') ? 'Sunna offered' : null] },
        ...[['Nangong'], ['Cecilia']].map(extra => ({ name: `Miyabi + ${extra}: Sunna is offered, beside your ${extra}`, roster: ['Miyabi', ...extra],
            expect: [onCard(/^Anomaly Support$/, ['Sunna']), saysWith('Sunna', new RegExp(`\\bSunna\\b[\\w, ]* supports? anomaly teams alongside your ${extra}`))] })),
        { name: 'Miyabi + Nangong: supports needing the same teammate share one line', roster: ['Miyabi', 'Nangong'],
          expect: [saysWith('Sunna', /Sunna and Cecilia support anomaly teams alongside your Nangong/),
              r => r.recommendations.some(c => (c.additionalReasons ?? []).filter(a => /alongside your Nangong/.test(a.reason ?? a)).length > 1) ? 'two "alongside your Nangong" lines' : null] },
        { name: 'Miyabi + Sunna: Sunna alone gives no anomaly cover; Cecilia is offered beside your Sunna', roster: ['Miyabi', 'Sunna'],
          expect: [r => r.allGaps.find(x => x.id === 'support-anomaly')?.coverage === 1 ? null : 'expected stopgap (Nicole) coverage',
              onCard(/^Anomaly Support$/, ['Cecilia']), saysWith('Cecilia', /\bCecilia\b[\w, ]* supports? anomaly teams alongside your Sunna/)] },
        { name: 'Aria: Sunna is an anomaly support beside her, with the note', roster: ['Aria'],
          expect: [onCard(/^Anomaly Support$/, ['Sunna']), saysWith('Sunna', /\bSunna\b[\w, ]* supports? anomaly teams alongside your Aria/)] },
        { name: 'Promeia + Velina: Remielle leads Anomaly Support, ahead of Yuzuha', roster: ['Promeia', 'Velina'],
          expect: [r => /^Remielle > Yuzuha\b/.test(r.recommendations.find(c => c.title === 'Anomaly Support')?.ladder ?? '') ? null
              : `ladder: ${r.recommendations.find(c => c.title === 'Anomaly Support')?.ladder}`] },
        { name: 'Ellen (T2.5) alone: no stunner card built for her, nothing "with your Ellen"', roster: ['Ellen'],
          expect: [noGap(/^stunner-element-ice$/), neverSays(/with your Ellen/)] },
        { name: 'Miyabi: Promeia, also ice, is never offered as her reaction partner', roster: ['Miyabi'],
          expect: [r => r.recommendations.some(c => /Partner|Sub-DPS/.test(c.title) && c.units.some(u => u.name === 'Promeia'))
              ? 'Promeia is on a partner or sub-DPS card' : null, offered('Velina')] },
        { name: 'Sunbringer alone: no Velina or Lucia, and Cissia is never pitched for her', roster: ['Sunbringer'],
          expect: [notOffered('Velina'), notOffered('Lucia'), neverSays(/Cissia[^|]*with your Sunbringer/)] },
        { name: 'Severian alone: no Velina, no free units (Zhao, Robin) without a reason', roster: ['Severian'],
          expect: [notOffered('Velina'), notOffered('Zhao'), notOffered('Robin')] },
        { name: 'Severian + Remielle: Velina is never pitched for Severian', roster: ['Severian', 'Remielle'],
          expect: [neverSays(/Velina[^|]*with your Severian/)] },
        { name: 'Starters only: no Orphie, Zhao or Robin, who need a pairing to be worth it', roster: [],
          expect: [notOffered('Orphie'), notOffered('Zhao'), notOffered('Robin')] },
        { name: 'Severian + Remielle + Vivian: Orphie (T1.5) is not offered', roster: ['Severian', 'Remielle', 'Vivian'],
          expect: [notOffered('Orphie')] },
        { name: 'Starters only: DPS cards hold only their own archetype', roster: [],
          expect: [cardOnly(/^Attack DPS$/, 'attack'), cardOnly(/^Anomaly DPS$/, 'anomaly'), cardOnly(/^Rupture DPS$/, 'rupture'),
              cardOnly(/^Armorer DPS$/, 'armorer')] },
        { name: 'Aria + Nangong: Nangong stays her stunner, no second Nangong pitch', roster: ['Aria', 'Nangong'],
          expect: [notOffered('Nangong')] },
    ]);
});

// PULL-027: candidates chosen by fit where the scorer and the owner disagree. KNOWN_RED until fixed.
// TEST 71 (PULL-027): a weak stunner for a carry may be offered, but only alone on the bottom
// rung of the stunner card (owner ruling). Supports have no scorer cutoff.
const aloneLast = (name) => r => {
    const card = r.recommendations.find(c => /Stunner/.test(c.title) && c.units.some(u => u.name === name));
    if (!card) return null;
    const rungs = card.ladder.split(' > ');
    return rungs[rungs.length - 1] === name ? null : `${name} is not alone on the bottom rung: ${card.ladder}`;
};
await runTest(71, 'Scenario table, PULL-027: weak stunners sit alone on the bottom rung', () => {
    runScenarios([
        { name: 'Sigrid alone: Lighter, if offered, is last', roster: ['Sigrid'], expect: [aloneLast('Lighter')] },
        { name: 'Evelyn alone: Lighter, if offered, is last', roster: ['Evelyn'], expect: [aloneLast('Lighter')] },
        { name: 'Ye Shunguang alone: Trigger, if offered, is last', roster: ['Ye Shunguang'], expect: [aloneLast('Trigger')] },
        { name: 'Severian alone: Lighter is not offered', roster: ['Severian'], expect: [notOffered('Lighter')] }
    ]);
});


// TEST 72: pseudorupture is a stopgap, never rupture coverage (owner). Sunbringer with Trigger and
// Nicole can score on Wandering Hunter, but a roster with no rupture carry still has a rupture gap,
// and its candidates are rupture carries. [SHILL-06]
await runTest(72, 'Pseudorupture never fills a rupture gap: Sunbringer/Trigger/Nicole still gets rupture recommended', () => {
    const roster = ['Sunbringer', 'Robin', 'Trigger', 'Rina', 'Sigrid', 'Nicole', 'Anby', 'Billy'];
    const { unitStates, ownedUnits } = buildSyntheticRoster(allUnits, roster);
    const result = analyze(allUnits, unitStates, ownedUnits, { maxRecommendations: 20 });
    assert(hasGap(result, 'dps-rupture'), 'the rupture DPS gap must fire for a roster with only pseudorupture lines');
    const gap = findGap(result, 'dps-rupture');
    assert(gap.units.length > 0, 'the rupture gap must offer candidates');
    const off = gap.units.filter(u => !u.tags.includes('rupture'));
    assert(off.length === 0, `rupture gap candidates must be rupture carries, got ${off.map(u => u.name).join(', ')}`);
});

const KNOWN_RED = new Map([]);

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
