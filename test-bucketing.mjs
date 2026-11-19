// test-bucketing.mjs — regression tests for Deadly Assault *allocation*: deciding which team
// goes to which boss when the three teams must not share units. Different concern from
// test-mechanics.mjs/test-rankings.mjs (is a team's score right?) — this asks whether the solver hands the scarce
// unit to the boss that needs it most, and survives noise-level score wobble. Assertions are on
// ALLOCATIONS and rank-band structure, never absolute scores, so the suite survives
// recalibration. Run: node test-bucketing.mjs [-1 -4 ...]. Exit code 0 if all (specified) pass.
//
// Sections: contended units (TESTs 1-4, and 8-9, added later) and solver rules (TESTs 5-7). Custom-plan pins, the plan
// module and share-link encoding are in test-plan.mjs.
// Renumbered 2026-11-04: old 1+2 -> 1, 15-16 -> 2-3, 3-4 -> 4-5, 6 -> 6. Old 17 (Sunna vs a second
// attack carry) was dropped: no roster lets another team outweigh Ye Shunguang for Sunna. TEST 4
// (Velina/Remielle across three carries) was added later; the solver rules moved to 5-7.

import { loadUnits, loadBosses, deepFreeze } from './lib/data.js';
import {
    findExclusiveCombinations,
    assignBandedRanks,
    rankBandEpsilon,
    RANK_BAND_RATIO,
    RANK_BAND_FLOOR
} from './app/public/lib/common/team-builder.js';
import {
    assert, allocate, bossOf, assignmentFor, describe, fakeEntry
} from './lib/deadly-assault-test-utils.js';

// Every account starts with Nicole, Anby and Billy, so a roster without them cannot exist.
// Contention rosters always include them.
const STARTERS = ['Nicole', 'Anby', 'Billy'];

// The roster from the original Dialyn bug report (TEST 1).
const DIALYN_ROSTER = [
    'Promeia', 'Remielle', 'Velina',
    'Dialyn', 'Ye Shunguang', 'Sunna', 'Zhao',
    'Yixuan', 'Pan Yinhu', 'Lucia'
];

// Contention harness: contended unit(s), the carries that want them, and a list of roster
// variants. Each part allocates `core + add` and asserts each contended unit sits on its `joins`
// carry's team in the top combination, with every carry still fielded. That second check is what
// stops a part passing because the losing carry was benched, which is not contention at all.
// `contended` is one name with `joins` a carry name, or a list with `joins` as
// { unit: carry }. Optional `homes` ({ carry: boss substring }) also pins where each carry plays.
// A part's optional `check(best, tag)` adds assertions specific to that roster.
function assertContention({ bossFilter, contended, carries, core, homes, parts }) {
    const units = Array.isArray(contended) ? contended : [contended];
    for (const { add, joins, why, check } of parts) {
        const tag = `[+${add.join(' +')}]`;
        const { combinations } = allocate(allUnits, allBosses, core.concat(add), bossFilter);
        assert(combinations.length > 0, `${tag} No combinations found`);
        const best = combinations[0];
        const maxTotal = Math.max(...combinations.map(c => c.totalScore));
        assert(best.totalScore === maxTotal,
            `${tag} Top combination (${best.totalScore.toFixed(1)}) is not the highest total (${maxTotal.toFixed(1)}) [BUCK-03] — ${describe(best)}`);
        for (const carry of carries) {
            assert(bossOf(best, carry) !== null, `${tag} ${carry} was benched, so nothing was contended — ${describe(best)}`);
        }
        for (const [carry, boss] of Object.entries(homes ?? {})) {
            assert(assignmentFor(best, boss)?.team.some(u => u.name === carry),
                `${tag} ${carry} should play ${boss}, got ${bossOf(best, carry)} — ${describe(best)}`);
        }
        for (const unit of units) {
            const target = typeof joins === 'string' ? joins : joins[unit];
            const home = best.assignments.find(a => a.team.some(u => u.name === unit));
            assert(home, `${tag} ${unit} was not used at all — ${describe(best)}`);
            assert(home.team.some(u => u.name === target),
                `${tag} ${unit} should join ${target} (${why}), got ${home.label} — ${describe(best)}`);
        }
        if (check) check(best, tag);
    }
}

// Synthetic-score harness for the allocator's rank/priority behaviour in isolation.
function fakeSolve(bossA, bossB, bossC) {
    const viable = { A: bossA, B: bossB, C: bossC };
    for (const k of Object.keys(viable)) viable[k].sort((a, b) => b.score - a.score);
    return findExclusiveCombinations(viable, ['A', 'B', 'C']);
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

console.log('Deadly Assault Bucketing / Allocation Tests\n');

// Contended units. Each test is one contention, each part one roster variant, and at least one
// part per test sends the unit the other way, so "always send X to Y" cannot pass. Every part
// also checks that the top combination is the highest total. [BUCK-03]

// TEST 1: Dialyn between Yixuan (Priest) and Ye Shunguang (Thrall). Dialyn is Yixuan's
// best-in-slot stunner by a wide margin, but only a marginal upgrade over the stunless
// YSG/Zhao/Sunna line on Thrall, so she goes to Priest. The reverse needs two levers: swapping
// Zhao for Astra removes Thrall's other veil provider (YSG needs scaling.veils:2), raising
// Dialyn's Thrall marginal well clear of noise; adding Norma (Yixuan's other near-equal stunner)
// covers Priest without her, collapsing her Priest marginal to near zero.
await runTest(1, 'Dialyn goes to Yixuan unless Norma covers Priest and Thrall loses Zhao', () => {
    assertContention({
        bossFilter: 'Aberrant,Thrall,Priest',
        contended: 'Dialyn',
        carries: ['Yixuan', 'Ye Shunguang'],
        core: [...STARTERS, ...DIALYN_ROSTER.filter(n => n !== 'Zhao')],
        parts: [
            { add: ['Zhao'], joins: 'Yixuan',
              why: 'her marginal value on Priest exceeds Thrall\'s — '
                  + 'Aberrant: Promeia / Remielle / Velina; '
                  + 'Thrall: Ye Shunguang / Zhao / Sunna; '
                  + 'Priest: Dialyn / Yixuan / Lucia',
              check: (best, tag) => {
                  const thrall = assignmentFor(best, 'Thrall');
                  assert(/ye shunguang/i.test(thrall.label) && !/dialyn/i.test(thrall.label),
                      `${tag} Thrall should be a Ye Shunguang stunless line, got ${thrall.label}`);
                  // The tell-tale symptom of the old bug: Yixuan's team backfilled with Pan Yinhu.
                  const priest = assignmentFor(best, 'Priest');
                  assert(!/pan yinhu/i.test(priest.label),
                      `${tag} Priest team should not be backfilled with Pan Yinhu — got ${priest.label}`);
              } },
            { add: ['Astra', 'Norma'], joins: 'Ye Shunguang',
              why: 'Norma covers Priest, and without Zhao Ye Shunguang needs extra ultimates — '
                  + 'Aberrant: Promeia / Remielle / Velina; '
                  + 'Thrall: Dialyn / Ye Shunguang / Sunna; '
                  + 'Priest: Norma / Yixuan / Lucia' }
        ]
    });
});

// TEST 2: Remielle between two ice anomaly carries — Miyabi and Promeia, on Sacrifice Bringer and
// Dead End Butcher. Vivian and Velina are always present; the parts vary Miyabi's supports. Owner:
// Remielle belongs with Velina, which here means Promeia/Remielle/Velina, and must not be pulled
// off it to help Miyabi. One direction only: Miyabi always has at least Nicole, so no real roster
// gives her a better claim. [SCORE-151]
await runTest(2, 'Remielle stays on Promeia/Velina whatever supports Miyabi has', () => {
    assertContention({
        bossFilter: 'Bringer,Butcher,Priest',
        contended: 'Remielle',
        carries: ['Miyabi', 'Promeia'],
        core: [...STARTERS, 'Miyabi', 'Promeia', 'Remielle', 'Vivian', 'Velina', 'Dialyn', 'Yixuan', 'Lucia', 'Pan Yinhu'],
        parts: [
            { add: [], joins: 'Promeia',
              why: 'only the starters — '
                  + 'Bringer: Miyabi / Vivian / Nicole; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            // Rank-band ordering put a combination 21 points below the best total first. [SCORE-153]
            { add: ['Yuzuha'], joins: 'Promeia',
              why: 'Yuzuha covers Miyabi — '
                  + 'Bringer: Miyabi / Vivian / Yuzuha; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            { add: ['Nangong'], joins: 'Promeia',
              why: 'Nangong and Nicole cover Miyabi — '
                  + 'Bringer: Nangong / Miyabi / Nicole; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            { add: ['Nangong', 'Yuzuha'], joins: 'Promeia',
              why: 'Nangong/Yuzuha wheelchair for Miyabi — '
                  + 'Bringer: Nangong / Miyabi / Yuzuha; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            { add: ['Nangong', 'Astra'], joins: 'Promeia',
              why: 'Nangong and Astra cover Miyabi — '
                  + 'Bringer: Nangong / Miyabi / Astra; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            { add: ['Lycaon', 'Soukaku'], joins: 'Promeia',
              why: 'Lycaon and Soukaku do not pull her either — '
                  + 'Bringer: Miyabi / Vivian / Nicole; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            // Rank-band ordering put a combination 21 points below the best total first. [SCORE-153]
            { add: ['Lycaon', 'Yuzuha'], joins: 'Promeia',
              why: 'Yuzuha covers Miyabi — '
                  + 'Bringer: Miyabi / Vivian / Yuzuha; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            { add: ['Nangong', 'Yuzuha', 'Lycaon', 'Soukaku', 'Astra', 'Zhao'], joins: 'Promeia',
              why: 'every support available — '
                  + 'Bringer: Nangong / Miyabi / Yuzuha; '
                  + 'Butcher: Promeia / Remielle / Velina; '
                  + 'Priest: Dialyn / Yixuan / Lucia' }
        ]
    });
});

// TEST 3: Sunna across archetypes — Ye Shunguang's stunless line on Thrall against
// Nangong/Miyabi on Bringer (Sunna joins Miyabi through Nangong's faction). She belongs to
// YSG, whose alternatives without her are worse, unless Dialyn gives YSG a stunner line and
// Miyabi has no support of her own.
// Deliberately leaves out the STARTERS: with Nicole, Miyabi always has a support and the reverse
// case cannot occur. Owner: keep it so one test shows a contention resolving both ways; TEST 2
// shows the realistic case with starters.
await runTest(3, 'Sunna stays with Ye Shunguang over Nangong/Miyabi unless Dialyn covers Thrall', () => {
    assertContention({
        bossFilter: 'Thrall,Bringer,Priest',
        contended: 'Sunna',
        carries: ['Ye Shunguang', 'Miyabi'],
        core: ['Ye Shunguang', 'Sunna', 'Nangong', 'Miyabi', 'Yixuan', 'Lucia', 'Pan Yinhu'],
        parts: [
            { add: ['Zhao', 'Yuzuha'], joins: 'Ye Shunguang',
              why: 'Yuzuha covers Miyabi — '
                  + 'Thrall: Ye Shunguang / Zhao / Sunna; '
                  + 'Bringer: Nangong / Miyabi / Yuzuha; '
                  + 'Priest: Yixuan / Pan Yinhu / Lucia' },
            { add: ['Astra', 'Yuzuha'], joins: 'Ye Shunguang',
              why: 'Yuzuha covers Miyabi — '
                  + 'Thrall: Ye Shunguang / Astra / Sunna; '
                  + 'Bringer: Nangong / Miyabi / Yuzuha; '
                  + 'Priest: Yixuan / Pan Yinhu / Lucia' },
            { add: ['Astra', 'Zhao'], joins: 'Ye Shunguang',
              why: 'Astra covers Miyabi — '
                  + 'Thrall: Ye Shunguang / Zhao / Sunna; '
                  + 'Bringer: Nangong / Miyabi / Astra; '
                  + 'Priest: Yixuan / Pan Yinhu / Lucia' },
            // The reverse: Dialyn/YSG/Zhao covers Thrall, and Miyabi has nothing but Sunna.
            { add: ['Zhao', 'Dialyn'], joins: 'Miyabi',
              why: 'Dialyn covers Thrall and Miyabi has no other support — '
                  + 'Thrall: Dialyn / Ye Shunguang / Zhao; '
                  + 'Bringer: Nangong / Miyabi / Sunna; '
                  + 'Priest: Yixuan / Pan Yinhu / Lucia' },
            // One-unit levers back: a Miyabi support sends Dialyn to Priest and Sunna to YSG.
            { add: ['Zhao', 'Dialyn', 'Yuzuha'], joins: 'Ye Shunguang',
              why: 'Yuzuha covers Miyabi, so Dialyn goes to Yixuan — '
                  + 'Thrall: Ye Shunguang / Zhao / Sunna; '
                  + 'Bringer: Nangong / Miyabi / Yuzuha; '
                  + 'Priest: Dialyn / Yixuan / Lucia' },
            { add: ['Zhao', 'Dialyn', 'Astra'], joins: 'Ye Shunguang',
              why: 'Astra covers Miyabi, so Dialyn goes to Yixuan — '
                  + 'Thrall: Ye Shunguang / Zhao / Sunna; '
                  + 'Bringer: Nangong / Miyabi / Astra; '
                  + 'Priest: Dialyn / Yixuan / Lucia' }
        ]
    });
});

// TEST 4: Velina and Remielle across three anomaly carries — Promeia on Scorched Horizon, Phoenix
// on Blasphemer and Aria on Discordant Solo. Each carry's best team there is Carry/Remielle/Velina.
// Remielle always goes to Phoenix; the contention is Velina, between Phoenix and Aria. Nangong
// keeps the duo together on Phoenix (she goes to Aria instead). Without her, Velina goes to Aria
// whenever Phoenix has another partner for Remielle: Burnice or Alice in Velina's place, or
// Vivian once Lycaon gives Promeia a stunner. Vivian is in the core so Promeia always has a legal
// anomaly partner; without her thin rosters test join legality, not contention.
await runTest(4, 'Remielle goes to Phoenix; Velina joins her unless Phoenix has a substitute and Aria lacks Nangong', () => {
    assertContention({
        bossFilter: 'Horizon,Blasphemer,Discordant',
        contended: ['Velina', 'Remielle'],
        carries: ['Promeia', 'Phoenix', 'Aria'],
        homes: { Promeia: 'Horizon', Phoenix: 'Blasphemer', Aria: 'Discordant' },
        core: [...STARTERS, 'Promeia', 'Phoenix', 'Aria', 'Velina', 'Remielle', 'Vivian'],
        parts: [
            // Duo together on Phoenix.
            { add: ['Yuzuha', 'Astra'], joins: { Velina: 'Phoenix', Remielle: 'Phoenix' },
              why: 'no substitute for Velina on Phoenix — '
                  + 'Horizon: Promeia / Vivian / Yuzuha; '
                  + 'Blasphemer: Phoenix / Remielle / Velina; '
                  + 'Discordant: Aria / Astra / Nicole' },
            { add: ['Nangong', 'Yuzuha'], joins: { Velina: 'Phoenix', Remielle: 'Phoenix' },
              why: 'Nangong goes to Aria — '
                  + 'Horizon: Promeia / Vivian / Nicole; '
                  + 'Blasphemer: Phoenix / Remielle / Velina; '
                  + 'Discordant: Nangong / Aria / Yuzuha' },
            { add: ['Yuzuha', 'Astra', 'Zhao', 'Nangong', 'Burnice', 'Sunna', 'Soukaku', 'Lycaon', 'Alice'], joins: { Velina: 'Phoenix', Remielle: 'Phoenix' },
              why: 'every support; Aria takes Nangong/Sunna — '
                  + 'Horizon: Promeia / Vivian / Yuzuha; '
                  + 'Blasphemer: Phoenix / Remielle / Velina; '
                  + 'Discordant: Nangong / Aria / Sunna' },
            // Velina splits off to Aria.
            { add: ['Burnice', 'Yuzuha'], joins: { Velina: 'Aria', Remielle: 'Phoenix' },
              why: 'Burnice replaces Velina on Phoenix — '
                  + 'Horizon: Promeia / Vivian / Nicole; '
                  + 'Blasphemer: Burnice / Phoenix / Remielle; '
                  + 'Discordant: Aria / Velina / Yuzuha' },
            { add: ['Burnice', 'Yuzuha', 'Astra'], joins: { Velina: 'Aria', Remielle: 'Phoenix' },
              why: 'Burnice replaces Velina on Phoenix — '
                  + 'Horizon: Promeia / Vivian / Astra; '
                  + 'Blasphemer: Burnice / Phoenix / Remielle; '
                  + 'Discordant: Aria / Velina / Yuzuha' },
            { add: ['Alice', 'Yuzuha'], joins: { Velina: 'Aria', Remielle: 'Phoenix' },
              why: 'Alice replaces Velina on Phoenix — '
                  + 'Horizon: Promeia / Vivian / Nicole; '
                  + 'Blasphemer: Alice / Phoenix / Remielle; ' //This has less to do with Phoenix and more to do with Alice's free assaults for Remielle
                  + 'Discordant: Aria / Velina / Yuzuha' },
            { add: ['Lycaon', 'Yuzuha', 'Astra'], joins: { Velina: 'Aria', Remielle: 'Phoenix' },
              why: 'Lycaon frees Vivian for Phoenix — '
                  + 'Horizon: Lycaon / Promeia / Astra; '
                  + 'Blasphemer: Phoenix / Remielle / Vivian; '
                  + 'Discordant: Aria / Velina / Yuzuha' },
            { add: ['Yuzuha', 'Astra', 'Zhao', 'Burnice', 'Sunna', 'Soukaku', 'Lycaon', 'Alice'], joins: { Velina: 'Aria', Remielle: 'Phoenix' },
              why: 'every support but Nangong — '
                  + 'Horizon: Promeia / Vivian / Yuzuha; '
                  + 'Blasphemer: Burnice / Phoenix / Remielle; '
                  + 'Discordant: Aria / Velina / Zhao' },  //Zhao over Astra specifically against Vesper because Vesper is uniquely weak to veils.
            // One-unit levers back: Nangong on Aria keeps the duo together.
            { add: ['Burnice', 'Nangong', 'Yuzuha'], joins: { Velina: 'Phoenix', Remielle: 'Phoenix' },
              why: 'Nangong goes to Aria — '
                  + 'Horizon: Promeia / Vivian / Nicole; '
                  + 'Blasphemer: Phoenix / Remielle / Velina; '
                  + 'Discordant: Nangong / Aria / Yuzuha' },
            { add: ['Lycaon', 'Nangong', 'Yuzuha'], joins: { Velina: 'Phoenix', Remielle: 'Phoenix' },
              why: 'Nangong goes to Aria — '
                  + 'Horizon: Promeia / Vivian / Nicole; '
                  + 'Blasphemer: Phoenix / Remielle / Velina; '
                  + 'Discordant: Nangong / Aria / Yuzuha' }
        ]
    });
});

// TEST 8: Norma between Starlight Billy (Thrall) and Evelyn (Pompey). Off fire-weak bosses Norma may
// lead Dialyn for Starlight Billy only inside one rank band (owner, 2026-11-17), so her lead there
// is free to give up: with Dialyn owned, Norma goes to fire-weak Pompey, where she clearly beats any
// other stunner for Evelyn. The reverse: with no Dialyn, Lighter covers Evelyn and Norma takes
// Starlight Billy. Rankings TEST 61 pins the band itself. Numbered after the solver rules (5-7)
// because it was added later.
await runTest(8, 'Norma goes to Evelyn when Dialyn can take Starlight Billy, and stays with him otherwise', () => {
    assertContention({
        bossFilter: 'Thrall,Pompey,Bringer',
        contended: 'Norma',
        carries: ['Starlight Billy', 'Evelyn'],
        homes: { 'Starlight Billy': 'Thrall', Evelyn: 'Pompey' },
        core: [...STARTERS, 'Starlight Billy', 'Lucia', 'Evelyn', 'Norma', 'Promeia', 'Remielle', 'Velina'],
        parts: [
            { add: ['Dialyn', 'Astra'], joins: 'Evelyn',
              why: 'Dialyn is in Norma\'s rank band for Starlight Billy, so Norma goes where she is clearly best — '
                  + 'Thrall: Dialyn / Starlight Billy / Lucia; '
                  + 'Pompey: Norma / Evelyn / Astra; '
                  + 'Bringer: Promeia / Remielle / Velina' },
            { add: ['Lighter', 'Astra'], joins: 'Starlight Billy',
              why: 'no Dialyn, and Lighter covers Evelyn — '
                  + 'Thrall: Norma / Starlight Billy / Lucia; '
                  + 'Pompey: Lighter / Evelyn / Astra; '
                  + 'Bringer: Promeia / Remielle / Velina' }
        ]
    });
});

// TEST 9: Ju Fufu between Ye Shunguang (Nightmare) and Yixuan (Miasma Priest). Ju Fufu is the
// better partner for YSG than Astra, but Yixuan without a good rupture stunner needs her far more,
// and Astra is an acceptable backfill beside YSG and Sunna. So the solver should send Ju Fufu to
// Yixuan and play Astra with YSG. (Owner, 2026-11-18. It replaces an Astra/Trigger case that was not
// a valid contention: Trigger sits 3.4 bands under Astra beside YSG/Sunna on Nightmare.)
await runTest(9, 'Ju Fufu goes to Yixuan when he has no good rupture stunner; Ye Shunguang backfills with Astra', () => {
    assertContention({
        bossFilter: 'Nightmare,Priest,Bringer',
        contended: 'Ju Fufu',
        carries: ['Ye Shunguang', 'Yixuan'],
        homes: { 'Ye Shunguang': 'Nightmare', Yixuan: 'Priest' },
        core: [...STARTERS, 'Ye Shunguang', 'Sunna', 'Astra', 'Ju Fufu', 'Yixuan', 'Lucia', 'Promeia', 'Remielle', 'Velina'],
        parts: [
            { add: [], joins: 'Yixuan',
              why: 'Yixuan has no other good rupture stunner, and Astra backfills YSG — '
                  + 'Nightmare: Ye Shunguang / Astra / Sunna; '
                  + 'Priest: Ju Fufu / Yixuan / Lucia; '
                  + 'Bringer: Promeia / Remielle / Velina',
              check: (best, tag) => assert(assignmentFor(best, 'Nightmare')?.team.some(u => u.name === 'Astra'),
                  `${tag} Astra should backfill Ju Fufu beside Ye Shunguang — ${describe(best)}`) }
        ]
    });
});

// Solver rules.

// TEST 5: epsilon-band rank equivalence.
await runTest(5, 'assignBandedRanks bands near-equal scores and separates real gaps', () => {
    assert(RANK_BAND_RATIO > 0 && RANK_BAND_FLOOR > 0, 'Band constants must be positive');

    // Floor dominates at low scores, ratio dominates at high scores.
    assert(rankBandEpsilon(10) === RANK_BAND_FLOOR,
        `At score 10 the floor should apply, got ${rankBandEpsilon(10)}`);
    assert(rankBandEpsilon(1000) === 1000 * RANK_BAND_RATIO,
        `At score 1000 the ratio should apply, got ${rankBandEpsilon(1000)}`);

    const eps = rankBandEpsilon(500);

    // Two teams a hair apart share a rank; a clearly worse one does not.
    const teams = [
        { score: 500 },
        { score: 500 - eps * 0.5 },
        { score: 500 - eps * 2 }
    ];
    assignBandedRanks(teams);
    assert(teams[0].rank === 1 && teams[1].rank === 1,
        `Scores within epsilon (${eps.toFixed(2)}) must share rank 1, got ${teams[0].rank}/${teams[1].rank}`);
    assert(teams[2].rank === 2,
        `A score beyond epsilon must open a new rank, got ${teams[2].rank}`);

    // Bands are measured from the band LEADER, not the previous entry, so a long
    // shallow gradient must not chain into one giant band.
    const gradient = [];
    for (let i = 0; i < 12; i++) gradient.push({ score: 500 - i * (eps * 0.4) });
    assignBandedRanks(gradient);
    assert(gradient[gradient.length - 1].rank > 1,
        'A long shallow gradient must not collapse into a single rank band');
    for (let i = 1; i < gradient.length; i++) {
        assert(gradient[i].rank >= gradient[i - 1].rank, 'Ranks must be non-decreasing down a sorted list');
    }
    assert(gradient[0].rank === 1, 'First entry must be rank 1');
});

// TEST 6: a noise-level score gap must not evict a strictly better allocation. The highest total
// wins; rank priority only breaks exact ties. [BUCK-03]
await runTest(6, 'A sub-epsilon rank step cannot evict the higher-total allocation', () => {
    // Boss A: the top two lines both consume scarce unit X, so avoiding X means taking the
    // 3rd-listed line — despite all three being within a point of each other.
    const bossA = [
        fakeEntry(['X', 'a1', 'a2'], 100),
        fakeEntry(['X', 'a3', 'a4'], 99.5),
        fakeEntry(['Y', 'a1', 'a2'], 99)
    ];
    // Boss B: X is worth a real 6 points here — well outside the band.
    const bossB = [
        fakeEntry(['X', 'b1', 'b2'], 100),
        fakeEntry(['Z', 'b1', 'b2'], 94)
    ];
    const bossC = [fakeEntry(['c1', 'c2', 'c3'], 50)];

    const combos = fakeSolve(bossA, bossB, bossC);
    assert(combos.length > 0, 'No combinations found');
    const best = combos[0];

    // Give X to boss B (99 + 100 + 50 = 249), not boss A (100 + 94 + 50 = 244).
    assert(bossOf(best, 'X') === 'B',
        `X should be allocated to boss B, got ${bossOf(best, 'X')} — ${describe(best)}`);
    assert(Math.abs(best.totalScore - 249) < 1e-6,
        `Best total should be 249, got ${best.totalScore} — ${describe(best)}`);

    // And the winner must genuinely be the highest total available.
    const maxTotal = Math.max(...combos.map(c => c.totalScore));
    assert(Math.abs(best.totalScore - maxTotal) < 1e-6,
        `Top combination (${best.totalScore}) is not the highest total available (${maxTotal})`);

    // All three of boss A's near-equal lines must have collapsed into one band.
    assert(bossA.every(t => t.rank === 1),
        `Boss A's three near-equal lines should share rank 1, got ${bossA.map(t => t.rank).join('/')}`);
});

// TEST 7: allocations must never share a unit across bosses.
await runTest(7, 'No unit is allocated to two bosses in the same combination', () => {
    const { combinations } = allocate(allUnits, allBosses, DIALYN_ROSTER, 'Aberrant,Thrall,Priest');
    assert(combinations.length > 0, 'No combinations found');
    for (const combo of combinations.slice(0, 25)) {
        const seen = new Set();
        for (const a of combo.assignments) {
            for (const u of a.team) {
                assert(!seen.has(u.id),
                    `Unit ${u.name} appears on two bosses — ${describe(combo)}`);
                seen.add(u.id);
            }
        }
        assert(seen.size === 9, `Expected 9 distinct units, got ${seen.size} — ${describe(combo)}`);
    }
});

// TEST 10: the search is exact, not a top-N cut. Boss A's 24 best lines all need X, which is worth
// far more on boss B, so the best allocation uses A's 25th line. A top-20 cut could not build it
// and returned a plan 97 points worse. [BUCK-04] (SCORE-159)
await runTest(10, 'The best allocation may use a team ranked below the 20th', () => {
    const bossA = [];
    for (let i = 0; i < 24; i++) bossA.push(fakeEntry(['X', `a${i}`, `b${i}`], 100 - i * 0.1));
    bossA.push(fakeEntry(['Y', 'p1', 'p2'], 97));
    const bossB = [fakeEntry(['X', 'q1', 'q2'], 200), fakeEntry(['Z', 'q3', 'q4'], 100)];
    const bossC = [fakeEntry(['c1', 'c2', 'c3'], 50)];
    const best = fakeSolve(bossA, bossB, bossC)[0];
    assert(best, 'No combinations found');
    assert(bossOf(best, 'X') === 'B', `X should go to boss B, got ${bossOf(best, 'X')} — ${describe(best)}`);
    assert(Math.abs(best.totalScore - 347) < 1e-6, `Best total should be 347 (A's 25th line), got ${best.totalScore} — ${describe(best)}`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
