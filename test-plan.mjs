// test-plan.mjs — the Deadly Assault custom plan: plan validation, plan-to-pins conversion,
// effective ownership, the plan's share-link encoding (TESTs 1-2), and how pins, fixed teams and
// unowned pinned agents reach the solver (TESTs 3-8). Allocation itself — who goes where with no
// plan — is test-bucketing.mjs. Run: node test-plan.mjs [-1 -2 ...]. Exit code 0 if all
// (specified) pass.
//
// Moved from bucketing 2026-11-04: TESTs 1-2 were 12-13; TESTs 3-8 were 7-11 and 14.

import { loadUnits, loadBosses, deepFreeze } from './lib/data.js';
import { filterBosses } from './lib/boss-filter.js';
import { solveDeadlyAssault, teamAllowedForBoss } from './app/public/lib/common/deadly-assault-solver.js';
import { isValidTeam, getTeams } from './app/public/lib/common/team-builder.js';
import {
    createEmptyPlan, sanitizePicks, getPlanProblems, planToPins, getEffectiveUnitStates
} from './app/public/lib/common/custom-plan.js';
import { encodePlan, decodePlan } from './app/public/lib/common/roster-share.js';
import {
    assert, buildSyntheticRoster, allocate, allocatePinned, bossOf, describe, fakeUnit
} from './lib/deadly-assault-test-utils.js';

// Bucketing TEST 1's roster: unpinned, Dialyn goes to Priest, which TEST 4 relies on.
const DIALYN_ROSTER = [
    'Promeia', 'Remielle', 'Velina',
    'Dialyn', 'Ye Shunguang', 'Sunna', 'Zhao',
    'Yixuan', 'Pan Yinhu', 'Lucia'
];

const testFilters = process.argv
    .slice(2)
    .filter(a => /^-\d+$/.test(a))
    .map(a => parseInt(a.slice(1), 10));

function shouldRun(n) {
    return testFilters.length === 0 || testFilters.includes(n);
}

const allUnits = deepFreeze(await loadUnits());
const allBosses = await loadBosses();
let passed = 0;
let failed = 0;

async function runTest(num, name, fn) {
    if (!shouldRun(num)) return;
    try {
        await fn();
        console.log(`  PASS  TEST ${num}: ${name}`);
        passed++;
    } catch (e) {
        console.log(`  FAIL  TEST ${num}: ${name}`);
        console.log(`        ${e.message}`);
        failed++;
    }
}

console.log('Deadly Assault Plan / Share Link Tests\n');

// TEST 1: plan module — validation, pins, and ownership.
await runTest(1, 'Plan: duplicates are rejected; off or empty plans mean no pins; only pinned agents count as owned', () => {
    const bosses = filterBosses(allBosses, 'Aberrant,Thrall,Priest');
    const ids = bosses.map(b => b.id);
    const dialyn = allUnits.find(u => u.name === 'Dialyn').id;
    const yixuan = allUnits.find(u => u.name === 'Yixuan').id;

    const plan = { enabled: true, picks: { [ids[0]]: [dialyn], [ids[1]]: [dialyn, yixuan] } };
    const problems = getPlanProblems(plan, ids, allUnits, allBosses);
    assert(problems.length === 1 && /Dialyn/.test(problems[0]), `Dialyn on two bosses must be one problem, got ${JSON.stringify(problems)}`);
    assert(getPlanProblems({ ...plan, enabled: false }, ids, allUnits, allBosses).length === 0, 'A disabled plan has no problems');
    assert(getPlanProblems(plan, [ids[1], ids[2]], allUnits, allBosses).length === 0, 'Picks on an unselected boss are dormant');

    assert(planToPins({ ...plan, enabled: false }, bosses) === null, 'Disabled plan must yield no pins');
    assert(planToPins({ enabled: true, picks: {} }, bosses) === null, 'Empty plan must yield no pins');
    const pins = planToPins({ enabled: true, picks: { [ids[1]]: [dialyn] } }, bosses);
    assert(pins[bosses[1].name].join() === dialyn && pins[bosses[0].name].length === 0, 'Pins must be keyed by boss name');

    const states = { [dialyn]: { owned: false }, [yixuan]: { owned: false } };
    const eff = getEffectiveUnitStates(states, pins);
    assert(eff[dialyn].owned === true && eff[yixuan].owned === false, 'Only pinned agents become owned');
    assert(states[dialyn].owned === false, 'Input states must not be mutated');
    assert(createEmptyPlan().enabled === false, 'A new plan starts disabled');
});

// TEST 2: share link — new parameter, old links unaffected, bad entries dropped.
await runTest(2, 'Plan share encoding round-trips, writes only selected bosses, and ignores bad entries', () => {
    const picks = { butcher: ['dialyn', 'yixuan'], priest: ['lucia'], thrall: ['anby'] };
    const encoded = encodePlan(picks, ['butcher', 'priest']);
    assert(encoded === 'butcher:dialyn.yixuan,priest:lucia', `Unexpected encoding: ${encoded}`);
    assert(JSON.stringify(decodePlan(encoded, allBosses)) === JSON.stringify({ butcher: ['dialyn', 'yixuan'], priest: ['lucia'] }),
        'Round trip must preserve picks');

    assert(Object.keys(decodePlan(null, allBosses)).length === 0 && Object.keys(decodePlan('', allBosses)).length === 0,
        'A link with no plan parameter decodes to an empty plan');
    assert(encodePlan({}, ['butcher']) === '' && encodePlan(null, ['butcher']) === '', 'No picks, no parameter');

    const messy = decodePlan('nonsense,ghostboss:anby,butcher:,butcher:anby.notanagent.anby.billy.nicole.yixuan', allBosses);
    const clean = sanitizePicks(messy, allUnits, allBosses);
    assert(JSON.stringify(Object.keys(clean)) === '["butcher"]', `Only the real boss should survive, got ${Object.keys(clean)}`);
    assert(JSON.stringify(clean.butcher) === '["anby","billy","nicole"]',
        `Unknown agents and repeats dropped, capped at three, got ${JSON.stringify(clean.butcher)}`);
});

// Pins in the solver. The page-level plan runs on the same solver; the assertions are on
// allocations, never scores. documentation/bucketing/deadly-assault.md#custom-plans-pins

// TEST 3: with no pins the solver must behave exactly as before.
await runTest(3, 'No pins (null, empty, or all-empty) allocates identically to the unpinned solver', () => {
    const base = allocate(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest').combinations;
    const none = allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest', {}).combinations;
    const empty = allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest', { Thrall: [] }).combinations;
    for (const other of [none, empty]) {
        assert(other.length === base.length, `Combination count changed: ${base.length} -> ${other.length}`);
        for (let i = 0; i < Math.min(base.length, 25); i++) {
            assert(describe(base[i]) === describe(other[i]), `Combination #${i + 1} differs: ${describe(base[i])} vs ${describe(other[i])}`);
        }
    }
});

// TEST 4: a pin forces the agent onto that boss, in every combination, at a cost the player chose.
await runTest(4, 'A pinned agent is on its boss in every combination, and only that boss is narrowed', () => {
    const free = allocate(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest');
    assert(/priest/i.test(bossOf(free.combinations[0], 'Dialyn')), 'Precondition: unpinned, Dialyn goes to Priest (bucketing TEST 1)');

    const pinned = allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest', { Thrall: ['Dialyn'] });
    assert(pinned.combinations.length > 0, 'No combinations found');
    for (const combo of pinned.combinations.slice(0, 25)) {
        assert(/thrall/i.test(bossOf(combo, 'Dialyn')), `Dialyn must be on Thrall — ${describe(combo)}`);
    }
    assert(pinned.combinations[0].totalScore <= free.combinations[0].totalScore + 1e-6,
        'A constraint cannot beat the unconstrained best');

    // Scoring work shrinks for the pinned boss: only teams holding the pin are scored.
    const thrallKey = pinned.bossNames.find(n => /thrall/i.test(n));
    const totalLegal = Object.keys(pinned.threeCharTeams).length;
    assert(pinned.scoredCount[thrallKey] < totalLegal / 2,
        `Pinned boss should score far fewer than ${totalLegal} teams, scored ${pinned.scoredCount[thrallKey]}`);
});

// TEST 5: fixed teams (three pins) are scored as-is — legal, illegal, or unscorable alike.
await runTest(5, 'A fixed team is used exactly as given: legal, illegal, and unscorable', () => {
    const run = names => allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest', { Thrall: names });
    const thrallOf = (combo, res) => combo.assignments.find(a => a.boss === res.bossNames.find(n => /thrall/i.test(n)));
    const sameTeam = (a, names) => names.every(n => a.team.some(u => u.name === n)) && a.team.length === names.length;

    // Legal.
    const legalNames = ['Dialyn', 'Ye Shunguang', 'Sunna'];
    const legal = run(legalNames);
    assert(legal.combinations.length > 0 && sameTeam(thrallOf(legal.combinations[0], legal), legalNames), 'Legal fixed team not honoured');
    assert(legal.scoredCount[legal.bossNames.find(n => /thrall/i.test(n))] === 1, 'A fixed boss must score exactly one team');

    // Illegal join, but scorable: judged as it stands, not refused.
    const illegalNames = ['Dialyn', 'Sunna', 'Yixuan'];
    assert(!isValidTeam(...buildSyntheticRoster(allUnits, illegalNames)), 'Precondition: this team must be an illegal join');
    const illegal = run(illegalNames);
    const illegalAssign = thrallOf(illegal.combinations[0], illegal);
    assert(sameTeam(illegalAssign, illegalNames) && illegalAssign.score > 0, `Illegal fixed team should score as given, got ${illegalAssign.label} (${illegalAssign.score})`);

    // Unscorable even leniently (no DPS at all): still answered, flagged, at 0 — and the other
    // bosses still solve.
    const hopelessNames = ['Sunna', 'Zhao', 'Lucia'];
    const hopeless = run(hopelessNames);
    assert(hopeless.combinations.length > 0, 'An unscorable fixed team must not empty the whole result');
    const h = thrallOf(hopeless.combinations[0], hopeless);
    assert(sameTeam(h, hopelessNames) && h.score === 0 && h.unscorable === true,
        `Unscorable fixed team should be kept at 0 and flagged, got ${h.label} (${h.score}, unscorable=${h.unscorable})`);

    // A team only strict mode rejects (no stunner on a stun-shill boss) is scored, not Abysmal. [LEN-01]
    const noStunner = run(['Lucia', 'Pan Yinhu', 'Yixuan']);
    const n = thrallOf(noStunner.combinations[0], noStunner);
    assert(sameTeam(n, ['Lucia', 'Pan Yinhu', 'Yixuan']) && n.score > 0 && !n.unscorable,
        `A stunnerless fixed team must be scored leniently, got ${n.label} (${n.score}, unscorable=${n.unscorable})`);
});

// TEST 6: pins claim their agents — no other boss may use them.
await runTest(6, 'Pinned agents are barred from every other boss', () => {
    const res = allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest',
        { Thrall: ['Dialyn'], Priest: ['Yixuan'] });
    assert(res.combinations.length > 0, 'No combinations found');
    for (const combo of res.combinations.slice(0, 25)) {
        assert(/thrall/i.test(bossOf(combo, 'Dialyn')), `Dialyn must be on Thrall — ${describe(combo)}`);
        assert(/priest/i.test(bossOf(combo, 'Yixuan')), `Yixuan must be on Priest — ${describe(combo)}`);
    }
    const pins = { A: ['x'], B: [], C: [] };
    assert(!teamAllowedForBoss([{ id: 'x' }, { id: 'y' }, { id: 'z' }], 'B', pins), 'B must not use a unit pinned to A');
    assert(teamAllowedForBoss([{ id: 'x' }, { id: 'y' }, { id: 'z' }], 'A', pins), 'A must accept a team holding its pin');
    assert(!teamAllowedForBoss([{ id: 'y' }, { id: 'z' }, { id: 'w' }], 'A', pins), 'A must reject a team missing its pin');
});

// TEST 7: an unowned agent works only where pinned, even when no legal team can hold them.
await runTest(7, 'An unowned pinned agent is used on their boss only; a pin with no legal team is completed anyway', () => {
    const unowned = 'Soldier 11';
    assert(!DIALYN_ROSTER.includes(unowned), 'Precondition: Soldier 11 must be outside the roster');
    const withPin = allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest', { Priest: [unowned] });

    const legalWithThem = Object.values(getTeams(withPin.unitPool)).filter(t => t.length === 3 && t.some(u => u.name === unowned));
    assert(legalWithThem.length === 0, 'Precondition: no legal team may exist for Soldier 11 in this roster');

    assert(withPin.combinations.length > 0, 'A pin no legal team can hold must still produce an answer');
    for (const combo of withPin.combinations.slice(0, 25)) {
        assert(/priest/i.test(bossOf(combo, unowned)), `${unowned} must be on Priest — ${describe(combo)}`);
    }
    // Unpinned, the same unowned agent is simply not available.
    const without = allocatePinned(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest', {});
    assert(without.combinations.every(c => bossOf(c, unowned) === null), 'An unpinned unowned agent must never appear');
});


// TEST 8: the solver always answers, even when every top team shares one agent.
await runTest(8, 'Pinned solve never comes back empty: greedy fallback builds one allocation', () => {
    const pool = Array.from({ length: 9 }, (_, i) => fakeUnit(`u${i + 1}`));
    const [u1, u2, u3, u4, u5, u6, , , u9] = pool;
    const entry = (team, score) => ({ label: team.map(u => u.name).join(' / '), team, score });
    const eA = entry([u1, u9, u2], 100), eB = entry([u9, u3, u4], 90), eC = entry([u9, u5, u6], 80);
    const bossObjects = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
    const viableTeamsByBoss = { A: [eA], B: [eB], C: [eC] };
    const threeCharTeams = Object.fromEntries([eA, eB, eC].map(e => [e.label, e.team]));

    const { combinations } = solveDeadlyAssault({
        viableTeamsByBoss, bossNames: ['A', 'B', 'C'], bossObjects,
        teamLabels: Object.keys(threeCharTeams), threeCharTeams,
        scoreLenient: () => 50,
        pinsByBoss: { A: ['u1'], B: [], C: [] }, unitPool: pool
    });
    assert(combinations.length === 1, `Expected the single fallback allocation, got ${combinations.length}`);
    const ids = combinations[0].assignments.flatMap(a => a.team.map(u => u.id));
    assert(new Set(ids).size === 9, `All nine units must be used once, got ${ids.join(',')}`);
    assert(combinations[0].assignments[0].team.some(u => u.id === 'u1'), 'The pin must still be honoured');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
