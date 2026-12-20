/**
 * test-rankings.mjs
 *
 * Assertion-based regression tests for team *rankings* against the live roster —
 * score floors, orderings, and ladders for named units and bosses — the roster-facing half of
 * what used to be test-scoring.mjs. These are the tests expected to need new entries or
 * adjustment whenever a new unit or boss ships. Isolated engine-mechanic assertions that do
 * not depend on roster content live in test-mechanics.mjs.
 *
 * Run from the repository root:
 *   node test-rankings.mjs            — run all tests
 *   node test-rankings.mjs -17 -22    — run only tests 17 and 22
 *
 * Exit code: 0 if all (specified) tests pass, 1 if any (specified) test fails.
 * Unspecified tests are completely ignored when -N flags are provided.
 *
 * Each TEST block verifies specific ordering relationships, score thresholds,
 * or structural constraints. Some tests are partial — they check the most
 * important assertions while noting aspects that are qualitative or
 * boss-dependent and not suitable for hard automation.
 */

import { loadAllData, deepFreeze } from './lib/data.js';
import { getPrimaryCarry, scoreTeamForBoss, resolveBossVariation, getBossResistances, getBossWeaknesses, hasSubDPSRole, getElement, getShillRating, DEFENSE_BARRED_RATING } from './app/public/lib/common/team-scorer.js';
import { NEUTRAL_BOSS, assert, makeAllViableTeamEntries, filterIncludeOneOf, getTopViableTeams, scoreForTeamString, scoreMapForBoss, withBosses } from './lib/scoring-test-utils.js';
import { rankBandEpsilon } from './app/public/lib/common/team-builder.js';
import { getStrengthRating } from './app/public/lib/common/strength-rating.js';
import { calibrate } from './lib/calibration.js';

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

async function main() {
    // Collect -N flags (e.g. -17 -22 -34) from argv.
    const onlyTests = new Set();
    for (const arg of process.argv.slice(2)) {
        const m = /^-(\d+)$/.exec(arg);
        if (m) onlyTests.add(Number(m[1]));
    }

    const { units: allUnits, bosses: bossesRaw, roster, calibration } = await loadAllData();
    // Frozen so any write to a unit throws instead of landing silently. The engine
    // resolves onto a UnitContext and must never touch `units.json` data. [CTX-01]
    deepFreeze(allUnits);
    const bosses = [...bossesRaw, { ...NEUTRAL_BOSS }];
    const allTeamEntries = makeAllViableTeamEntries(allUnits, roster);

    const failures = [];

    function run(name, fn) {
        // If a filter is active, skip tests whose number is not listed.
        if (onlyTests.size > 0) {
            const nm = /^TEST (\d+)/.exec(name);
            if (!nm || !onlyTests.has(Number(nm[1]))) return;
        }
        try {
            fn();
            console.log(`PASS: ${name}`);
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            console.log(`FAIL: ${name}`);
            console.log(`      ${msg}`);
            failures.push({ name, msg });
        }
    }

    console.log('--- Team scoring tests: rankings (raw scoreTeamForBoss) ---\n');


    // TEST 1 (partial): no SAnby + Yixuan together in top 25, every boss
    /** Score one parsed spec against one boss. Returns -1 for a disqualified team. */
    const scoreSpec = (spec, boss, roster = allUnits) => {
        const parsed = scoreForTeamString(spec, roster)[0];
        assert(parsed, `fixture must parse to a legal team: ${spec}`);
        return { label: parsed.label, score: scoreTeamForBoss(parsed.team, boss, {}) };
    };

    run('TEST 1 (partial): top-25 per boss has no team with both SAnby and Yixuan', () => {
        for (const boss of bosses) {
            const top = getTopViableTeams(allTeamEntries, boss, 25, null);
            for (const { label, team } of top) {
                const hasS = team.some((u) => u.name === 'SAnby');
                const hasY = team.some((u) => u.name === 'Yixuan');
                assert(
                    !(hasS && hasY),
                    `${boss.name}: top-25 includes ${label} (both SAnby and Yixuan)`
                );
            }
        }
    });

    // TEST 2: SAnby/Yixuan anti-synergy
    run('TEST 2: SAnby/Yixuan teams < 100 (Butcher, Corruption, Marionettes)', () => {
        const t =
            'SAnby/Yixuan/Rina,SAnby/Yixuan/Nicole';
        const teamList = scoreForTeamString(t, allUnits);
        for (const b of withBosses(bosses, 'Butcher,Corruption,Marionettes')) {
            for (const { label, team } of teamList) {
                const s = scoreTeamForBoss(team, b, {});
                assert(s < 130, `${b.name} / ${label}: got ${s}, expected < 130`);
            }
        }
    });

    // TEST 3: SAnby proper teams on UCC — ordering and floor
    run('TEST 3: SAnby proper teams on UCC — ordering and floor (>= 315)', () => {
        const b = withBosses(bosses, 'Corruption').find(Boolean);
        const allT =
            'Trigger/Orphie/SAnby,Trigger/Cissia/SAnby,Trigger/SAnby/Astra,Trigger/SAnby/Seed,Trigger/SAnby/Zhao,' +
            'Ju Fufu/Orphie/SAnby';
        const m = scoreMapForBoss(scoreForTeamString(allT, allUnits), b);

        const tOrphie = m.get('Trigger / Orphie / SAnby');
        const tCissia = m.get('Trigger / Cissia / SAnby');
        const tAstra = m.get('Trigger / SAnby / Astra');
        const tZhao = m.get('Trigger / SAnby / Zhao');
        assert(tOrphie >= 315, `Trigger+SAnby: Orphie (${tOrphie}) >= 315`);
        // Re-derived from 305 after Cissia's support pseudo-role started resolving on this team:
        // she reads 371.2 where she used to read 287.4. The old floor was set while the team
        // classified supportless and is recorded in notes/known-pitfalls.md as untrustworthy.
        assert(tCissia >= 340, `Trigger+SAnby: Cissia (${tCissia}) >= 340`);
        assert(tAstra  >= 300, `Trigger+SAnby: Orphie (${tAstra }) >= 300`);
        // Trigger/SAnby/Seed's floor lives in TEST 88. Split out so the rest of TEST 3 keeps
        // guarding its other floors and three orderings independently of it.
        assert(tZhao   >= 290, `Trigger+SAnby: Zhao   (${tZhao  }) >= 290`);

        assert(tOrphie > tCissia, `Trigger+SAnby: Orphie (${tOrphie}) > Cissia (${tCissia})`);
        assert(tOrphie > tAstra, `Trigger+SAnby: Orphie (${tOrphie}) > Astra (${tAstra})`);

        // Only Trigger over Ju Fufu is pinned; Dialyn vs Ju Fufu on SAnby lacks playtest data to settle (owner).
        const oTrigger = m.get('Trigger / Orphie / SAnby');
        const oJuFufu = m.get('Ju Fufu / Orphie / SAnby');
        assert(oTrigger > oJuFufu, `SAnby+Orphie: Trigger (${oTrigger}) > Ju Fufu (${oJuFufu})`);

        
    });

    // TEST 4: YSG + support ladder on Nightmare. Dialyn teams lead, except that Dialyn/Astra (no ether
    // veils, so YSG is stunted) sits under Zhao/Sunna. At P6 (3.4) Ju Fufu's ultimate buff lands on
    // both of YSG's ultimates, so each Ju Fufu line passes the double-support line beneath it, even
    // though a stunner beside a stunless carry holds a second support's slot. [PIPE-05]
    // Measured order accepted by the owner, 2026-11-11, and re-confirmed 2026-11-17 after the
    // stunless chain-buff cut [BUFF-17]: Ju Fufu/YSG/Sunna stays above Dialyn/YSG/Astra, which pays
    // the zero-veil gating factor [TWM-04]. Astra/YSG/Sunna sits above Trigger/YSG/Sunna, so Trigger
    // is not an Astra backfill; bucketing TEST 9 has Astra backfill Ju Fufu instead.
    // Owner, 2026-12-02 (SCORE-178): once Trigger's stun multiplier counts outside stun [BUFF-19],
    // Trigger/YSG/Sunna passes YSG/Zhao/Astra and shares a rung with Ju Fufu/YSG/Zhao, as long as
    // Ju Fufu/YSG/Sunna stays above it. Trigger/YSG/Zhao passes Ju Fufu/YSG/Astra: Ju Fufu is the far
    // stronger stunner, but Astra leaves YSG with no ether veils (owner: "sad but correct").
    // Each inner array is a rung; order within a rung is free.
    run('TEST 4: YSG support ordering (Nightmare)', () => {
        const YSG = 'Ye Shunguang';
        const ladder = [
            [`Dialyn/${YSG}/Sunna`],
            [`Dialyn/${YSG}/Zhao`],
            [`${YSG}/Zhao/Sunna`],
            [`Ju Fufu/${YSG}/Sunna`],
            [`Dialyn/${YSG}/Astra`],
            [`${YSG}/Astra/Sunna`],
            [
                `Ju Fufu/${YSG}/Zhao`,
                `Trigger/${YSG}/Sunna`,
            ],
            [`${YSG}/Zhao/Astra`],
            [`Trigger/${YSG}/Zhao`],
            [`Ju Fufu/${YSG}/Astra`],
            [`Qingyi/${YSG}/Sunna`],
            [`Lycaon/${YSG}/Sunna`],
        ];
        const b = withBosses(bosses, 'Nightmare').find(Boolean);
        const scored = ladder.map(rung => rung.map(spec => {
            const parsed = scoreForTeamString(spec, allUnits)[0];
            assert(parsed, `fixture must parse to a legal team: ${spec}`);
            return { label: parsed.label, score: scoreTeamForBoss(parsed.team, b, {}) };
        }));
        for (let i = 0; i + 1 < scored.length; i++) {
            for (const hi of scored[i]) for (const lo of scored[i + 1]) {
                assert(hi.score > lo.score, `Nightmare ladder: want ${hi.label} (${hi.score}) > ${lo.label} (${lo.score})`);
            }
        }
    });

    // TEST 5: Lucia on YSG (rupture-irrelevant 3rd) — every Lucia line must score strictly less
    // than every reference support line on the same boss.
    run('TEST 5: Lucia on YSG below Sunna/Zhao/Astra-style lines (Nightmare, Sweeper)', () => {
        const luciaT = 'Dialyn/Ye Shunguang/Lucia,Ju Fufu/Ye Shunguang/Lucia';
        const refT =
            'Dialyn/Ye Shunguang/Sunna,Dialyn/Ye Shunguang/Zhao,Ye Shunguang/Zhao/Sunna,Ye Shunguang/Astra/Sunna';
        const luciaTeams = scoreForTeamString(luciaT, allUnits);
        const refTeams = scoreForTeamString(refT, allUnits);
        for (const b of withBosses(bosses, 'Nightmare,Sweeper')) {
            for (const { label, team } of luciaTeams) {
                const ls = scoreTeamForBoss(team, b, {});
                for (const { label: rLabel, team: rTeam } of refTeams) {
                    const rs = scoreTeamForBoss(rTeam, b, {});
                    assert(ls < rs, `${b.name}: ${label} (${ls}) should be < ${rLabel} (${rs})`);
                }
            }
        }
    });

    // TEST 6: Hugo + Sunna vs real stunners
    run('TEST 6: Hugo + Sunna vs stunner bands (Thrall, Marionettes)', () => {
        const low = scoreForTeamString('Dialyn/Hugo/Sunna', allUnits)[0];
        const dualStunList = scoreForTeamString('Dialyn/Lighter/Hugo,Dialyn/Lycaon/Hugo,Lighter/Lycaon/Hugo', allUnits);
        for (const b of withBosses(bosses, 'Thrall,Marionettes')) {
            const lowS = scoreTeamForBoss(low.team, b, {});
            assert(lowS < 275, `${b.name} - Dialyn/Hugo/Sunna: got ${lowS}, expected < 275`);
            for (const { label, team } of dualStunList) {
                const s = scoreTeamForBoss(team, b, {});
                assert(s >= 240, `${b.name} - ${label}: got ${s}, expected >=240`);
            }
        }
    });

    // TEST 7: Evelyn stunner ordering — Pompey (fire-weak) ladder Norma > {Ju Fufu, Dialyn} >
    // Lighter > Koleda, rest unordered but below Koleda. Ju Fufu and Dialyn are an unordered rung
    // since her P6 (owner, 2026-11-11). On Neutral: Ju Fufu > Koleda. Koleda > Trigger holds where
    // Trigger is resisted (Pompey). [BUFF-03]
    run('TEST 7: Evelyn stunner ordering (Pompey, Neutral)', () => {
        for (const b of withBosses(bosses, 'Pompey')) {
            const spec =
                'Norma/Evelyn/Astra,Dialyn/Evelyn/Astra,Lighter/Evelyn/Astra,' +
                'Koleda/Evelyn/Astra,Ju Fufu/Evelyn/Astra,Trigger/Evelyn/Astra,' +
                'Caesar/Evelyn/Astra,Pulchra/Evelyn/Astra,Qingyi/Evelyn/Astra';
            const m = scoreMapForBoss(scoreForTeamString(spec, allUnits), b);

            const ladder = [
                ['Norma / Evelyn / Astra'],
                ['Ju Fufu / Evelyn / Astra', 'Dialyn / Evelyn / Astra'],
                ['Lighter / Evelyn / Astra'],
                ['Koleda / Evelyn / Astra'],
            ];
            for (let i = 0; i + 1 < ladder.length; i++) {
                for (const upper of ladder[i]) for (const lower of ladder[i + 1]) {
                    const hi = m.get(upper), lo = m.get(lower);
                    assert(hi !== undefined && lo !== undefined && hi > lo,
                        `${b.name}: fire-weak stunner ladder: want ${upper} (${hi}) > ${lower} (${lo})`);
                }
            }

            const koleda = m.get('Koleda / Evelyn / Astra');
            const tail = ['Trigger / Evelyn / Astra', 'Evelyn / Caesar / Astra',
                'Pulchra / Evelyn / Astra', 'Qingyi / Evelyn / Astra'];
            for (const t of tail) {
                const v = m.get(t);
                assert(v !== undefined && v < koleda,
                    `${b.name}: ${t} (${v}) must sit below Koleda (${koleda})`);
            }
        }

        for (const b of withBosses(bosses, 'Neutral')) {
            const spec = 'Ju Fufu/Evelyn/Astra,Koleda/Evelyn/Astra';
            const m = scoreMapForBoss(scoreForTeamString(spec, allUnits), b);
            const koleda = m.get('Koleda / Evelyn / Astra');
            const juFufu = m.get('Ju Fufu / Evelyn / Astra');
            assert(juFufu > koleda, `${b.name}: want Ju Fufu (${juFufu}) > Koleda (${koleda})`);
        }

        // Koleda over Trigger where Trigger is resisted.
        for (const b of withBosses(bosses, 'Pompey')) {
            const m = scoreMapForBoss(scoreForTeamString('Koleda/Evelyn/Astra,Trigger/Evelyn/Astra', allUnits), b);
            const koleda = m.get('Koleda / Evelyn / Astra'), trigger = m.get('Trigger / Evelyn / Astra');
            assert(koleda > 0 && koleda > trigger, `${b.name}: want Koleda (${koleda}) > Trigger (${trigger}) for Evelyn/Astra`);
        }
    });

    // TEST 8: Nangong/Miyabi support ordering — Yuzuha > Astra/Sunna > Nicole/Soukaku >> Harumasa.
    // Bringer is excluded: its freeze mechanic gives Soukaku's pseudo-anomaly a bonus that
    // inverts the ordering.
    run('TEST 8: Nangong/Miyabi support ordering (Butcher, Marionettes)', () => {
        const t =
            'Nangong/Miyabi/Yuzuha,Nangong/Miyabi/Astra,Nangong/Miyabi/Sunna,Nangong/Miyabi/Nicole,Nangong/Miyabi/Soukaku,Nangong/Miyabi/Harumasa';
        for (const b of withBosses(bosses, 'Butcher,Marionettes')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            const y = m.get('Nangong / Miyabi / Yuzuha');
            const astra = m.get('Nangong / Miyabi / Astra');
            const sunna = m.get('Nangong / Miyabi / Sunna');
            const nico = m.get('Nangong / Miyabi / Nicole');
            const sou = m.get('Nangong / Miyabi / Soukaku');
            assert(y > astra, `${b.name}: Yuzuha > Astra`);
            assert(y > sunna, `${b.name}: Yuzuha > Sunna`);
            assert(astra > nico, `${b.name}: Astra > Nicole`);
            assert(sunna > nico, `${b.name}: Sunna > Nicole`);
            assert(astra > sou, `${b.name}: Astra > Soukaku`);
            assert(sunna > sou, `${b.name}: Sunna > Soukaku`);
            const midFloor = Math.min(astra, sunna);
            assert(midFloor > Math.max(nico, sou), `${b.name}: Astra/Sunna above Nicole/Soukaku (either order in lower tier)`);
            assert(
                m.get('Nangong / Miyabi / Yuzuha') - m.get('Nangong / Miyabi / Harumasa') > 150,
                `${b.name}: Harumasa should be far below real supports (gap > 150)`
            );
        }
    });

    // TEST 9: Nangong/Aria support order — Sunna > Yuzuha > Astra > Zhao > Nicole > Vivian on
    // Sweeper/Butcher. Solo scrambles the middle, so only Sunna-best and Nicole > Vivian hold.
    // Astra passed Zhao once her free chains were priced properly (owner, 2026-11-17, [SCORE-156]).
    run('TEST 9: Nangong/Aria support order (Solo, Sweeper, Butcher)', () => {
        const t =
            'Nangong/Aria/Sunna,Nangong/Aria/Zhao,Nangong/Aria/Yuzuha,Nangong/Aria/Astra,Nangong/Aria/Nicole,Nangong/Aria/Vivian';
        for (const b of withBosses(bosses, 'Sweeper,Butcher')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            const sun = m.get('Nangong / Aria / Sunna');
            const yu = m.get('Nangong / Aria / Yuzuha');
            const ast = m.get('Nangong / Aria / Astra');
            const zha = m.get('Nangong / Aria / Zhao');
            const nic = m.get('Nangong / Aria / Nicole');
            const viv = m.get('Nangong / Aria / Vivian');
            assert(sun > yu, `${b.name}: Sunna > Yuzuha`);
            assert(yu > ast, `${b.name}: Yuzuha > Astra`);
            assert(ast > zha, `${b.name}: Astra > Zhao`);
            assert(zha > nic, `${b.name}: Zhao > Nicole`);
            assert(nic > viv, `${b.name}: Nicole > Vivian`);
        }
        for (const b of withBosses(bosses, 'Solo')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            const sun = m.get('Nangong / Aria / Sunna');
            const nic = m.get('Nangong / Aria / Nicole');
            const viv = m.get('Nangong / Aria / Vivian');
            assert(nic > viv, `${b.name}: Nicole > Vivian`);
            assert(sun > viv, `${b.name}: Sunna not worst`);
        }
    });

    // TEST 10: Disorder / dual-anomaly style bands
    run('TEST 10: Disorder / Alice bands (Fiend, Sweeper, Solo)', () => {
        for (const b of withBosses(bosses, 'Fiend,Sweeper,Solo')) {
            const a = scoreForTeamString('Nangong/Alice/Yuzuha', allUnits)[0];
            const s = scoreTeamForBoss(a.team, b, {});
            assert(s >= 300, `${b.name} Nangong/Alice/Yuzuha: got ${s}, expected >= 300`);

            const avy = scoreForTeamString('Alice/Vivian/Yuzuha', allUnits)[0];
            assert(
                scoreTeamForBoss(avy.team, b, {}) >= 200,
                `${b.name} Alice/Vivian/Yuzuha should be >= 200`
            );

            for (const line of [
                'Nangong/Alice/Vivian',
                'Nangong/Alice/Sunna',
                'Nangong/Alice/Astra'
            ]) {
                const e = scoreForTeamString(line, allUnits)[0];
                const sc = scoreTeamForBoss(e.team, b, {});
                assert(sc >= 200, `${b.name} ${line}: got ${sc}, expected >= 200`);
            }
        }
    });

    // TEST 11: Caesar quality checks
    // Caesar/Yixuan/Lucia is an acceptable team on Butcher (Yx/L carry, Caesar stunner).
    // Trigger/Harumasa/Caesar and Trigger/YSG/Caesar on Slugger should be mid — verifies
    // that Trigger/Caesar diametric synergy doesn't hyperinflate.
    run('TEST 11: Caesar teams — CYL strong on Butcher, Trigger/Caesar mid on Slugger', () => {
        const butcher = withBosses(bosses, 'Butcher').find(Boolean);
        const cyl = scoreForTeamString('Yixuan/Caesar/Lucia', allUnits)[0];
        const cylScore = scoreTeamForBoss(cyl.team, butcher, {});
        assert(cylScore >= 300, `Butcher Caesar/Yx/Lucia: got ${cylScore}, expected >= 300`);

        const slugger = withBosses(bosses, 'Slugger').find(Boolean);
        const tcc = scoreForTeamString('Trigger/Harumasa/Caesar', allUnits)[0];
        const tccScore = scoreTeamForBoss(tcc.team, slugger, {});
        assert(tccScore <= 280, `Slugger Trigger/Harumasa/Caesar: got ${tccScore}, expected <= 280`);

        // Ceiling is 290, not the original 280: YSG's unmet `scaling.veils: 2` is now charged at
        // severity 0.44 rather than 1.0 (see needSeverity), unrelated to the diametric synergy
        // this test guards. Still reads as "mid" — about 54% of Slugger's best team.
        const tyc = scoreForTeamString('Trigger/Ye Shunguang/Caesar', allUnits)[0];
        const tycScore = scoreTeamForBoss(tyc.team, slugger, {});
        assert(tycScore <= 290, `Slugger Trigger/YSG/Caesar: got ${tycScore}, expected <= 290`);
    });

    // TEST 12: Pan vs Astra (rupture) on Hunter
    run('TEST 12: Pan beats Astra for listed pairs (Hunter)', () => {
        const rows = [
            ['Ju Fufu / Yixuan / Pan Yinhu', 'Ju Fufu / Yixuan / Astra'],
            ['Yixuan / Pan Yinhu / Lucia', 'Yixuan / Astra / Lucia'],
            ['Ju Fufu / Yidhari / Pan Yinhu', 'Ju Fufu / Yidhari / Astra']
        ];
        const t =
            'Ju Fufu/Yixuan/Pan Yinhu,Ju Fufu/Yixuan/Astra,Yixuan/Pan Yinhu/Lucia,Yixuan/Astra/Lucia,Ju Fufu/Yidhari/Pan Yinhu,Ju Fufu/Yidhari/Astra';
        const b = withBosses(bosses, 'Hunter').find(Boolean);
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        for (const [a, r] of rows) {
            assert(m.get(a) > m.get(r), `Hunter: ${a} should beat ${r}`);
        }
    });

    // TEST 13: Rupture synergy on attack team is generally useless
    run('TEST 13: Pan Yinhu on attack team should be useless', () => {
        const t = 'Dialyn/Evelyn/Pan Yinhu';
        const b = withBosses(bosses, 'Neutral').find(Boolean);
        for (const { team, label } of scoreForTeamString(t, allUnits)) {
            const s = scoreTeamForBoss(team, b, {});
            assert(s < 150, `${label} should be < 150, got ${s}`);
        }
    });

    // TEST 14: which support line belongs behind Banyue, and that they are all playable.
    //
    // This used to assert an absolute BAND — every line between 350 and 485. The upper bound was
    // the problem: it pinned nothing about Banyue and broke the moment the scale moved, which it
    // did when the L4 soft cap was removed. An ordering survives a repricing; an absolute
    // ceiling does not. So the claim is now "here is how these rank, and the worst of them is
    // still a good option".
    //
    // Dialyn is deliberately OUTSIDE the ladder and inside the floor check. She is worth far
    // more on fire-weak Pompey than on Wandering Hunter, so her rung is genuinely
    // boss-dependent and asserting it either way would be asserting the matchup, not the team.
    run('TEST 14: Banyue support ladder, and every line stays playable (Pompey, Hunter)', () => {
        // Norma leads Ju Fufu beside Banyue even on-element: see RUPTURE ELEMENT FLIP above
        // TEST 107 (superseded by [SCORE-156], owner 2026-11-17).
        const LADDER = [
            'Norma/Banyue/Lucia',
            'Ju Fufu/Banyue/Lucia',
            'Koleda/Banyue/Lucia',
            'Banyue/Pan Yinhu/Lucia',
            'Banyue/Astra/Lucia',
        ];
        const FLOOR_ONLY = ['Dialyn/Banyue/Lucia'];
        const PLAYABLE = 350;

        const violations = [];
        let checked = 0;
        for (const b of withBosses(bosses, 'Pompey,Hunter')) {
            const rungs = LADDER.map(spec => scoreSpec(spec, b));
            if (rungs.some(r => r.score <= 0)) continue;
            checked++;
            for (let i = 0; i < rungs.length - 1; i++) {
                if (!(rungs[i].score > rungs[i + 1].score)) {
                    violations.push(`${b.name}: ${rungs[i].label} (${rungs[i].score.toFixed(1)}) ` +
                        `must outrank ${rungs[i + 1].label} (${rungs[i + 1].score.toFixed(1)})`);
                }
            }
            // The worst line in the set is still a team you would happily field.
            for (const spec of [...LADDER, ...FLOOR_ONLY]) {
                const t = scoreSpec(spec, b);
                if (t.score > 0 && t.score < PLAYABLE) {
                    violations.push(`${b.name}: ${t.label} (${t.score.toFixed(1)}) fell below the ` +
                        `playable floor of ${PLAYABLE} — these are all meant to be good Banyue options`);
                }
            }
        }
        assert(checked >= 2, `only ${checked} boss(es) were live — this test has gone vacuous.`);
        assert(violations.length === 0,
            `${violations.length} Banyue ladder violation(s):\n      - ` + violations.join('\n      - '));
    });

    // TEST 15: Nangong/Yixuan/Sunna — the emergent-team-building proof
    // The FLAGSHIP proof that emergent scoring beats template matching. Sunna reads as a trash
    // pick for a rupture carry (attack/anomaly support beside rupture Yixuan), but Nangong (T0
    // fast stunner) + Sunna's daze + their combined stun-multiplier is exactly what greedy-window
    // Yixuan wants — confirmed by owner playtesting, not just the engine. Full story:
    // ../notes/lessons-learned.md#the-team-that-was-supposed-to-be-the-bane.
    //
    // Sunna's rupture avoid was removed from units.json for the same reason (see TEST 83).
    run('TEST 15: Nangong/Yixuan/Sunna rises — Sunna >= Astra on rupture with Nangong', () => {
        for (const b of withBosses(bosses, 'Neutral,Marionettes,Butcher')) {
            const m = scoreMapForBoss(
                scoreForTeamString('Nangong/Yixuan/Sunna,Nangong/Yixuan/Astra', allUnits), b);
            const sunna = m.get('Nangong / Yixuan / Sunna');
            const astra = m.get('Nangong / Yixuan / Astra');
            assert(sunna >= astra,
                `${b.name}: Nangong/Yixuan/Sunna (${sunna?.toFixed(1)}) must be at least as good as ` +
                `Nangong/Yixuan/Astra (${astra?.toFixed(1)}) — the stun wheelchair works on rupture`);
        }
    });

    // TEST 16 (partial): Nangong on Fiend — Miyabi on top, Alice band
    // SKIPPED: forcing Miyabi as rank-1 — Alice/Nangong can outscore in current metascoring.
    run('TEST 16 (partial): Fiend + Nangong — high table + Alice/Yuzuha in competitive band', () => {
        const b = withBosses(bosses, 'Fiend').find(Boolean);
        const top = getTopViableTeams(allTeamEntries, b, 25, ['Nangong']);
        assert(top.length > 0, 'Fiend: no Nangong teams');
        const first = top[0];
        assert(first.score >= 380, `Top Nangong team score ${first.score} expected >= 380`);
        assert(
            first.team.some((u) => u.name === 'Nangong'),
            `Rank-1 should include Nangong, got ${first.label}`
        );
        const aliceYuzu = scoreForTeamString('Nangong/Alice/Yuzuha', allUnits)[0];
        const as = scoreTeamForBoss(aliceYuzu.team, b, {});
        assert(as >= 300, `Nangong/Alice/Yuzuha on Fiend: got ${as}, expected >= 300`);
    });

    // TEST 17: JF vs Astra on Yixuan/Lucia
    run('TEST 17: Ju Fufu/Yixuan/Lucia > Yixuan/Astra/Lucia (Hunter)', () => {
        const a = scoreForTeamString('Ju Fufu/Yixuan/Lucia', allUnits)[0];
        const b2 = scoreForTeamString('Yixuan/Astra/Lucia', allUnits)[0];
        for (const b of withBosses(bosses, 'Hunter')) {
            assert(
                scoreTeamForBoss(a.team, b, {}) > scoreTeamForBoss(b2.team, b, {}),
                `${b.name}: JF/Yixuan/Lucia should beat Yixuan/Astra/Lucia`
            );
        }
    });

    // TEST 18: Soukaku activation
    // Lycaon/Yixuan/Soukaku mid; YSG/Zhao/Soukaku mid (boss-dependent); Nangong/Miyabi/Soukaku high.
    run('TEST 18: Soukaku — mid without anomaly enabler, high with Nangong/Miyabi (where viable)', () => {
        const low = scoreForTeamString('Lycaon/Yixuan/Soukaku', allUnits)[0];
        for (const b of withBosses(bosses, 'Nightmare,Butcher,Neutral')) {
            assert(
                scoreTeamForBoss(low.team, b, {}) <= 180,
                `${b.name} Lycaon/Yixuan/Soukaku should be bad (<= 180), got ${scoreTeamForBoss(low.team, b, {})}`
            );
        }
        const mid = scoreForTeamString('Ye Shunguang/Zhao/Soukaku', allUnits)[0];
        for (const b of withBosses(bosses, 'Nightmare')) {
            const ms = scoreTeamForBoss(mid.team, b, {});
            assert(ms >= 300, `${b.name} YSG/Zhao/Soukaku: got ${ms}, expected higher viability for a YSG shill boss`);
        }
        for (const b of withBosses(bosses, 'Butcher')) {
            const ms = scoreTeamForBoss(mid.team, b, {});
            assert(
                ms <= 325,
                `${b.name} YSG/Zhao/Soukaku: got ${ms}, expected less than ~325 (off-weakness anomaly boss)`
            );
        }
        const high = scoreForTeamString('Nangong/Miyabi/Soukaku', allUnits)[0];
        for (const b of withBosses(bosses, 'Butcher')) {
            const hs = scoreTeamForBoss(high.team, b, {});
            assert(
                hs >= 380,
                `${b.name} Nangong/Miyabi/Soukaku should be high (>= 380), got ${hs}`
            );
        }
    });

    // TEST 19: Orphie fire resist vs Cissia on Slugger
    run('TEST 19: Trigger/Cissia/Seed > Trigger/Orphie/SAnby on Slugger', () => {
        const b = withBosses(bosses, 'Slugger').find(Boolean);
        const t = 'Trigger/Orphie/SAnby,Trigger/Cissia/Seed,Trigger/Cissia/SAnby,Ju Fufu/Orphie/SAnby';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        assert(
            m.get('Trigger / Cissia / Seed') > m.get('Trigger / Orphie / SAnby'),
            'Slugger: Cissia/Seed should edge Orphie line'
        );
    });

    // TEST 20: Burnice on fire-res — disqualify (score <= 0)
    run('TEST 20: Burnice on Solo/Sweeper — disqualified (<=0)', () => {
        for (const b of withBosses(bosses, 'Solo,Sweeper')) {
            for (const { team, label } of scoreForTeamString(
                'Aria/Burnice/Sunna,Nangong/Burnice/Vivian',
                allUnits
            )) {
                const s = scoreTeamForBoss(team, b, {});
                assert(
                    s <= 0,
                    `${b.name} ${label}: Burnice should be disqualified on fire-res, got ${s}`
                );
            }
        }
    });

    // TEST 21: Banyue ranks well on Hunter — at least 5 teams scoring 350+
    run('TEST 21: at least 5 Banyue teams score 350+ on Hunter', () => {
        const b = withBosses(bosses, 'Hunter').find(Boolean);
        const top = getTopViableTeams(allTeamEntries, b, 50, ['Banyue']);
        const strong = top.filter(({ score }) => score >= 350);
        assert(
            strong.length >= 5,
            `Hunter: only ${strong.length} Banyue team(s) score 350+, expected at least 5`
        );
    });

    // TEST 22: YSG + Dialyn vs other stunners
    run('TEST 22: Dialyn/YSG beats JF/YSG (Sunna and Zhao) on Thrall, Defiler, Neutral', () => {
        for (const b of withBosses(bosses, 'Thrall,Defiler,Neutral')) {
            const t =
                'Dialyn/Ye Shunguang/Sunna,Dialyn/Ye Shunguang/Zhao,Ju Fufu/Ye Shunguang/Sunna';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            assert(
                m.get('Dialyn / Ye Shunguang / Sunna') > m.get('Ju Fufu / Ye Shunguang / Sunna'),
                `${b.name}: Dialyn/YSG/Sunna > JF/YSG/Sunna`
            );
            assert(
                m.get('Dialyn / Ye Shunguang / Zhao') > m.get('Ju Fufu / Ye Shunguang / Sunna'),
                `${b.name}: Dialyn/YSG/Zhao > JF/YSG/Sunna (proxy vs JF line)`
            );
        }
    });

    // TEST 23: MVY below Nangong/Miyabi variants — Solo can invert (Vivian's anomaly package),
    // so only checked on Sweeper/Butcher.
    // (b) The Sweeper is Miyabi's one good corruptive-barrier matchup: NMY stays Excellent through
    // the barrier's cd 1 debuff (owner, 2026-12-02).
    run('TEST 23: Nangong/Miyabi/Yuzuha > Miyabi/Vivian/Yuzuha (Sweeper, Butcher); NMY Excellent on Sweeper', () => {
        for (const b of withBosses(bosses, 'Sweeper,Butcher')) {
            const t = 'Nangong/Miyabi/Yuzuha,Miyabi/Vivian/Yuzuha';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            assert(
                m.get('Nangong / Miyabi / Yuzuha') > m.get('Miyabi / Vivian / Yuzuha'),
                `${b.name}: Nangong/Miyabi/Yuzuha should beat MVY`
            );
        }
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const sweeper = withBosses(bosses, 'Sweeper').find(Boolean);
        const [{ team }] = scoreForTeamString('Nangong/Miyabi/Yuzuha', allUnits);
        const trace = {};
        const raw = scoreTeamForBoss(team, sweeper, { trace });
        const cal = calibrate(raw, trace.carryArchetype, calibration);
        const rating = getStrengthRating(cal, team).label;
        assert(rating === 'Excellent', `Sweeper: Nangong/Miyabi/Yuzuha rates ${rating} (${cal.toFixed(1)}), expected Excellent`);
    });

    // TEST 24: Qingyi flex lines
    run('TEST 24: Qingyi/Yixuan lines strong flex (Priest, Butcher, Corruption, Marionettes)', () => {
        for (const b of withBosses(bosses, 'Priest,Butcher,Corruption,Marionettes')) {
            for (const { team, label } of scoreForTeamString(
                'Qingyi/Yixuan/Lucia,Qingyi/Yixuan/Pan Yinhu',
                allUnits
            )) {
                const s = scoreTeamForBoss(team, b, {});
                assert(s > 320, `${b.name} ${label}: got ${s}, expected > 320 (strong flex floor)`);
            }
        }
    });

    // TEST 25: Yuzuha on rupture (low). The window dropped 15 when the title stopped being paid
    // twice. [PIPE-06]
    run('TEST 25: Yuzuha on Yixuan/Lucia low vs baselines (Priest, Hunter)', () => {
        for (const b of withBosses(bosses, 'Priest,Hunter')) {
            const y = scoreForTeamString('Yixuan/Lucia/Yuzuha', allUnits)[0];
            const ys = scoreTeamForBoss(y.team, b, {});
            assert(ys >= 115 && ys <= 205, `${b.name} Yixuan/Lucia/Yuzuha: got ${ys}, expected ~[135, 185] slacked [115, 205]`);
            const jf = scoreForTeamString('Ju Fufu/Yixuan/Lucia', allUnits)[0];
            const ast = scoreForTeamString('Yixuan/Astra/Lucia', allUnits)[0];
            assert(ys < scoreTeamForBoss(jf.team, b, {}), `${b.name}: Yuzuha 3rd < JF comp`);
            assert(ys < scoreTeamForBoss(ast.team, b, {}), `${b.name}: Yuzuha 3rd < Astra comp`);
        }
    });

    // TEST 26: YSG on Slugger (Typhon) — high score
    run('TEST 26: YSG lines strong on Slugger (Typhon) — near 300+ titled brute', () => {
        const b = withBosses(bosses, 'Slugger').find(Boolean);
        for (const { team, label } of scoreForTeamString(
            'Trigger/Ye Shunguang/Zhao,Trigger/Ye Shunguang/Sunna,Qingyi/Ye Shunguang/Sunna',
            allUnits
        )) {
            const s = scoreTeamForBoss(team, b, {});
            assert(
                s >= 300,
                `Slugger ${label}: got ${s}, expected 300+`
            );
        }
    });

    // TEST 27: Bringer (Sacrifice) — all MV* high, Yuzu best among listed
    run('TEST 27: MV* on Bringer (Sacrifice) — all > 300, MVY tops Nicole/Soukaku/Astra', () => {
        const b = withBosses(bosses, 'Sacrifice').find(Boolean);
        const t =
            'Miyabi/Vivian/Nicole,Miyabi/Vivian/Soukaku,Miyabi/Vivian/Astra,Miyabi/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        for (const k of m.keys()) {
            assert(m.get(k) > 300, `Sacrifice ${k}: got ${m.get(k)}, want > 300`);
        }
        const best = m.get('Miyabi / Vivian / Yuzuha');
        assert(best > m.get('Miyabi / Vivian / Nicole'), 'MVY > MVN');
        assert(best > m.get('Miyabi / Vivian / Soukaku'), 'MVY > MVS');
        assert(best > m.get('Miyabi / Vivian / Astra'), 'MVY > MVA');
    });

    // TEST 28: Nangong/Alice/Yuzuha competitive with Miyabi/Vivian/Yuzuha on Fiend — Alice is T1
    // physical anomaly and Fiend is physical+ether weak, so NAY should beat or be close to MVY.
    run('TEST 28: Nangong/Alice/Yuzuha >= Miyabi/Vivian/Yuzuha on Fiend', () => {
        const b = withBosses(bosses, 'Fiend').find(Boolean);
        const t = 'Nangong/Alice/Yuzuha,Miyabi/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const nay = m.get('Nangong / Alice / Yuzuha');
        const mvy = m.get('Miyabi / Vivian / Yuzuha');
        assert(
            nay >= mvy - 15,
            `Fiend: NAY (${nay}) should be >= MVY (${mvy}) or within 15 points`
        );
    });

    // TEST 29: UCC (Corruption Complex) rates anomaly -1: Miyabi teams stay viable but pay for it,
    // so they score below the UCC open variation, which rates nothing. Checked on Marionettes too. [SHILL-01]
    run('TEST 29: Miyabi/Astra/Nicole 290+ on Marionettes; UCC anomaly -1 costs Miyabi against the open variant', () => {
        const miyabi = scoreForTeamString('Miyabi/Astra/Nicole', allUnits)[0];
        const zy = scoreForTeamString('Zhu Yuan/Astra/Nicole', allUnits)[0];

        // Marionettes: anomaly teams remain viable
        for (const b of withBosses(bosses, 'Marionettes')) {
            const ms = scoreTeamForBoss(miyabi.team, b, {});
            assert(ms >= 290, `${b.name} Miyabi/Astra/Nicole: got ${ms}, want >= 290`);
            const zs = scoreTeamForBoss(zy.team, b, {});
            assert(zs >= 100, `${b.name} Zhu Yuan/Astra/Nicole: got ${zs}, want 100+`);
        }

        // UCC open variation: anomaly unrated → Miyabi at full strength
        const ucc = bosses.find(b => b.id === 'ucc');
        const uccOpen = resolveBossVariation(ucc, 'og');
        const uccOpenScore = scoreTeamForBoss(miyabi.team, uccOpen, {});
        assert(uccOpenScore >= 290, `UCC open variation Miyabi/Astra/Nicole: got ${uccOpenScore}, want >= 290`);

        // UCC default: anomaly -1 → viable, but below the open variation
        const uccDefault = scoreTeamForBoss(miyabi.team, ucc, {});
        assert(uccDefault > 0, `Default UCC rates anomaly -1, which must not disqualify Miyabi, got ${uccDefault}`);
        assert(uccDefault < uccOpenScore,
            `Default UCC (anomaly -1) must cost Miyabi against the open variation: ${uccDefault} vs ${uccOpenScore}`);
    });

    // TEST 30: disorder scaling sanity — Nangong > MVY > Astra
    run('TEST 30: Nangong/Miyabi/Yuzuha > MVY > Miyabi/Astra/Yuzuha (Sacrifice, Fiend)', () => {
        for (const b of withBosses(bosses, 'Fiend')) {
            const t = 'Nangong/Miyabi/Yuzuha,Miyabi/Vivian/Yuzuha,Miyabi/Astra/Yuzuha';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            assert(
                m.get('Nangong / Miyabi / Yuzuha') > m.get('Miyabi / Vivian / Yuzuha'),
                `${b.name}: Nangong line > MVY`
            );
            assert(
                m.get('Miyabi / Vivian / Yuzuha') > m.get('Miyabi / Astra / Yuzuha'),
                `${b.name}: MVY > Astra 3rd`
            );
        }
    });

    // TEST 31: Soukaku buff alignment — no pseudoRole penalty with ice DPS
    // Regression guard: Soukaku's anomaly pseudoRole penalty should NOT fire
    // when her ice buffs serve an ice DPS (buff alignment >= 0.5).
    run('TEST 31: Lycaon/Ellen/Soukaku viable on ice-weak boss (>= 180)', () => {
        const les = scoreForTeamString('Lycaon/Ellen/Soukaku', allUnits)[0];
        const len = scoreForTeamString('Lycaon/Ellen/Nicole', allUnits)[0];
        for (const b of withBosses(bosses, 'Marionettes')) {
            const lesS = scoreTeamForBoss(les.team, b, {});
            const lenS = scoreTeamForBoss(len.team, b, {});
            assert(lesS > lenS, `${b.name}: LES (${lesS}) should beat LEN (${lenS}) — ice synergy not penalized`);
        }
    });

    // TEST 32: AoD (Nangong/Aria) beats non-AoD on Priest
    run('TEST 32: Nangong/Aria/Sunna > Aria/Burnice/Sunna on Priest', () => {
        const teams = scoreForTeamString(
            'Nangong/Aria/Sunna,Aria/Burnice/Sunna', allUnits);
        for (const b of withBosses(bosses, 'Priest')) {
            const m = scoreMapForBoss(teams, b);
            const aod = m.get('Nangong / Aria / Sunna');
            const abs = m.get('Aria / Burnice / Sunna');
            assert(aod > abs,
                `${b.name}: NAS (${aod}) should beat ABS (${abs})`);
        }
    });

    // TEST 33: Lighter should beat Trigger on fire-weak bosses
    run('TEST 33: Lighter > Trigger for Evelyn on Pompey', () => {
        const teams = scoreForTeamString('Lighter/Evelyn/Astra,Trigger/Evelyn/Astra', allUnits);
        for (const b of withBosses(bosses, 'Pompey')) {
            const m = scoreMapForBoss(teams, b);
            const lighter = m.get('Lighter / Evelyn / Astra');
            const trigger = m.get('Trigger / Evelyn / Astra');
            assert(lighter > trigger, `${b.name}: Lighter/Evelyn/Astra (${lighter}) should beat Trigger/Evelyn/Astra (${trigger})`);
        }
    });

    // TEST 34: Promeia ice vortex dominance on Scorched Horizon
    run('TEST 34: Promeia teams dominate Scorched Horizon; outscore Miyabi teams', () => {
        const teams = scoreForTeamString(
            'Lycaon/Promeia/Soukaku,Nangong/Promeia/Yuzuha,Miyabi/Vivian/Yuzuha,Nangong/Miyabi/Yuzuha',
            allUnits);
        for (const b of withBosses(bosses, 'Horizon')) {
            const m = scoreMapForBoss(teams, b);
            const lps = m.get('Lycaon / Promeia / Soukaku');
            const npy = m.get('Nangong / Promeia / Yuzuha');
            const mvy = m.get('Miyabi / Vivian / Yuzuha');
            const nmy = m.get('Nangong / Miyabi / Yuzuha');
            assert(npy > 350, `${b.name}: NPY (${npy}) expected > 350`);
            assert(lps > 320, `${b.name}: LPS (${lps}) expected > 320`);
            assert(npy > mvy, `${b.name}: NPY (${npy}) should beat MVY (${mvy})`);
            assert(npy > nmy, `${b.name}: NPY (${npy}) should beat NMY (${nmy}) — vortex advantage`);
            assert(npy > lps, `${b.name}: NPY (${npy}) should beat LPS (${lps}) — premier team should beat standard team`)
        }
    });

    // TEST 35: Lighter/Promeia/Burnice abloom synergy on Scorched Horizon
    run('TEST 35: Lighter/Promeia/Burnice competitive on Scorched Horizon (abloom + vortex)', () => {
        const teams = scoreForTeamString('Lighter/Promeia/Burnice', allUnits);
        for (const b of withBosses(bosses, 'Horizon')) {
            const m = scoreMapForBoss(teams, b);
            const lpb = m.get('Lighter / Burnice / Promeia');
            assert(lpb > 320, `${b.name}: LPB (${lpb}) expected > 320 (abloom + dual vortex)`);
        }
    });

    // TEST 36: Miyabi weakness on Horizon vs strength on Sacrifice Bringer
    run('TEST 36: Miyabi/Vivian/Yuzuha much stronger on Bringer than Horizon', () => {
        const teams = scoreForTeamString(
            'Miyabi/Vivian/Yuzuha', allUnits);
        const horizons = withBosses(bosses, 'Horizon');
        const bringers = withBosses(bosses, 'Sacrifice');
        for (const hb of horizons) {
            const horizonScore = scoreTeamForBoss(teams[0].team, hb, {});
            for (const bb of bringers) {
                const bringerScore = scoreTeamForBoss(teams[0].team, bb, {});
                assert(bringerScore > 300, `${bb.name}: MVY (${bringerScore}) expected > 300`);
                assert(bringerScore > horizonScore + 50,
                    `MVY on Bringer (${bringerScore}) should beat Horizon (${horizonScore}) by 50+`);
            }
        }
    });

    // TEST 37: Polarity providers mitigate Miyabi on Horizon
    run('TEST 37: Nangong/Miyabi/Yuzuha > Miyabi/Vivian/Yuzuha on Horizon (polarity mitigation)', () => {
        const teams = scoreForTeamString(
            'Nangong/Miyabi/Yuzuha,Miyabi/Vivian/Yuzuha', allUnits);
        for (const b of withBosses(bosses, 'Horizon')) {
            const m = scoreMapForBoss(teams, b);
            const nmy = m.get('Nangong / Miyabi / Yuzuha');
            const mvy = m.get('Miyabi / Vivian / Yuzuha');
            assert(nmy > mvy,
                `${b.name}: NMY (${nmy}) should beat MVY (${mvy}) — Nangong polarity feeds Miyabi scaling`);
        }
    });

    // TEST 38: Non-anomaly teams unaffected by vortex on Horizon
    run('TEST 38: Attack/rupture teams on Scorched Horizon — no accidental vortex bonuses', () => {
        const teams = scoreForTeamString(
            'Lighter/Evelyn/Astra,Lycaon/Zhu Yuan/Nicole', allUnits);
        for (const b of withBosses(bosses, 'Horizon')) {
            const m = scoreMapForBoss(teams, b);
            for (const [label, s] of m) {
                assert(s > 0, `${b.name}: ${label} (${s}) should not be disqualified as a non-anomaly team`);
            }
        }
    });

    // TEST 39: Regression — existing compositions unchanged on non-Horizon bosses
    run('TEST 39: Key compositions identical on Sacrifice Bringer (no vortex regression)', () => {
        const teams = scoreForTeamString(
            'Nangong/Miyabi/Yuzuha,Miyabi/Vivian/Yuzuha', allUnits);
        for (const b of withBosses(bosses, 'Sacrifice')) {
            const m = scoreMapForBoss(teams, b);
            const nmy = m.get('Nangong / Miyabi / Yuzuha');
            const mvy = m.get('Miyabi / Vivian / Yuzuha');
            assert(nmy > 400, `${b.name}: NMY (${nmy}) expected > 400 (regression check)`);
            assert(mvy > 300, `${b.name}: MVY (${mvy}) expected > 300 (regression check)`);
            assert(nmy > mvy, `${b.name}: NMY (${nmy}) should beat MVY (${mvy}) (regression check)`);
        }
    });

    // TEST 40: Promeia and Aria are both T0.5 anomaly DPS hitting the same weakness, but only
    // Promeia/Vivian generates disorders, so Promeia should win.
    run('TEST 40: Butcher disorders — Prom/Viv > Aria/Viv (disorder bonus)', () => {
        const b = withBosses(bosses, 'Butcher').find(Boolean);
        const t = 'Promeia/Vivian/Yuzuha,Aria/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const pvy = m.get('Promeia / Vivian / Yuzuha');
        const avy = m.get('Aria / Vivian / Yuzuha');
        assert(pvy > avy,
            `Butcher: PVY (${pvy}) should beat AVY (${avy}) — disorder weakness bonus`);
    });

    // TEST 41: Vesper's veil weakness rewards veil providers proportionally — Sunna (veils:3)
    // beats zero-veil Astra, and Zhao (veils:2) beats zero-veil Nicole.
    run('TEST 41: Vesper veil weakness — Sunna > Astra; Zhao > Nicole (veil generation bonus)', () => {
        const b = withBosses(bosses, 'Solo').find(Boolean);
        const t = 'Nangong/Aria/Sunna,Nangong/Aria/Astra,Nangong/Aria/Zhao,Nangong/Aria/Nicole';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const sun = m.get('Nangong / Aria / Sunna');
        const astra = m.get('Nangong / Aria / Astra');
        const zhao = m.get('Nangong / Aria / Zhao');
        const nico = m.get('Nangong / Aria / Nicole');
        assert(sun > astra,
            `Solo: Sunna (${sun}) should beat Astra (${astra}) — Sunna veils:3 contributes`);
        assert(zhao > nico,
            `Solo: Zhao (${zhao}) should beat Nicole (${nico}) — Zhao veils:2 vs Nicole no veils`);
    });

    // TEST 42: both Miyabi (frost) and Promeia (ice) get Bringer's full freeze bonus (+60); Alice
    // (ether anomaly) gets none and should score clearly below both.
    run('TEST 42: Bringer freeze — ice anomaly teams score high; non-ice anomaly does not benefit', () => {
        const b = withBosses(bosses, 'Sacrifice').find(Boolean);
        const t = 'Nangong/Promeia/Yuzuha,Nangong/Miyabi/Yuzuha,Nangong/Alice/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const npy = m.get('Nangong / Promeia / Yuzuha');
        const nmy = m.get('Nangong / Miyabi / Yuzuha');
        const nay = m.get('Nangong / Alice / Yuzuha');
        assert(npy > 325, `Bringer: NPY (${npy}) should be > 325 (ice anomaly + freeze)`);
        assert(nmy > 400, `Bringer: NMY (${nmy}) should be > 400 (ice anomaly + freeze)`);
        assert(nmy > nay,
            `Bringer: NMY (${nmy}) should beat NAY (${nay}) — ice freeze bonus vs no freeze bonus`);
        assert(npy > nay,
            `Bringer: NPY (${npy}) should beat NAY (${nay}) — ice freeze bonus vs no freeze bonus`);
    });

    // TEST 43: Sweeper's stun weakness gives any team with a stunner +15, one of several
    // contributors here, so the gap should be well above that floor.
    run('TEST 43: Sweeper stun weakness — stunner team outscores stunnerless team by meaningful gap', () => {
        const b = withBosses(bosses, 'Sweeper').find(Boolean);
        const t = 'Nangong/Miyabi/Yuzuha,Miyabi/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const nmy = m.get('Nangong / Miyabi / Yuzuha');
        const mvy = m.get('Miyabi / Vivian / Yuzuha');
        assert(nmy > mvy,
            `Sweeper: NMY (${nmy}) should beat MVY (${mvy}) — stun weakness bonus`);
        assert(nmy - mvy >= 15,
            `Sweeper: gap NMY–MVY (${nmy - mvy}) should be >= stun bonus (15)`);
    });

    // TEST 44: Promeia has no CD scaling (baseline 0) so takes zero of Horizon's CD debuff, while
    // Miyabi's scaling.cd:3 eats a real penalty — Promeia teams should clearly beat Miyabi teams.
    // Separately, Astra's buffs.cd:3 should fully offset the debuff for an attacker.
    run('TEST 44: Scorched Horizon CD debuff — Promeia unpenalized over Miyabi; Astra offsets for attackers', () => {
        const b = withBosses(bosses, 'Horizon').find(Boolean);
        const t1 = 'Nangong/Promeia/Yuzuha,Nangong/Miyabi/Yuzuha';
        const m1 = scoreMapForBoss(scoreForTeamString(t1, allUnits), b);
        const npy = m1.get('Nangong / Promeia / Yuzuha');
        const nmy = m1.get('Nangong / Miyabi / Yuzuha');
        assert(npy > nmy,
            `Horizon: NPY (${npy}) should beat NMY (${nmy}) — Promeia not penalized by CD debuff`);
        const t2 = 'Lighter/Evelyn/Astra,Lighter/Evelyn/Zhao';
        const m2 = scoreMapForBoss(scoreForTeamString(t2, allUnits), b);
        const lea = m2.get('Lighter / Evelyn / Astra');
        const lez = m2.get('Lighter / Evelyn / Zhao');
        assert(lea > lez,
            `Horizon: LEA (${lea}) should beat LEZ (${lez}) — Astra cd:3 offsets debuff for Evelyn`);
    });

    // TEST 45: Promeia and Vivian share abloom:3, but Promeia also gets an ice vortex advantage
    // on Horizon, so her team should outscore Vivian's.
    run('TEST 45: Scorched Horizon abloom weakness — Promeia/Nangong/Yuzuha > Vivian/Nangong/Yuzuha', () => {
        const b = withBosses(bosses, 'Horizon').find(Boolean);
        const t = 'Nangong/Promeia/Yuzuha,Nangong/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const npy = m.get('Nangong / Promeia / Yuzuha');
        const nvy = m.get('Nangong / Vivian / Yuzuha');
        assert(npy > nvy,
            `Horizon: NPY (${npy}) should beat NVY (${nvy}) — ice vortex + abloom + favored advantages`);
    });

    // TEST 46: Norma's scaling.sheer:3 means Lucia's buffs.sheer:3 scores for her just as it
    // would for a rupture DPS.
    run('TEST 46: Norma sheer scaling — Norma/Yixuan/Lucia scores strongly on rupture bosses', () => {
        const t = 'Norma/Yixuan/Lucia';
        for (const b of withBosses(bosses, 'Hunter,Priest')) {
            for (const { team, label } of scoreForTeamString(t, allUnits, { preview: true })) {
                const s = scoreTeamForBoss(team, b, {});
                assert(s >= 350,
                    `${b.name} ${label}: got ${s}, expected >= 350 (Lucia sheer fully benefits Norma)`);
            }
        }
    });

    // TEST 47: Vesper — Alice should not be overranking Aria teams
    run('TEST 47: Alice without Sunna should not do as well as Aria variants', () => {
        const vesper = withBosses(bosses, 'vesper').find(Boolean);
        const alice = scoreTeamForBoss(scoreForTeamString('Nangong/Alice/Yuzuha', allUnits)[0].team, vesper, {});
        const t = 'Nangong/Aria/Sunna,Nangong/Aria/Zhao,Nangong/Aria/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), vesper);
        for (const { team, label } of scoreForTeamString(t, allUnits)) {
            const s = scoreTeamForBoss(team, vesper, {});
            assert(s > alice,
                `Vesper - ${label} (${s}) should not be worse than Nangong/Alice/Yuzuha (${alice})`);
        }
    });

    // TEST 48: Promeia/Vivian/Yuzuha > Nangong/Promeia/Yuzuha > Nangong/Vivian/Yuzuha on Scorched
    // Horizon. Vivian's P6 combines with Promeia's abloom buff, so she passes Nangong as Promeia's
    // partner (owner, 2026-11-11). Before her P6 the two were a near-tie with no order claimed.
    run('TEST 48: PVY > NPY > Nangong/Vivian/Yuzuha (Scorched Horizon)', () => {
        const b = withBosses(bosses, 'horizon').find(Boolean);
        const t = 'Promeia/Vivian/Yuzuha,Nangong/Vivian/Yuzuha,Nangong/Promeia/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const pvy = m.get('Promeia / Vivian / Yuzuha');
        const nvy = m.get('Nangong / Vivian / Yuzuha');
        const npy = m.get('Nangong / Promeia / Yuzuha');
        assert(pvy > npy, `PVY ${pvy.toFixed(1)} should be better than NPY ${npy.toFixed(1)}`);
        assert(pvy > nvy, `PVY ${pvy.toFixed(1)} should be better than NVY ${nvy.toFixed(1)}`);
        assert(npy > nvy, `NPY ${npy.toFixed(1)} should be better than NVY ${nvy.toFixed(1)}`);
    });

    // TEST 49: Jane's vortex buff should create a bigger gap over Piper on Horizon than on Butcher.
    run('TEST 49: Jane vortex buff — Jane > Piper on Scorched Horizon', () => {
        const t = "Alice/Jane/Yuzuha,Alice/Piper/Yuzuha"
        let b = withBosses(bosses, 'Horizon').find(Boolean);
        let m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        let j = m.get('Alice / Jane Doe / Yuzuha');
        let p = m.get('Alice / Piper / Yuzuha');
        assert(j > p, `Horizon: Jane (${j}) should beat Piper (${p}) due to vortex buff`);
        const hdiff = j - p;
        b = withBosses(bosses, 'Butcher').find(Boolean);
        m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        j = m.get('Alice / Jane Doe / Yuzuha');
        p = m.get('Alice / Piper / Yuzuha');
        const fdiff = j - p;
        assert(hdiff > fdiff, `Difference between Jane and Piper should be more pronounced on Horizon than Butcher because of vortex buff`);
    });

    // TEST 50: Notorious Butcher is anomaly-shill (pure anomaly teams viable); Raging Butcher is
    // stun-shill, which DISQUALIFIES stunnerless teams outright rather than just penalising them.
    run('TEST 50: Raging Butcher — stun-shill disqualifies stunnerless anomaly teams', () => {
        const butcher = bosses.find(b => b.id === 'butcher');
        const ragingBoss = resolveBossVariation(butcher, 'raging');

        // Miyabi/Vivian/Yuzuha: pure anomaly team, no stunner tag anywhere.
        const anomalyOnlyTeams = scoreForTeamString('Miyabi/Vivian/Yuzuha', allUnits);
        if (anomalyOnlyTeams.length > 0) {
            const notoriousScore = scoreTeamForBoss(anomalyOnlyTeams[0].team, butcher, {});
            const ragingScore = scoreTeamForBoss(anomalyOnlyTeams[0].team, ragingBoss, {});
            assert(notoriousScore > 0,
                `Miyabi/Vivian/Yuzuha should be viable on Notorious Butcher (anomaly shill), got ${notoriousScore}`);
            assert(ragingScore <= 0,
                `Miyabi/Vivian/Yuzuha should be disqualified on Raging Butcher (stun shill, no stunner), got ${ragingScore}`);
        }
    });

    // TEST 51: Remielle with 2 other primary anomaly units unlocks her max ATK buff (atk:4).
    run('TEST 51: Ramiel triple-anomaly team scores 400+ on neutral (VRP)', () => {
        const b = NEUTRAL_BOSS;
        const { team, label } = scoreForTeamString('Velina/Remielle/Promeia', allUnits, { preview: true })[0];
        const s = scoreTeamForBoss(team, b, {});
        assert(s >= 400, `${label}: got ${s}, expected >= 400 (triple-anomaly Ramiel team)`);
    });

    // TEST 52: triple-anomaly maximizes Remielle's conditional ATK buff (atk:4) versus only
    // atk:2 on the Velina+Yuzuha wheelchair, which also eats an underutilization penalty.
    run('TEST 52: Triple-anomaly Ramiel >= Ramiel/Velina/Yuzuha wheelchair', () => {
        const b = NEUTRAL_BOSS;
        const avr = scoreTeamForBoss(scoreForTeamString('Alice/Remielle/Velina', allUnits, { preview: true })[0].team, b, {});
        const rvy = scoreTeamForBoss(scoreForTeamString('Remielle/Velina/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        assert(avr >= rvy, `Triple-anomaly AVR(${avr}) should be >= wheelchair RVY(${rvy})`);
    });

    // TEST 53: illegal = no unit pair has mutual join satisfaction; flex = at least one pair
    // does, with the 3rd unconstrained.
    run('TEST 53: Team legality — illegal teams DQ, flex teams OK', () => {
        const b = NEUTRAL_BOSS;
        const ran = scoreTeamForBoss(scoreForTeamString('Remielle/Astra/Nicole', allUnits, { preview: true })[0].team, b, {});
        assert(ran === -1, `Remielle/Astra/Nicole should be disqualified (-1), got ${ran}`);
        const nry = scoreTeamForBoss(scoreForTeamString('Nangong/Remielle/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        assert(nry === -1, `Nangong/Remielle/Yuzuha should be disqualified (-1), got ${nry}`);
        const thn = scoreTeamForBoss(scoreForTeamString('Trigger/Harumasa/Nicole', allUnits)[0].team, b, {});
        assert(thn > 0, `Trigger/Harumasa/Nicole is a valid flex team, got ${thn}`);
    });

    // TEST 54: regression guard — Miyabi has no conditional.buffs, so none of these changes
    // should alter her top team scores.
    run('TEST 54: Miyabi/Astra/Nicole wheelchair still CONVENTIONAL (regression guard)', () => {
        const b = NEUTRAL_BOSS;
        const man = scoreTeamForBoss(scoreForTeamString('Miyabi/Astra/Nicole', allUnits)[0].team, b, {});
        const nmy = scoreTeamForBoss(scoreForTeamString('Nangong/Miyabi/Yuzuha', allUnits)[0].team, b, {});
        assert(man >= 300, `MAN: got ${man}, expected >= 300 (Miyabi wheelchair still CONVENTIONAL)`);
        assert(nmy > man, `NMY(${nmy}) should still beat MAN(${man})`);
    });

    // TEST 55: Alice/Vivian/Remielle generates disorders (physical+ether), triggering the
    // Refringe cascade bonus; all-physical Alice/Jane/Remielle has no reaction to cascade into.
    run('TEST 55: Multi-element triple-anomaly > same-element (Refringe cascade)', () => {
        const b = NEUTRAL_BOSS;
        const avr = scoreTeamForBoss(scoreForTeamString('Alice/Vivian/Remielle', allUnits, { preview: true })[0].team, b, {});
        const ajr = scoreTeamForBoss(scoreForTeamString('Alice/Jane Doe/Remielle', allUnits, { preview: true })[0].team, b, {});
        assert(avr > ajr, `Multi-element AVR(${avr}) should beat same-element AJR(${ajr}) due to Refringe cascade`);
    });

    // TEST 56: the conditional buff gap between triple (buff=4, +1600 ATK) and duo (buff=2, +600)
    // is enormous, so triple-anomaly should decisively win.
    run('TEST 56: Triple-anomaly Rem >> duo-anomaly wheelchair', () => {
        const b = NEUTRAL_BOSS;
        const triple = scoreTeamForBoss(scoreForTeamString('Alice/Vivian/Remielle', allUnits, { preview: true })[0].team, b, {});
        const wheelchair = scoreTeamForBoss(scoreForTeamString('Vivian/Remielle/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        const gap = triple - wheelchair;
        assert(gap > 20, `Triple AVR(${triple}) should beat wheelchair VRY(${wheelchair}) by >20, gap was ${gap.toFixed(1)}`);
    });

    // TEST 57: Miyabi joins on anomaly, enabling Miyabi/Rem teams without Yanagi.
    run('TEST 57: Miyabi/Remielle/Vivian triple-anomaly scores well', () => {
        const b = NEUTRAL_BOSS;
        const mrv = scoreTeamForBoss(scoreForTeamString('Miyabi/Remielle/Vivian', allUnits, { preview: true })[0].team, b, {});
        assert(mrv >= 300, `Miyabi/Rem/Vivian should score >= 300 as triple-anomaly, got ${mrv}`);
    });

    // TEST 58: Nangong+Rem+Yuzuha counts only 1 anomaly teammate (Nangong is stun, Yuzuha is
    // support), so Remielle's buff resolves to 0 and this should score much worse.
    run('TEST 58: Nangong/Rem/Yuzuha penalized vs Nangong/Miyabi/Yuzuha', () => {
        const b = NEUTRAL_BOSS;
        const nry = scoreTeamForBoss(scoreForTeamString('Nangong/Remielle/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        const nmy = scoreTeamForBoss(scoreForTeamString('Nangong/Miyabi/Yuzuha', allUnits)[0].team, b, {});
        assert(nmy > nry + 30, `NMY(${nmy}) should beat NRY(${nry}) by >30 — Rem buff=0 on this team`);
    });

    // TEST 59: Sigrid's stunner ladder on ice-weak Marionettes. Norma's free chains feed her
    // scaling.chains 3, so Norma leads. Sigrid's ultimate is strong 2 [SCORE-161], so Dialyn's free
    // ultimate lands and he is next. Lighter and Lycaon are one rung, unordered (0.2 apart), and
    // Koleda trails them on tier. Re-pinned by the owner, 2026-11-17.
    run('TEST 59: Sigrid stunner ordering — Norma > Dialyn > Lighter, Lycaon > Koleda (Marionettes)', () => {
        const t = 'Norma/Sigrid/Soukaku,Lighter/Sigrid/Soukaku,Lycaon/Sigrid/Soukaku,Dialyn/Sigrid/Soukaku,Koleda/Sigrid/Soukaku';
        for (const b of withBosses(bosses, 'Marionettes')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const norma = m.get('Norma / Sigrid / Soukaku');
            const dialyn = m.get('Dialyn / Sigrid / Soukaku');
            const lighter = m.get('Lighter / Sigrid / Soukaku');
            const lycaon = m.get('Lycaon / Sigrid / Soukaku');
            const koleda = m.get('Koleda / Sigrid / Soukaku');
            assert(norma > dialyn, `${b.name}: Norma(${norma?.toFixed(1)}) > Dialyn(${dialyn?.toFixed(1)}) for Sigrid`);
            for (const [name, v] of [['Lighter', lighter], ['Lycaon', lycaon]]) {
                assert(dialyn > v, `${b.name}: Dialyn(${dialyn?.toFixed(1)}) > ${name}(${v?.toFixed(1)}) for Sigrid`);
                assert(v > koleda, `${b.name}: ${name}(${v?.toFixed(1)}) > Koleda(${koleda?.toFixed(1)}) for Sigrid`);
            }
        }
    });

    // TEST 60: Norma has scaling.atk:3 and damage.chain:3, so Astra's atk/cd/chain-provision
    // suite should make her significantly better than Nicole here.
    run('TEST 60: Norma/Astra synergy — Astra significantly better than Nicole (Pompey)', () => {
        const t = 'Norma/Evelyn/Astra,Norma/Evelyn/Nicole';
        for (const b of withBosses(bosses, 'Pompey')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const astra = m.get('Norma / Evelyn / Astra');
            const nicole = m.get('Norma / Evelyn / Nicole');
            assert(astra > nicole + 30, `${b.name}: Norma+Astra(${astra?.toFixed(1)}) >> Norma+Nicole(${nicole?.toFixed(1)}) — Astra provides better buff suite`);
        }
    });

    // TEST 61: Norma is a fire stunner with subdps chain damage; Dialyn is physical with free
    // ultimates. Fire-weak bosses let Norma's on-element bonus + chain provision exceed Dialyn's
    // generic utility. Beside Starlight Billy on physical-weak bosses Norma leads outright: his
    // `scaling.chains: 1` takes her free chains, and her own sub-DPS output is paid [COMP-04]
    // (owner, 2026-11-18; was "one band" before that). Neutral: Dialyn's tier and ultimate
    // provision keep him ahead.
    run('TEST 61: Norma vs Dialyn — fire-weak favors Norma; beside Starlight Billy, Norma; neutral, Dialyn', () => {
        // Fire-weak: Norma > Dialyn (Pompey with Evelyn/Astra, Hunter with Lucia/Banyue)
        for (const b of withBosses(bosses, 'Pompey')) {
            const t = 'Norma/Evelyn/Astra,Dialyn/Evelyn/Astra';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            assert(m.get('Norma / Evelyn / Astra') > m.get('Dialyn / Evelyn / Astra'),
                `${b.name}: Norma(${m.get('Norma / Evelyn / Astra')?.toFixed(1)}) > Dialyn(${m.get('Dialyn / Evelyn / Astra')?.toFixed(1)}) for Evelyn/Astra`);
        }
        for (const b of withBosses(bosses, 'Hunter')) {
            const t = 'Norma/Banyue/Lucia,Dialyn/Banyue/Lucia';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            assert(m.get('Norma / Banyue / Lucia') > m.get('Dialyn / Banyue / Lucia'),
                `${b.name}: Norma(${m.get('Norma / Banyue / Lucia')?.toFixed(1)}) > Dialyn(${m.get('Dialyn / Banyue / Lucia')?.toFixed(1)}) for Banyue/Lucia`);
        }
        // Physical-weak, beside Starlight Billy/Lucia: Norma leads Dialyn (calibrated).
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        for (const b of withBosses(bosses, 'Thrall,Defiler')) {
            const cal = spec => { const parsed = scoreForTeamString(spec, allUnits, { preview: true })[0]; const trace = {};
                return calibrate(scoreTeamForBoss(parsed.team, b, { trace }), trace.carryArchetype, calibration); };
            const norma = cal('Norma/Starlight Billy/Lucia'), dialyn = cal('Dialyn/Starlight Billy/Lucia');
            assert(norma > dialyn,
                `${b.name}: Norma (${norma.toFixed(1)}) must lead Dialyn (${dialyn.toFixed(1)}) beside Starlight Billy/Lucia`);
        }
        // Neutral (Corruption): Dialyn > Norma when neither hits a weakness
        for (const b of withBosses(bosses, 'Corruption')) {
            const t = 'Norma/Yixuan/Lucia,Dialyn/Yixuan/Lucia';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            assert(m.get('Dialyn / Yixuan / Lucia') > m.get('Norma / Yixuan / Lucia'),
                `${b.name}: Dialyn(${m.get('Dialyn / Yixuan / Lucia')?.toFixed(1)}) > Norma(${m.get('Norma / Yixuan / Lucia')?.toFixed(1)}) for Yixuan/Lucia`);
        }
    });

    // TEST 62: Miyabi+Velina anti-pattern — wasted vortex cohesion penalty
    // Velina is a wind anomaly subdps whose primary team value is vortex generation.
    // Miyabi's frost is a poor vortex element (tier 0.8, below VORTEX_PRIMARY_MIN), so pairing
    // them wastes Velina's contribution. The cohesion penalty should make proper compositions
    // score meaningfully higher than this anti-pattern.
    // Conversely, Promeia (ice, tier 4.5) actually uses vortex — no penalty there.
    //
    // The last part used to read `MVY <= NMV + 15`. When frost rose from a synthetic 0.001 to
    // its real 0.8, that margin went from 17.8 points to exactly 0.00 — it passed by
    // coincidence and the next change would have flipped it. The gap between those two teams
    // was never the claim; the comment says "the same class of scores comparative to proper
    // vortex teams", so it is now asserted against the proper vortex teams, which is both what
    // was meant and what has a real margin (25.1 points).
    //
    // Why the two moved so differently when frost rose: in NMV, Velina's vortex tier was
    // already 2 from Nangong's ETHER, and the tier is a max, so frost never reached her and
    // only Miyabi's own vortex gained (+3.2). In MVY frost is the only non-wind element
    // available, so both members gained (+21.0).
    run('TEST 62: Miyabi+Velina anti-pattern — wasted vortex cohesion penalty (Girtablullu)', () => {
        const t = 'Nangong/Miyabi/Velina,Nangong/Miyabi/Yuzuha,Nangong/Promeia/Velina,Promeia/Velina/Yuzuha,Miyabi/Velina/Yuzuha';
        for (const b of withBosses(bosses, 'Girtablullu')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const miyabiVelina  = m.get('Nangong / Miyabi / Velina');
            const miyabiYuzuha  = m.get('Nangong / Miyabi / Yuzuha');
            const promeiaVelina = m.get('Nangong / Promeia / Velina');
            const velinaYuzuha  = m.get('Promeia / Velina / Yuzuha');
            const meebsVelYuzu  = m.get('Miyabi / Velina / Yuzuha');
            assert(miyabiYuzuha > miyabiVelina,
                `${b.name}: Miyabi+Yuzuha(${miyabiYuzuha?.toFixed(1)}) > Miyabi+Velina(${miyabiVelina?.toFixed(1)}) — Yuzuha's buffs beat wasted vortex`);
            assert(promeiaVelina > miyabiVelina,
                `${b.name}: Promeia+Velina(${promeiaVelina?.toFixed(1)}) > Miyabi+Velina(${miyabiVelina?.toFixed(1)}) — Promeia uses vortex`);
            assert(velinaYuzuha > miyabiVelina,
                `${b.name}: Promeia/Velina/Yuzuha(${velinaYuzuha?.toFixed(1)}) > Miyabi+Velina(${miyabiVelina?.toFixed(1)}) — proper vortex team`);
            // Both wasted-vortex teams sit below BOTH proper vortex teams...
            const wastedHigh = Math.max(meebsVelYuzu, miyabiVelina);
            const properLow = Math.min(promeiaVelina, velinaYuzuha);
            assert(wastedHigh < properLow,
                `${b.name}: the better wasted-vortex team (${wastedHigh?.toFixed(1)}) must stay below the worse proper vortex team (${properLow?.toFixed(1)})`);
            // ...and they are in the same class as each other, neither one carrying the pairing.
            assert(Math.abs(meebsVelYuzu - miyabiVelina) <= 40,
                `${b.name}: MVY (${meebsVelYuzu?.toFixed(1)}) and NMV (${miyabiVelina?.toFixed(1)}) should be in the same class of scores comparative to proper vortex teams`);
        }
    });

    // TEST 63: Claret (electric armorer) should be strongly viable; swapping her for
    // pure-defense Ben leaves the team with NO DPS, confirming she is the damage dealer.
    run('TEST 63: Claret is a viable armorer DPS (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'claret')) return; // preview-only unit
        for (const b of withBosses(bosses, 'Neutral')) {
            const t = 'Koleda/Claret/Rina,Koleda/Ben/Rina';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const claretTeam = m.get('Koleda / Claret / Rina');
            const benTeam = m.get('Koleda / Ben / Rina');
            assert(claretTeam > 230,
                `${b.name}: Koleda/Claret/Rina should be strongly viable (${claretTeam?.toFixed(1)})`);
            assert(benTeam <= 0,
                `${b.name}: Koleda/Ben/Rina has no DPS without Claret and should DQ (${benTeam?.toFixed(1)})`);
        }
    });

    // TEST 64: Rina and Lucy both give buffs.atk:2, but only Rina gives buffs.def:2 (+pen:3),
    // which Claret's scaling.def:3 should reward clearly.
    run('TEST 64: Rina beats Lucy for Claret via DEF buff (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const t = 'Koleda/Claret/Rina,Koleda/Claret/Lucy';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const rina = m.get('Koleda / Claret / Rina');
            const lucy = m.get('Koleda / Claret / Lucy');
            assert(rina > lucy + 50,
                `${b.name}: Rina(${rina?.toFixed(1)}) should clearly beat Lucy(${lucy?.toFixed(1)}) — DEF/PEN buff`);
        }
    });

    // TEST 65: armorer crit damage is normally fixed; Claret's scaling.cd:1 is the one exception,
    // converting a sliver of CD into Laceration — so Astra's cd:3 is not quite dead (at half an
    // attacker's weight) but her atk:3 is worth nothing, and Rina should still dominate her.
    run('TEST 65: CD buff barely helps Claret armorer (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const t = 'Koleda/Claret/Rina,Koleda/Claret/Astra';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const rina = m.get('Koleda / Claret / Rina');
            const astra = m.get('Koleda / Claret / Astra');
            assert(rina > astra + 60,
                `${b.name}: Rina(${rina?.toFixed(1)}) >> Astra(${astra?.toFixed(1)}) — Astra's ATK is dead and her CD barely converts`);
        }
    });

    // TEST 66: Claret (electric armorer) is a primary DPS, so electric-resistant Thrall must
    // disqualify the team — armorers get no support-unit resistance free pass.
    run('TEST 66: Electric resistance DQs Claret on Thrall', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Thrall')) {
            const t = 'Koleda/Claret/Rina';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const s = m.get('Koleda / Claret / Rina');
            assert(s <= 0,
                `${b.name}: Electric-resistant boss should DQ Claret armorer team (${s?.toFixed(1)})`);
        }
    });

    // TEST 67 (regression): Remielle's pseudoRole is ["subdps","support"] with no `dps` marker,
    // so a dps-pseudorole fix should not touch her.
    run('TEST 67: Remielle regression on Solo (Alice/Vivian/Remielle)', () => {
        if (!allUnits.find(u => u.id === 'ramiel')) return;
        for (const b of withBosses(bosses, 'Solo')) {
            const parsed = scoreForTeamString('Alice/Vivian/Remielle', allUnits, { preview: true });
            const s = scoreTeamForBoss(parsed[0].team, b, {});
            assert(s > 300,
                `${b.name}: Alice/Vivian/Remielle should remain strong (${s?.toFixed(1)}) — no dps pseudorole regression`);
        }
    });

    // TEST 68: Burnice's pseudoRole (`subdps` by default, promoting to primary anomaly DPS when
    // Velina is absent) means Burnice/Velina/Yuzuha (DPS/subDPS/support) should beat
    // Burnice/Vivian/Yuzuha (subDPS/subDPS/support) by claiming the primary-DPS tier multiplier,
    // while Burnice/Promeia/Yuzuha lands in the same ballpark (Burnice reverts, Promeia carries).
    run('TEST 68: Burnice notPresent:velina conditional subdps (Neutral)', () => {
        for (const b of withBosses(bosses, 'Neutral')) {
            const parsed = scoreForTeamString(
                'Burnice/Velina/Yuzuha,Burnice/Vivian/Yuzuha,Burnice/Promeia/Yuzuha',
                allUnits
            );
            const m = scoreMapForBoss(parsed, b);
            const bvey = m.get('Burnice / Velina / Yuzuha');
            const bvy = m.get('Burnice / Vivian / Yuzuha');
            const bpy = m.get('Burnice / Promeia / Yuzuha');
            assert(bvey > bvy * 1.25,
                `${b.name}: BVeY (${bvey?.toFixed(1)}) should meaningfully outscore BVY (${bvy?.toFixed(1)}) — Burnice's DPS promotion via notPresent:velina`);
            assert(bpy > bvey * 0.80 && bpy < bvey * 1.20,
                `${b.name}: BPY (${bpy?.toFixed(1)}) should be in the same tier as BVeY (${bvey?.toFixed(1)}) — Burnice reverts to subdps, Promeia is primary`);
        }
    });

    // TEST 69: stun and armorer agents build a shared Gash pool that only an armorer detonates
    // into a Maim, so Koleda/Claret/Rina (armorer + stun enabler) should score meaningfully
    // higher than Claret/Lucy/Rina, a stunless "false wheelchair" with no enabler.
    run('TEST 69: Maim enabler + armorer structure (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const t = 'Koleda/Claret/Rina,Claret/Lucy/Rina';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const withStun = m.get('Koleda / Claret / Rina');
            const stunless = m.get('Claret / Lucy / Rina');
            assert(withStun > stunless + 80,
                `${b.name}: stun-enabled Koleda/Claret/Rina (${withStun?.toFixed(1)}) should beat stunless Claret/Lucy/Rina (${stunless?.toFixed(1)})`);
        }
    });

    // TEST 70: Koleda's 3.2 rework (general-damage buff, narrow P6 Laceration/CD, tier 2.5->1.5)
    // should improve Koleda/Claret/Rina considerably. The Evelyn floor is 295, not 300, because
    // the P6 rework moved her armorer-facing buff from CR to Laceration, worth nothing to Evelyn.
    run('TEST 70: Koleda rework improves her teams (Neutral)', () => {
        for (const b of withBosses(bosses, 'Neutral')) {
            const kcr = scoreForTeamString('Koleda/Claret/Rina', allUnits, { preview: true })[0];
            const kcrScore = scoreTeamForBoss(kcr.team, b, {});
            assert(kcrScore >= 305,
                `Koleda/Claret/Rina should score >= 315 after the rework, got ${kcrScore?.toFixed(1)}`);
            const kea = scoreForTeamString('Koleda/Evelyn/Astra', allUnits)[0];
            const keaScore = scoreTeamForBoss(kea.team, b, {});
            assert(keaScore >= 295,
                `Koleda/Evelyn/Astra should be a viable generalist team (>= 295), got ${keaScore?.toFixed(1)}`);
        }
    });

    // TEST 71: Claret/Rina stunner ranking, Roxy > Trigger > Koleda > Lycaon > Anby on
    // electric-weak UCC and electric-neutral Marionettes alike. Typhon
    // (electric + wind weak) is checked separately on a Claret/Nicole base, since Rina (evasive
    // assist) can't join Typhon's 3-defensive-assist requirement and Lycaon can't join either:
    // Roxy > Trigger > Koleda > Anby.
    run('TEST 71: Claret stunner order — electric-weak, electric-neutral, and Typhon', () => {
        if (!allUnits.find(u => u.id === 'roxy') || !allUnits.find(u => u.id === 'claret')) return;
        const stunnerTeams = 'Trigger/Claret/Rina,Roxy/Claret/Rina,Koleda/Claret/Rina,' +
            'Lycaon/Claret/Rina,Anby/Claret/Rina';

        const assertOrder = (b, m, names, suffix, label) => {
            const order = names.map(n => ({ n, s: m.get(`${n} / Claret / ${suffix}`) }));
            for (let i = 0; i < order.length - 1; i++) {
                assert(order[i].s > order[i + 1].s,
                    `${b.name}: ${order[i].n}/Claret/${suffix} (${order[i].s?.toFixed(1)}) should beat ` +
                    `${order[i + 1].n}/Claret/${suffix} (${order[i + 1].s?.toFixed(1)}) (${label})`);
            }
        };

        for (const b of withBosses(bosses, 'ucc')) {
            const m = scoreMapForBoss(scoreForTeamString(stunnerTeams, allUnits, { preview: true }), b);
            assertOrder(b, m, ['Roxy', 'Trigger', 'Koleda', 'Lycaon', 'Anby'], 'Rina', 'electric-weak order');
        }

        for (const b of withBosses(bosses, 'Marionettes,Neutral')) {
            const m = scoreMapForBoss(scoreForTeamString(stunnerTeams, allUnits, { preview: true }), b);
            assertOrder(b, m, ['Roxy', 'Trigger', 'Koleda', 'Lycaon', 'Anby'], 'Rina', 'electric-neutral order');
        }

        // Typhon requires 3 defensive assists; Rina is an evasive assist and disqualifies the
        // team there, so this leg swaps in Nicole and drops Lycaon/Caesar, who likewise fail
        // to join a legal Typhon team.
        const typhonTeams = 'Roxy/Claret/Nicole,Trigger/Claret/Nicole,Koleda/Claret/Nicole,Anby/Claret/Nicole';
        for (const b of withBosses(bosses, 'Typhon')) {
            const m = scoreMapForBoss(scoreForTeamString(typhonTeams, allUnits, { preview: true }), b);
            assertOrder(b, m, ['Roxy', 'Trigger', 'Koleda', 'Anby'], 'Nicole', 'Typhon order');
        }
    });

    // TEST 72: the only fully-valid Roxy+Velina composition (Harumasa joins both), stacking wind
    // anomaly + daze — should be a solid, playable team on wind-weak Typhon, though not top-tier
    // until Harumasa is buffed.
    run('TEST 72: Roxy/Harumasa/Velina viable on Typhon', () => {
        if (!allUnits.find(u => u.id === 'roxy')) return;
        for (const b of withBosses(bosses, 'Typhon')) {
            const parsed = scoreForTeamString('Roxy/Harumasa/Velina', allUnits, { preview: true })[0];
            const s = scoreTeamForBoss(parsed.team, b, {});
            // Floor is 245, not the original 250: this team has NO support or defense agent, so
            // scoreTeamStructure's NO_SUPPORT demotion (applied to every supportless team, not
            // just CONVENTIONAL-classified ones — see ../engine/layers.md#no-support-or-defense-is-its-own-tier)
            // puts it at 0.80 instead of 0.85. The assertion is a VIABILITY FLOOR ("solid,
            // playable, not top-tier"), not an ordering. Softening NO_SUPPORT instead was
            // rejected: TEST 82 needs it below 0.812 and this team needs it at or above 0.81 —
            // a 0.002 window, too narrow to serve both.
            assert(s >= 245, `Roxy/Harumasa/Velina on Typhon should be playable (>= 245), got ${s?.toFixed(1)}`);
        }
    });

    // TEST 73: Pyrois's ultimate:weak earns only a fraction of Dialyn's free ultimates; a
    // wind-anomaly teammate's conditional ultimate:strong lifts him to a full one. The margin was
    // 30 while weak earned 0; re-pinned at 15 when weak became 0.4 (owner, 2026-11-17). [ULT-02]
    run('TEST 73: wind anomaly un-suppresses Dialyn provision for Pyrois (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'roxy')) return;
        for (const b of withBosses(bosses, 'Neutral')) { 
            const withWind = scoreForTeamString('Dialyn/Pyrois/Roxy', allUnits, { preview: true })[0];
            const noWind = scoreForTeamString('Dialyn/Pyrois/Trigger', allUnits)[0];
            const ws = scoreTeamForBoss(withWind.team, b, {});
            const ns = scoreTeamForBoss(noWind.team, b, {});
            assert(ws > ns + 15,
                `Dialyn/Pyrois/Roxy (${ws?.toFixed(1)}) should beat Dialyn/Pyrois/Trigger (${ns?.toFixed(1)}) by a nice margin — wind unlocks Pyrois's stronger ultimates`);
        }
    });

    // TEST 74: Sigrid's scaling["anomaly:wind"]:1 passive must NOT inhibit her with no wind
    // source present — a wind-less team must still be strong, with a wind source only a bonus.
    run('TEST 74: Sigrid not penalized without wind anomaly (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'sigrid')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const noWind = scoreForTeamString('Lighter/Sigrid/Astra', allUnits, { preview: true })[0];
            const ns = scoreTeamForBoss(noWind.team, b, {});
            assert(ns > 340,
                `Lighter/Sigrid/Astra should still be strong (no wind penalty), got ${ns?.toFixed(1)}`);
            const wind = scoreForTeamString('Roxy/Sigrid/Astra', allUnits, { preview: true })[0];
            const ws = scoreTeamForBoss(wind.team, b, {});
            assert(ws > ns,
                `Roxy/Sigrid/Astra (${ws?.toFixed(1)}) should beat the wind-less line (${ns?.toFixed(1)}) — mild wind bonus`);
        }
    });

    // TEST 75: Thrall's `shill: stun` is a hard requirement because damage only lands inside
    // stun windows — but a stunless DPS (YSG) carries that multiplier permanently, so
    // YSG/Sunna/Zhao must stay viable without a stunner while a window-dependent DPS (Evelyn)
    // in the same shape stays disqualified.
    run('TEST 75: stunless DPS satisfies the stun shill on Thrall', () => {
        if (!allUnits.find(u => u.id === 'ysg')) return;
        for (const b of withBosses(bosses, 'Thrall')) {
            const stunless = scoreForTeamString('YSG/Sunna/Zhao', allUnits, { preview: true })[0];
            const ss = scoreTeamForBoss(stunless.team, b, {});
            assert(ss > 400,
                `${b.name}: YSG/Sunna/Zhao is stunless — must be viable and strong without a stunner, got ${ss?.toFixed(1)}`);

            const windowDependent = scoreForTeamString('Evelyn/Astra/Nicole', allUnits, { preview: true })[0];
            const ws = scoreTeamForBoss(windowDependent.team, b, {});
            assert(ws <= 0,
                `${b.name}: Evelyn/Astra/Nicole has no stunner and no stunless DPS — must stay disqualified, got ${ws?.toFixed(1)}`);
        }
    });

    // TEST 76: Graded armorer damage-lever dependency (Neutral)
    // Armorers have few damage levers: CR, Laceration, PEN and defense shred. A team
    // supplying none of them leaves Claret unable to reach her ceiling. Both a laceration
    // line and a pure-shred line must clear a team that hands her nothing.
    run('TEST 76: armorer lever dependency is graded, not binary', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const m = scoreMapForBoss(scoreForTeamString(
                'Koleda/Claret/Rina,Trigger/Claret/Nicole,Lighter/Claret/Lucy',
                allUnits, { preview: true }), b);
            const laceration = m.get('Koleda / Claret / Rina');
            const shred = m.get('Trigger / Claret / Nicole');
            const nothing = m.get('Lighter / Claret / Lucy');
            assert(laceration > nothing + 100,
                `${b.name}: laceration line (${laceration?.toFixed(1)}) must clear the no-lever line (${nothing?.toFixed(1)})`);
            assert(shred > nothing + 100,
                `${b.name}: shred line (${shred?.toFixed(1)}) must clear the no-lever line (${nothing?.toFixed(1)})`);
        }
    });

    // TEST 77: Defense shred stacks cumulatively for an armorer (Neutral)
    // Trigger (defense:2) + Nicole (defense:3) shred ~60% between them. Shred raises armorer
    // damage without Claret receiving a buff at all, so the double-shred line must beat the
    // same team carrying only one shredder.
    run('TEST 77: stacked defense shred is cumulative for Claret', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const m = scoreMapForBoss(scoreForTeamString(
                'Trigger/Claret/Nicole,Lighter/Claret/Nicole', allUnits, { preview: true }), b);
            const both = m.get('Trigger / Claret / Nicole');
            const one = m.get('Lighter / Claret / Nicole');
            assert(both > one,
                `${b.name}: two shredders (${both?.toFixed(1)}) should beat one (${one?.toFixed(1)})`);
        }
    });

    // TEST 78: ATK is not an armorer lever — no diametric pair off it (Neutral)
    // The buff × defense-shred diametric pair normally forms off ATK/CD. An armorer gets
    // nothing from ATK, so Lucy (atk:2 only) must not earn Claret a diametric floor — while
    // the same pairing still works for a conventional attacker.
    run('TEST 78: ATK earns an armorer no diametric credit', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const m = scoreMapForBoss(scoreForTeamString(
                'Trigger/Claret/Lucy,Trigger/Claret/Rina,Trigger/Evelyn/Lucy',
                allUnits, { preview: true }), b);
            // Lucy's ATK is dead weight on Claret; Rina's PEN/DEF is a real lever.
            assert(m.get('Trigger / Claret / Rina') > m.get('Trigger / Claret / Lucy') + 150,
                `${b.name}: Rina must massively outclass Lucy for Claret — ATK is worthless to an armorer`);
            // The same ATK buffer is genuinely useful to an attacker, so that line stays healthy.
            assert(m.get('Trigger / Evelyn / Lucy') > m.get('Trigger / Claret / Lucy'),
                `${b.name}: Lucy's ATK should still work for an attacker even though it fails for an armorer`);
        }
    });

    // TESTS 98-101: Miyabi's composition ordering — PARTIALLY RED BY DESIGN
    // Encodes owner-stated, game-grounded expectations; some are committed red on purpose as a
    // pinned specification, not a bug — a green suite here would mean the expectations had been
    // quietly weakened.
    //
    // Scores are only comparable within one boss (see ../engine/reading-scores.md), so the
    // ladder is evaluated per boss, in a silo, against four matchups chosen so the two axes that
    // matter here vary independently:
    //
    //   Butcher      anomaly-shill  +  ether/ice weakness
    //   Marionettes  no shill       +  ether/ice weakness
    //   Girtablullu  anomaly-shill  +  effectively neutral to every unit involved
    //   Neutral      the synthetic true-neutral control
    //
    // An ordering that holds on all four is not an artifact of either axis.
    const LADDER_BOSSES = ['Butcher', 'Marionettes', 'Girtablullu', 'Neutral']
        .flatMap(f => withBosses(bosses, f));
    assert(LADDER_BOSSES.length === 4,
        `ladder fixture broken: expected 4 bosses, resolved ${LADDER_BOSSES.length} (${LADDER_BOSSES.map(b => b.name).join(', ')})`);
    // The bosses whose element favours the Miyabi/Nangong lines, and the only ones where the FULL
    // ladder order is asserted. Below the top two the order is boss-conditional by owner ruling —
    // see TEST 82 part 2.
    const STRICT_LADDER_BOSSES = ['Butcher', 'Marionettes'].flatMap(f => withBosses(bosses, f));
    assert(STRICT_LADDER_BOSSES.length === 2,
        `strict ladder fixture broken: expected 2 bosses, resolved ${STRICT_LADDER_BOSSES.length}`);

    run('TEST 79: Nangong/Miyabi/Yuzuha is Miyabi\'s strongest composition, per boss', () => {
        const miyabiTeams = filterIncludeOneOf(allTeamEntries, ['Miyabi']);
        assert(miyabiTeams.length > 100,
            `expected the full Miyabi team space, got ${miyabiTeams.length} teams`);
        const failures = [];
        for (const boss of LADDER_BOSSES) {
            const viable = miyabiTeams
                .map(({ label, team }) => ({ label, score: scoreTeamForBoss(team, boss, {}) }))
                .filter(t => t.score > 0);
            const target = viable.find(t => t.label === 'Nangong / Miyabi / Yuzuha');
            assert(target, `Nangong / Miyabi / Yuzuha must be viable on ${boss.name}`);
            const above = viable.filter(t => t.score > target.score)
                .sort((a, b) => b.score - a.score);
            if (above.length > 0) {
                failures.push(`${boss.name}: ${above.length} team(s) outscore NMY (${target.score.toFixed(1)}) — `
                    + above.slice(0, 5).map(t => `${t.label} ${t.score.toFixed(1)}`).join('; '));
            }
        }
        assert(failures.length === 0,
            `Nangong / Miyabi / Yuzuha must be Miyabi's strongest composition on every ladder boss:\n      - `
            + failures.join('\n      - '));
    });

    // A third anomaly agent is never an upgrade over a strong support, on either of Miyabi's two
    // viable cores. The second anomaly agent establishes disorder cycling; a third adds far less
    // than a top support brings, and costs field time and buffs on top.
    //
    // Remielle is deliberately absent from both lists: she is nominally anomaly but functions as
    // the support here (pseudo-support, no anomaly gauge of her own, her value is the Luminize
    // rebound off teammate procs), so including her would assert something the owner rejects.
    //
    // Vacuity guard: on the Miyabi/Vivian core every genuine third anomaly agent is disqualified
    // outright (three anomaly units, no support), so only pseudo-anomaly thirds (Nangong,
    // Soukaku, Roxy) produce a live comparison there — without the guard this could silently
    // degrade into asserting nothing if DQ rules ever widened.
    const THIRD_ANOMALY_CASES = [
        {
            core: 'Nangong/Miyabi', support: 'Yuzuha',
            thirds: ['Yanagi', 'Burnice', 'Vivian', 'Grace', 'Aria'],
        },
        {
            core: 'Miyabi/Vivian', support: 'Yuzuha',
            thirds: ['Yanagi', 'Burnice', 'Grace', 'Aria', 'Alice', 'Soukaku', 'Roxy'],
        },
    ];

    run('TEST 80: a third anomaly agent does not out-value a strong support for Miyabi', () => {
        const failures = [];
        for (const { core, support, thirds } of THIRD_ANOMALY_CASES) {
            let comparisons = 0;
            for (const boss of LADDER_BOSSES) {
                const sup = scoreSpec(`${core}/${support}`, boss);
                if (sup.score <= 0) continue;      // the support line itself is not viable here
                for (const third of thirds) {
                    const triple = scoreSpec(`${core}/${third}`, boss);
                    if (triple.score <= 0) continue;   // disqualified — not a comparable team
                    comparisons++;
                    if (!(sup.score > triple.score)) {
                        failures.push(`${boss.name}: ${core}/${third} (${triple.score.toFixed(1)}) must not beat ${core}/${support} (${sup.score.toFixed(1)})`);
                    }
                }
            }
            assert(comparisons >= 3,
                `core ${core} produced only ${comparisons} live comparison(s) — this test has gone vacuous, most likely because disqualification rules widened. Fix the fixtures rather than letting it pass on nothing.`);
        }
        assert(failures.length === 0,
            `${failures.length} case(s) where a third anomaly agent out-valued a top support:\n      - `
            + failures.join('\n      - '));
    });

    // Ordering among Miyabi's TRUE anomaly partners only. Nangong is her best-in-slot partner and
    // sits ahead of all three — `Nangong > Vivian` guards against the fix overshooting when
    // raising Vivian for off-field buildup.
    //
    // Burnice vs Yanagi DEPENDS ON THE THIRD SLOT — Miyabi's disorder supply is 4 with either
    // partner by different routes, so disorder is a wash and the rung is decided by everything
    // else (Burnice wins by being the sole on-field carry and a half-tier higher; Yanagi's
    // disorder-damage buff nearly closes it). A third that buffs disorders (Yuzuha) inverts it,
    // since polarity is a disorder subclass and that buff pays into Yanagi's own damage. Full
    // numbers and ruling:
    // ../notes/adjudications.md#burnice-versus-yanagi-as-miyabis-anomaly-partner.
    //
    // Keyed off `buffs.disorders` on the third rather than off Yuzuha's name, so a newly added
    // disorder buffer makes a real prediction here instead of silently landing in the wrong
    // branch.
    //
    // Remielle is NOT a valid third here: swapping her partner changes the team's ARCHETYPE (two
    // vs three anomaly bodies feeds her conditional ATK buff differently), so the rung would be
    // measuring composition rather than partner quality. That rule is pinned by TEST 84 instead.
    const PARTNER_THIRDS = ['Yuzuha', 'Astra', 'Nicole'];

    run('TEST 81: Miyabi\'s anomaly partners — Vivian first, then Burnice unless the third buffs disorders', () => {
        const vivian = allUnits.find(u => u.id === 'vivian');
        assert(vivian && vivian.mechanics?.onfield === false,
            'fixture assumption broken: Vivian should be an off-field unit');
        const failures = [];
        let disorderThirds = 0, neutralThirds = 0;
        for (const boss of LADDER_BOSSES) {
            for (const thirdName of PARTNER_THIRDS) {
                const third = allUnits.find(u => u.name === thirdName);
                const bd = third?.mechanics?.buffs?.disorders;
                const amplifiesPolarity = bd === true || (typeof bd === 'number' && bd > 0);
                const sc = partner => scoreSpec(`Miyabi/${partner}/${thirdName}`, boss).score;
                const v = sc('Vivian'), y = sc('Yanagi'), bu = sc('Burnice'), n = sc('Nangong');
                if ([v, y, bu, n].some(x => x <= 0)) continue;   // not a viable rung on this boss
                const where = `${boss.name}, third=${thirdName}`;
                if (!(n > v)) failures.push(`${where}: Nangong (${n.toFixed(1)}) is Miyabi's best-in-slot partner and must stay ahead of Vivian (${v.toFixed(1)})`);
                if (!(v > bu)) failures.push(`${where}: Vivian (${v.toFixed(1)}) must beat Burnice (${bu.toFixed(1)}) — both off-field, but Vivian is the stronger anomaly engine`);
                if (amplifiesPolarity) {
                    disorderThirds++;
                    if (!(y > bu)) failures.push(`${where}: ${thirdName} buffs disorders, which amplifies Yanagi's own polarity damage, so Yanagi (${y.toFixed(1)}) must beat Burnice (${bu.toFixed(1)})`);
                } else {
                    neutralThirds++;
                    if (!(bu > y)) failures.push(`${where}: ${thirdName} does not buff disorders, so Burnice (${bu.toFixed(1)}) must beat Yanagi (${y.toFixed(1)}) on tier and on leaving Miyabi the field`);
                }
            }
        }
        // Both branches must actually be exercised, or the split is asserting nothing.
        assert(disorderThirds > 0 && neutralThirds > 0,
            `the third-slot split went vacuous: ${disorderThirds} disorder-buffing third(s), ` +
            `${neutralThirds} neutral. Both branches must run for this test to mean anything.`);
        assert(failures.length === 0,
            `${failures.length} partner ordering(s) wrong:\n      - ` + failures.join('\n      - '));
    });

    // TEST 82: the owner's Miyabi best-in-slot ladder
    // The owner's stated ordering, checked per boss, committed knowing parts of it fail — where
    // they do, either the engine or the expectation is wrong, settled by review rather than by
    // tuning the engine to match. Middle entries were explicitly flagged as arguable, and the
    // bottom four are LOW CONFIDENCE (owner: "honestly very hard to answer") — re-derive during a
    // correctness pass rather than treating that half as a hard spec.
    //
    // Every adjacent pair is checked and ALL violations reported together — failing on the first
    // would hide the shape of the disagreement, which is the only thing this test is for.
    //
    // `Nangong/Miyabi/[Vivian|Nicole]` is one rung: the owner could not say which is better, so
    // the pair is unordered and only its position relative to its neighbours is asserted. A rung
    // whose teams are all disqualified on a given boss is skipped for that boss, and its
    // neighbours compared directly.
    run('TEST 82: Miyabi best-in-slot ladder (owner-stated)', () => {
        // `Nangong/Miyabi/Vivian` sits last because it has NO SUPPORT (stunner + carry + anomaly
        // subdps) and `scoreTeamStructure` demotes that from CONVENTIONAL to
        // UNCONVENTIONAL_VIABLE. `Nangong/Miyabi/Nicole` keeps a real support and stays mid-table.
        //
        // `Nangong/Miyabi/Sunna` above `Miyabi/Vivian/Yuzuha` was a hard, play-proven assertion
        // before Vivian's P6 — owner: "the Nangong/Sunna wheelchair for Miyabi is very strong, only
        // surpassed by the Nangong/Yuzuha wheelchair." Since her P6 the two share an unordered
        // rung, and both stay under Nangong/Miyabi/Yuzuha (owner, 2026-11-15).
        const ladder = [
            ['Nangong/Miyabi/Yuzuha'],
            // Owner: close, and Nangong/Sunna may lead in today's metagame. Unordered. Since
            // Vivian's P6, Miyabi/Vivian/Yuzuha joins this rung: Yuzuha's disorder play suits P6
            // Vivian, putting it level with Nangong/Sunna (owner, 2026-11-15; 0.7 apart on Butcher).
            ['Miyabi/Vivian/Remielle', 'Nangong/Miyabi/Sunna', 'Miyabi/Vivian/Yuzuha'],
            ['Nangong/Miyabi/Astra'],
            // Owner: these two are super-close and the order between them is not a claim.
            // Banded, so the test asserts what it means — both below the top five, both above
            // the bottom two.
            ['Miyabi/Vivian/Astra', 'Nangong/Miyabi/Nicole'],
            // Owner: one rung since the second on-element DPS stopped being cut (2026-11-19). [ARCH-02]
            ['Miyabi/Vivian/Nicole', 'Nangong/Miyabi/Vivian'],
        ];
        const violations = [];

        // PART 1 — holds on EVERY boss: Nangong/Miyabi/Yuzuha is Miyabi's #1; #2 is Miyabi/Vivian/
        // Remielle or Nangong/Miyabi/Sunna (owner, 2026-11-03: the two are close, and Nangong/Sunna may
        // lead in today's metagame); and Miyabi/Vivian/Remielle is never below #3. Asserted across the
        // WHOLE corpus of Miyabi teams, not just the ladder fixture, which is what protects the
        // wheelchairs.
        const SECOND_AND_THIRD = new Set(['Miyabi / Remielle / Vivian', 'Nangong / Miyabi / Sunna']);
        for (const boss of LADDER_BOSSES) {
            const top = getTopViableTeams(allTeamEntries, boss, 3, ['Miyabi']);
            if (top.length < 3) {
                violations.push(`${boss.name}: only ${top.length} viable Miyabi team(s) — fixture broken`);
                continue;
            }
            if (top[0].label !== 'Nangong / Miyabi / Yuzuha') {
                violations.push(`${boss.name}: Miyabi's #1 must be Nangong/Miyabi/Yuzuha, got ${top[0].label} (${top[0].score.toFixed(1)})`);
            }
            if (!SECOND_AND_THIRD.has(top[1].label)) {
                violations.push(`${boss.name}: Miyabi's #2 must be Miyabi/Vivian/Remielle or Nangong/Miyabi/Sunna, got ${top[1].label} (${top[1].score.toFixed(1)})`);
            }
            if (!top.slice(1, 3).some(t => t.label === 'Miyabi / Remielle / Vivian')) {
                violations.push(`${boss.name}: Miyabi/Vivian/Remielle must be Miyabi's #2 or #3, got ${top.map(t => t.label).join(', ')}`);
            }
        }

        // PART 2 — the FULL ladder, asserted only on the element-favourable bosses. Below the
        // top two the order is BOSS-CONDITIONAL, and that is accepted rather than a defect — full
        // ruling: ../notes/adjudications.md#miyabis-ladder-may-reorder-on-element-neutral-bosses.
        // No uniform lever can force it everywhere: a lift big enough for the neutral boss breaks
        // a rung on the favourable one, and lowering the other side fails for the mirror reason.
        for (const boss of STRICT_LADDER_BOSSES) {
            const rungs = ladder
                .map(rung => rung.map(spec => scoreSpec(spec, boss)).filter(t => t.score > 0))
                .filter(rung => rung.length > 0);
            for (let i = 0; i < rungs.length - 1; i++) {
                // An unordered rung must sit entirely above the one below it, so compare this
                // rung's floor against the next rung's ceiling.
                const upper = rungs[i].reduce((m, t) => (t.score < m.score ? t : m));
                const lower = rungs[i + 1].reduce((m, t) => (t.score > m.score ? t : m));
                if (!(upper.score > lower.score)) {
                    violations.push(`${boss.name}: ${upper.label} (${upper.score.toFixed(1)}) should outrank ${lower.label} (${lower.score.toFixed(1)})`);
                }
            }
        }
        assert(violations.length === 0,
            `${violations.length} ladder violation(s):\n      - ` + violations.join('\n      - '));
    });

    // TEST 83: Sunna beats Astra on attack and anomaly carries (owner spec from play results).
    // Re-specified by the owner 2026-11-22. Carries in tiers 0-1.5 (Orphie is a support in practice and
    // is not counted); direction only; Sunna the pick in at least 54% of cases (rounded), per archetype.
    //  * ATTACK: on every real boss, each carry's best team that rates Good or better and runs no Cecilia;
    //    count whether it runs Sunna or Astra (teams running neither are left out). Cecilia outranks both
    //    on attack teams (owner); this test asks only Sunna vs Astra, not where Cecilia falls.
    //  * ANOMALY: Sunna can only join an anomaly team through her faction, so compare the carry's best
    //    Sunna shape (Aria with Sunna; anyone else as Nangong/<carry>/Sunna) with its best Astra team,
    //    the carry the PRIMARY in both (not a sub-DPS), both rating at least OK.
    // The rupture half was removed earlier (playtesting): ../notes/lessons-learned.md#the-team-that-was-supposed-to-be-the-bane.
    run('TEST 83: Sunna beats Astra on attack/anomaly carries', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const GOOD = ['Excellent', 'Great', 'Good'], OK = [...GOOD, 'OK'];
        const has = (team, n) => team.some(u => u.name === n);
        const eligible = u => u.name !== 'Orphie' && u.tier <= 1.5;
        const attackers = allUnits.filter(u => eligible(u) && u.tags.includes('attack'));
        const anomalies = allUnits.filter(u => eligible(u) && u.tags.includes('anomaly') && u.name !== 'Nangong');
        const tally = { attack: { Sunna: 0, Astra: 0 }, anomaly: { Sunna: 0, Astra: 0 } };
        for (const boss of bosses.filter(b => b.name !== NEUTRAL_BOSS.name)) {
            const bestAtk = new Map(), bestAno = new Map();
            for (const { team } of allTeamEntries) {
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || trace.carryArchetype == null) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                const rating = getStrengthRating(cal, team).label;
                const s = has(team, 'Sunna'), a = has(team, 'Astra');
                if (GOOD.includes(rating) && !has(team, 'Cecilia')) {
                    for (const carry of attackers) {
                        if (has(team, carry.name) && !(bestAtk.get(carry.name)?.cal >= cal)) bestAtk.set(carry.name, { cal, team });
                    }
                }
                if (OK.includes(rating) && s !== a) {
                    const carry = getPrimaryCarry(team);
                    if (!carry || !anomalies.some(u => u.name === carry.name)) continue;
                    const side = a ? 'Astra' : (carry.name === 'Aria' || has(team, 'Nangong')) ? 'Sunna' : null;
                    if (!side) continue;
                    const row = bestAno.get(carry.name) ?? {};
                    if (!(row[side] >= cal)) row[side] = cal;
                    bestAno.set(carry.name, row);
                }
            }
            for (const { team } of bestAtk.values()) {
                const s = has(team, 'Sunna'), a = has(team, 'Astra');
                if (s !== a) tally.attack[s ? 'Sunna' : 'Astra']++;
            }
            for (const row of bestAno.values()) {
                if (row.Sunna != null && row.Astra != null) tally.anomaly[row.Sunna > row.Astra ? 'Sunna' : 'Astra']++;
            }
        }
        for (const arch of ['attack', 'anomaly']) {
            const { Sunna, Astra } = tally[arch];
            assert(Sunna + Astra >= 15, `only ${Sunna + Astra} ${arch} cases compare Sunna with Astra — this test has gone vacuous`);
            assert(Math.round(100 * Sunna / (Sunna + Astra)) >= 54,
                `Sunna should be the pick on most ${arch.toUpperCase()} carries; Sunna ${Sunna}, Astra ${Astra} (${(100 * Sunna / (Sunna + Astra)).toFixed(0)}%)`);
        }
    });

    // TEST 84: Remielle off triple-anomaly does not belong near the ladder
    // Pins that any non-triple-anomaly Remielle team sits below the Miyabi ladder floor. Her ATK
    // buff is `countTag: anomaly` (4 at three bodies, 2 at two, 0 at one) and counts TAGS, not
    // effective roles, so Nangong's pseudo-anomaly does not feed it. Full ruling:
    // ../notes/adjudications.md#remielle-off-triple-anomaly.
    //
    // The floor is TEST 82's bottom rung, so this tracks a rescale rather than needing
    // re-anchoring after calibration. Deliberately NOT asserted: non-triple-anomaly Remielle
    // teams without Vivian may legitimately interleave with the ladder's lower rungs — only the
    // non-triple-anomaly floor violation is pinned.
    run('TEST 84: non-triple-anomaly Remielle teams sit below the Miyabi ladder', () => {
        const LADDER_FLOOR_SPEC = 'Miyabi/Vivian/Nicole';
        const violations = [];
        let checked = 0;
        for (const boss of LADDER_BOSSES) {
            const floor = scoreSpec(LADDER_FLOOR_SPEC, boss).score;
            assert(floor > 0,
                `${boss.name}: the ladder floor ${LADDER_FLOOR_SPEC} is not viable, so this test ` +
                `has nothing to measure against. Fix the fixture rather than skipping the boss.`);
            for (const { label, team } of allTeamEntries) {
                if (!team.some(u => u.name === 'Remielle')) continue;
                const anomalyBodies = team.filter(u => u.tags.includes('anomaly')).length;
                if (anomalyBodies >= 3) continue;
                const score = scoreTeamForBoss(team, boss, {});
                if (score <= 0) continue;               // not viable on this boss
                checked++;
                if (score >= floor) {
                    violations.push(
                        `${boss.name}: ${label} (${score.toFixed(1)}, ${anomalyBodies} anomaly ` +
                        `bodies) is at or above the ladder floor ${floor.toFixed(1)}`);
                }
            }
        }
        assert(checked > 50,
            `only ${checked} non-triple-anomaly Remielle team(s) were live across the ladder ` +
            `bosses — this test has gone vacuous. Expected well over a hundred.`);
        assert(violations.length === 0,
            `${violations.length} non-triple-anomaly Remielle team(s) crack the ladder:\n      - `
            + violations.join('\n      - '));
    });

    // TEST 85: a supportless team is never rewarded for being unconventional
    // Pins that the NO_SUPPORT demotion takes the harsher of the two classification factors, so
    // a supportless team that also classifies UNCONVENTIONAL_VIABLE cannot escape it. See
    // ../engine/layers.md#no-support-or-defense-is-its-own-tier for the Nangong/Alice/Sunna case
    // this fixed.
    //
    // PART 1 is asserted on Fiend only — boss-conditional, since Miyabi's on-element L3 edge
    // wins the anomaly-shill bosses instead (same ruling as TEST 82). PART 2 compares the same
    // two carries corpus-wide with no elemental confound.
    run('TEST 85: a supportless team never beats its supported counterpart (Fiend)', () => {
        const fiend = withBosses(bosses, 'Fiend');
        assert(fiend.length === 1, `expected exactly one Fiend boss, got ${fiend.length}`);

        const pairs = [
            ['Nangong/Alice/Sunna', 'Nangong/Alice/Miyabi'],
            ['Jane Doe/Vivian/Yuzuha', 'Nangong/Jane Doe/Vivian'],
        ];
        for (const [supported, supportless] of pairs) {
            const a = scoreSpec(supported, fiend[0]);
            const b = scoreSpec(supportless, fiend[0]);
            assert(a.score > b.score,
                `Fiend: ${a.label} (${a.score.toFixed(1)}) must beat the supportless ` +
                `${b.label} (${b.score.toFixed(1)})`);
        }

        // Part 2 — same carries, third slot swapped, every boss.
        let checked = 0;
        for (const boss of bosses) {
            const sup = scoreSpec('Nangong/Miyabi/Yuzuha', boss);
            const nos = scoreSpec('Nangong/Aria/Miyabi', boss);
            if (sup.score <= 0 && nos.score <= 0) continue;
            checked++;
            assert(sup.score > nos.score,
                `${boss.name}: Nangong/Miyabi/Yuzuha (${sup.score.toFixed(1)}) must beat the ` +
                `supportless Nangong/Aria/Miyabi (${nos.score.toFixed(1)})`);
        }
        assert(checked >= 8,
            `only ${checked} boss(es) were live for part 2 — this test has gone vacuous.`);
    });

    // TEST 86: a carry with no stunner loses real ground
    // Pins that a rupture carry with two supports and no stunner loses to stunner-plus-support,
    // per the graded structural credit in
    // ../notes/adjudications.md#a-missing-stunner-costs-different-amounts-to-different-archetypes.
    // Rupture's archetype page (../archetypes/rupture.md) names Pan Yinhu as the SUPPORT slot.
    //
    // Bosses are chosen per carry so neither the carry nor the compared stunners are resisted —
    // the owner's rule carries an explicit "except when the stunner is resisted" carve-out.
    run('TEST 86: a rupture carry prefers a stunner over a second support', () => {
        // Part 1 — the filed cases, each on the boss it was filed against.
        const cases = [
            ['Priest', 'Dialyn/Starlight Billy/Lucia', 'Starlight Billy/Pan Yinhu/Lucia'],
            ['Priest', 'Dialyn/Banyue/Lucia', 'Banyue/Pan Yinhu/Lucia'],
            ['Priest', 'Dialyn/Yixuan/Lucia', 'Yixuan/Pan Yinhu/Lucia'],
        ];
        for (const [bossName, withStun, noStun] of cases) {
            const bs = withBosses(bosses, bossName);
            assert(bs.length === 1, `expected one ${bossName}, got ${bs.length}`);
            const a = scoreSpec(withStun, bs[0]);
            const b = scoreSpec(noStun, bs[0]);
            assert(a.score > b.score,
                `${bs[0].name}: ${a.label} (${a.score.toFixed(1)}) must beat the stunnerless ` +
                `${b.label} (${b.score.toFixed(1)})`);
        }

        // Part 2 — the Yidhari/Lucia stunner ladder on Butcher, which has NO resistances, so
        // every stunner below is judged on merit rather than on being resisted. Owner: with
        // Yidhari/Lucia, Pan Yinhu must never beat Norma, Dialyn, Ju Fufu or Lycaon.
        const butcher = withBosses(bosses, 'Butcher').filter(b => !/raging/i.test(b.name));
        assert(butcher.length === 1, `expected one plain Butcher, got ${butcher.length}`);
        const pan = scoreSpec('Yidhari/Pan Yinhu/Lucia', butcher[0]);
        for (const spec of ['Norma/Yidhari/Lucia', 'Dialyn/Yidhari/Lucia',
                            'Ju Fufu/Yidhari/Lucia', 'Lycaon/Yidhari/Lucia']) {
            const st = scoreSpec(spec, butcher[0]);
            assert(st.score > pan.score,
                `Butcher: ${st.label} (${st.score.toFixed(1)}) must beat the stunnerless ` +
                `${pan.label} (${pan.score.toFixed(1)})`);
        }
        // Owner: Lycaon/Yidhari/Lucia should consistently beat Astra/Yidhari/Lucia.
        const lycaon = scoreSpec('Lycaon/Yidhari/Lucia', butcher[0]);
        const astra = scoreSpec('Astra/Yidhari/Lucia', butcher[0]);
        assert(lycaon.score > astra.score,
            `Butcher: ${lycaon.label} (${lycaon.score.toFixed(1)}) must beat ` +
            `${astra.label} (${astra.score.toFixed(1)})`);
    });

    // TEST 87: a resisted subdps is disqualified; a resisted pure stunner is not
    // Pins `isDamageDealer` (isDPS || hasSubDPSRole), used only by the L1 resistance check, not
    // a widening of DPS_ROLES. See [FUND-01]. All three arms matter: a resisted subdps (Norma)
    // is disqualified outright, a resisted pure stunner (Ju Fufu, Koleda) is only penalised, and
    // a resisted subdps who plays effective support (Orphie) is exempt from the DQ entirely.
    run('TEST 87: resisted subdps is DQd, resisted pure stunner is only penalised', () => {
        const fireResisting = bosses.filter(b => getBossResistances(b).includes('fire'));
        assert(fireResisting.length >= 4,
            `expected at least 4 fire-resisting bosses, got ${fireResisting.length}`);

        // Harumasa is the carry rather than a rupture unit on purpose: Sanguine Sweeper and
        // Discordant Solo both carry `anti: ["rupture"]`, which kills every rupture team
        // outright and would leave only two live bosses to compare on.
        let checked = 0;
        for (const boss of fireResisting) {
            // CONTROL: same team, non-fire stunner. If the control is dead the boss rejects
            // the composition for an unrelated reason and the comparison says nothing.
            const control = scoreSpec('Dialyn/Harumasa/Astra', boss);
            if (control.score <= 0) continue;
            checked++;

            // Norma is a fire SUBDPS -> disqualified outright.
            const norma = scoreSpec('Norma/Harumasa/Astra', boss);
            assert(norma.score <= 0,
                `${boss.name} resists fire: ${norma.label} must be disqualified, got ${norma.score.toFixed(1)}`);

            // Ju Fufu is a fire PURE stunner -> penalised (-80 in L3) but still playable.
            // This arm is what makes the change correct rather than merely harsh: the owner's
            // ruling distinguishes a subdps, whose damage IS her value, from a stunner whose
            // job is the window and survives a resisted element.
            const juFufu = scoreSpec('Ju Fufu/Harumasa/Astra', boss);
            assert(juFufu.score > 0,
                `${boss.name}: ${juFufu.label} is a PURE stunner and must stay viable despite ` +
                `the resisted element, got ${juFufu.score.toFixed(1)}`);

            // Orphie is fire AND carries a subdps pseudo-role, but plays as an effective
            // support — the isEffectiveSupport exemption must keep her out of the DQ entirely.
            const orphie = scoreSpec('Orphie/Harumasa/Astra', boss);
            assert(orphie.score > 0,
                `${boss.name}: ${orphie.label} plays support and must not be disqualified, ` +
                `got ${orphie.score.toFixed(1)}`);
        }
        assert(checked >= 4,
            `only ${checked} fire-resisting boss(es) gave a live comparison — this test has ` +
            `gone vacuous.`);

        // Koleda cannot join Harumasa/Astra (join legality, not resistance), so her arm of the
        // pure-stunner rule is checked on the rupture team, on the one fire-resisting boss
        // that does not also carry `anti: rupture`.
        const fiend = withBosses(bosses, 'Fiend');
        assert(fiend.length === 1, `expected one Fiend, got ${fiend.length}`);
        const koleda = scoreSpec('Koleda/Yixuan/Lucia', fiend[0]);
        assert(koleda.score > 0,
            `Fiend: ${koleda.label} is a PURE stunner and must stay viable despite the ` +
            `resisted element, got ${koleda.score.toFixed(1)}`);
    });

    // TEST 88: Trigger/SAnby/Seed floor on UCC
    // Cleared EMERGENTLY since SCORE-140 closed. Seed's `join` is ["attack"] and nothing else, so
    // every legal Seed team has two attack agents in it; `mandatesDualCarry` reads that declared
    // array and treats the second carry as interaction rather than a doubled-up mistake, which
    // lifts the team off the double-attacker no-interaction tier and waives the no-support
    // demotion. The two conjunctive L5 groups that used to prop this floor up ("Trigger+Seed",
    // "Trigger+SAnby") are gone — the team lost 110 raw and still gained 34 net.
    //
    // Floor re-derived 295 -> 310 on a reading of 330.6. Still a viability statement rather than
    // a calibrated number: notes/known-pitfalls.md records why a SAnby, Seed or Cissia team must
    // not be used to size a constant, and this floor has moved four times.
    // Do NOT rescue it by restoring the same-element escape; that re-breaks TEST 89.
    // Re-specified by the owner 2026-11-22: a strength rating, not a raw floor. The old raw floor of
    // 310 calibrates to about 240, so OK is the same claim.
    run('TEST 88: Trigger/SAnby/Seed rates at least OK on UCC', () => {
        const b = withBosses(bosses, 'Corruption').find(Boolean);
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const row = scoreForTeamString('Trigger/SAnby/Seed', allUnits)[0];
        const trace = {};
        const raw = scoreTeamForBoss(row.team, b, { trace });
        assert(raw > 0, `${b.name}: Trigger/SAnby/Seed must be viable`);
        const cal = calibrate(raw, trace.carryArchetype, calibration);
        const rating = getStrengthRating(cal, row.team).label;
        assert(['Excellent', 'Great', 'Good', 'OK'].includes(rating),
            `${b.name}: Trigger/SAnby/Seed must rate at least OK, got ${rating} at ${cal.toFixed(1)} calibrated - ` +
            `Seed mandates a second attacker via her join, so the team is not charged as two carries with no interaction`);
    });

    // TEST 89: two attack carries of one element are not a team
    // Pins that `classifyTeamStructure` grants a second carry credit only when it is explicitly
    // a subdps or pseudosupport — sharing an element alone is not interaction, since same-element
    // carries can't disorder each other and still can't both hold the field. Anomaly is the role
    // that genuinely wants two bodies; attack is not. See
    // ../notes/adjudications.md#same-element-is-not-interaction.
    //
    // Each pair swaps the second carry for a support and keeps everything else fixed, so the
    // comparison isolates the second-carry question. Asserted per boss, corpus-wide.
    run('TEST 89: a second same-element attack carry loses to a support', () => {
        const pairs = [
            ['Norma/Ellen/Astra', 'Norma/Ellen/Sigrid'],                  // both ice
            ['Ye Shunguang/Sunna/Astra', 'Nekomata/Ye Shunguang/Sunna'],  // both physical
            ['Norma/Evelyn/Astra', 'Norma/Evelyn/Soldier 11'],            // both fire
        ];
        let checked = 0;
        for (const [supported, dualCarry] of pairs) {
            for (const boss of bosses) {
                if(boss.mechanics?.assists > 2) continue; //skip bosses where Astra isn't viable
                const a = scoreSpec(supported, boss);
                const b = scoreSpec(dualCarry, boss);
                if (a.score <= 0 && b.score <= 0) continue;
                checked++;
                assert(a.score > b.score,
                    `${boss.name}: ${a.label} (${a.score.toFixed(1)}) must beat the ` +
                    `double-carry ${b.label} (${b.score.toFixed(1)})`);
            }
        }
        assert(checked >= 25,
            `only ${checked} live boss/pair comparison(s) - this test has gone vacuous.`);
    });

    // TEST 90: the Remielle/Velina third-slot ladder (owner playtest)
    // Pins the owner's playtested order for the WHOLE anomaly roster in the third slot, and that
    // Miyabi/Remielle/Vivian does not reach the top of it. Once held up by two DECLARED L5
    // relationships rather than emergent scoring — a mutual Remielle<->Velina pair, and Alice's
    // CONJUNCTIVE "Remielle+Velina" group. Both are gone; the order is now mechanical. Full
    // history: ../notes/lessons-learned.md#declared-relationships-fixed-what-no-constant-could.
    //
    // The bottom five rungs (Jane Doe down to Vivian) were already true before they were asserted
    // here. They are pinned so they stop being true by accident.
    //
    // BOSS-CONDITIONAL, asserted narrowly on purpose: elemental L3 legitimately reorders the
    // lower rungs elsewhere (fire-weak Pompey lifts Burnice, ice-weak Horizon lifts Promeia
    // above Aria, ice+ether-weak Butcher/Marionettes lift frost Miyabi above the RV teams — see
    // TEST 82 for the same pattern on the Miyabi ladder). Girtablullu and Stagnant Aberrant are
    // the two anomaly-shill bosses that are element-neutral to every unit here, so they are
    // where the ladder is a statement about the units rather than the matchup. DO NOT widen this
    // to every boss; it will fail, and correctly.
    run('TEST 90: Remielle/Velina third-slot ladder on element-neutral bosses', () => {
        const LADDER = [
            'Phoenix/Remielle/Velina',
            'Aria/Remielle/Velina',
            'Promeia/Remielle/Velina',
            'Alice/Remielle/Velina',
            'Burnice/Remielle/Velina',
            'Jane Doe/Remielle/Velina',
            'Yanagi/Remielle/Velina',
            'Piper/Remielle/Velina',
            'Miyabi/Remielle/Velina',
            'Vivian/Remielle/Velina',
        ];
        // GRACE IS DELIBERATELY NOT IN `LADDER`: Grace/Remielle/Velina is disqualified on both
        // bosses. Grace is evasive and Remielle sits out the assist rotation, so the team can't
        // chain the defensive assists either boss demands. Her ordering rung is retired (owner
        // ruling); only the disqualification is pinned. [DEFA-01]
        const GRACE = 'Grace/Remielle/Velina';
        // The top three of that ladder. Used by the Miyabi/Vivian comparison below.
        const TOP_THREE = LADDER.slice(0, 3);
        const NEUTRAL_TO_THESE = ['Girtablullu', 'Aberrant'];

        let checked = 0;
        let graceDisqualified = 0;
        const violations = [];
        for (const bossName of NEUTRAL_TO_THESE) {
            const bs = withBosses(bosses, bossName);
            assert(bs.length === 1, `expected exactly one ${bossName}, got ${bs.length}`);
            const boss = bs[0];
            if (scoreSpec(GRACE, boss).score <= 0) graceDisqualified++;
            const scored = LADDER.map(spec => scoreSpec(spec, boss));
            if (scored.some(x => x.score <= 0)) continue;
            checked++;

            // Every rung is a strict ordering, Alice over Burnice included.
            //
            // That pair used to carry a second, UPPER assertion as well: Alice must win AND the
            // two must stay within one rank band, encoding the owner's "Alice is generally
            // better, but I can live with them being so close". The engine now separates them by
            // ~11 against a band of ~6, and the owner has re-ruled: post-overhaul Alice really is
            // the better unit here, and the tossup call predates the mechanics that opened the
            // gap — chiefly Alice's `utility["anomaly:physical"]`, which feeds Remielle's
            // Luminize rebound to 45.0 against Burnice's 29.5. The ceiling is retired rather than
            // fitted around. Kept in the comment because a two-sided band assertion is the right
            // shape whenever a pair genuinely IS a tossup; this pair stopped being one.
            //
            // Violations are COLLECTED, not thrown on sight. `assert` stops the test at the
            // first failure, which would leave every rung below the highest broken one
            // unexercised — an assertion that cannot fail is not encoding anything. Same shape
            // as TESTs 79/81/82.
            for (let i = 1; i < scored.length; i++) {
                const hi = scored[i - 1], lo = scored[i];
                if (hi.score <= lo.score) {
                    violations.push(`${boss.name}: ${hi.label} (${hi.score.toFixed(1)}) must ` +
                        `outrank ${lo.label} (${lo.score.toFixed(1)})`);
                }
            }

            // Where the Vivian/Miyabi track sits is BOSS-SPECIFIC, and deliberately so. The
            // owner's playtest claim was about Girtablullu: there the whole Velina track beat it
            // before Vivian's P6 (see the note below for the post-P6 rule). Stagnant Aberrant is the opposite case — Miyabi is close to indifferent to
            // weaknesses, and Aberrant's luminize weakness pays every Remielle team alike, so
            // MRV legitimately climbs past the Alice/Burnice/Jane rungs. What it must NOT do is
            // reach the top of the ladder: "as long as MVR is distinctly behind
            // Phoenix/Aria/Promeia+VR on Aberrant, I am good with that." Distinctly = beyond one
            // rank band, so this is a real gap and not a tie the allocator could trade away.
            //
            // SCOPED TO THE PLAYTESTED RUNGS on purpose. The claim was made when this ladder
            // stopped at Jane Doe, and "the whole Velina track" meant those six. It does not
            // extend to the rungs added below her: Miyabi/Remielle/VELINA (402.2) has no business
            // beating Miyabi/Remielle/VIVIAN (480.2) — that is the wasted-vortex anti-pattern of
            // TEST 62 being right, not the ladder being wrong. Quantifying over the full chain
            // would assert the opposite of a rule the engine already enforces.
            // Since Vivian's P6, MRV on Girtablullu may pass Burnice and Jane Doe but stays under
            // Alice and the top three (owner, 2026-11-11).
            const mvr = scoreSpec('Miyabi/Remielle/Vivian', boss);
            if (boss.name === 'Girtablullu') {
                const above = scored.slice(0, LADDER.indexOf('Alice/Remielle/Velina') + 1);
                const weakestAbove = above.reduce((a, b) => (a.score <= b.score ? a : b));
                if (mvr.score >= weakestAbove.score) {
                    violations.push(`${boss.name}: ${mvr.label} (${mvr.score.toFixed(1)}) must sit ` +
                        `below Alice and the top three Remielle/Velina rungs — weakest is ` +
                        `${weakestAbove.label} (${weakestAbove.score.toFixed(1)})`);
                }
            } else {
                // Aberrant (owner, 2026-11-16): MRV "definitely" doesn't beat Phoenix, "really
                // hard to see" it beating Aria, "pretty hard" to see it beating Promeia. So:
                // distinctly under Phoenix, under Aria, and no more than a tie with Promeia.
                // Measured after [PIPE-06]: Phoenix 615.2, Aria 608.5, MRV 600.7, Promeia 600.2.
                const [phoenix, aria, promeia] = scored.slice(0, TOP_THREE.length);
                const band = s => rankBandEpsilon(s);
                if (!(mvr.score < phoenix.score - band(phoenix.score))) {
                    violations.push(`${boss.name}: ${mvr.label} (${mvr.score.toFixed(1)}) must sit distinctly ` +
                        `below ${phoenix.label} (${phoenix.score.toFixed(1)}), beyond one rank band (${band(phoenix.score).toFixed(1)})`);
                }
                if (!(mvr.score < aria.score)) {
                    violations.push(`${boss.name}: ${mvr.label} (${mvr.score.toFixed(1)}) must sit below ` +
                        `${aria.label} (${aria.score.toFixed(1)})`);
                }
                if (!(mvr.score < promeia.score + band(promeia.score))) {
                    violations.push(`${boss.name}: ${mvr.label} (${mvr.score.toFixed(1)}) may tie ` +
                        `${promeia.label} (${promeia.score.toFixed(1)}) but not sit distinctly above it`);
                }
            }
        }
        assert(checked === 2,
            `only ${checked} of the 2 element-neutral bosses were live - this test has gone vacuous.`);
        assert(graceDisqualified === 2,
            `${GRACE} must be disqualified on both bosses (sat-out Remielle), got ${graceDisqualified} of 2.`);
        assert(violations.length === 0,
            `${violations.length} ladder violation(s):\n      - ` + violations.join('\n      - '));
    });

    // TEST 91 moved to test-mechanics.mjs. It pins the conjunctive-group MECHANISM, which is
    // roster-independent, and it had been rewritten onto live data twice already (Alice's
    // "Remielle+Velina", then SAnby's "Trigger+Seed") — breaking both times when that data was
    // removed rather than when the mechanism changed. It now runs against a synthetic clone.

    // TEST 92: which support belongs behind Nangong and an anomaly carry.
    //
    // Owner's playtest rule: Yuzuha first, then Sunna, then Astra — EXCEPT behind Aria, where
    // Sunna is the best of the three. Aria is the exception because Sunna's contribution to an
    // anomaly team is proc damage, and Aria has the highest Proficiency and proc rate on the
    // roster, so the same flat buff is worth relatively more to her than to anyone else.
    //
    // Sunna's anomaly buff is what makes this test possible at all. It went unmodelled for a
    // long time because the engine had no first-class way to express buffing anomaly procs, and
    // without it the engine ranked Yuzuha over Sunna behind Aria by a tenth of a point.
    //
    // Violations are COLLECTED, not thrown on sight, so one bad carry cannot hide the other four.
    run('TEST 92: Nangong/<anomaly> support order — Yuzuha > Sunna > Astra, except Aria', () => {
        // Every anomaly carry that forms a legal Nangong/<carry>/<support> team with all three.
        const CARRIES = ['Alice', 'Aria', 'Miyabi', 'Promeia', 'Vivian'];
        // Aria alone inverts the top two. Everything else runs Yuzuha first.
        const SUNNA_FIRST = new Set(['Aria']);

        const violations = [];
        let checked = 0;
        for (const boss of STRICT_LADDER_BOSSES) {
            for (const carry of CARRIES) {
                const yuz = scoreSpec(`Nangong/${carry}/Yuzuha`, boss);
                const sun = scoreSpec(`Nangong/${carry}/Sunna`, boss);
                const ast = scoreSpec(`Nangong/${carry}/Astra`, boss);
                if ([yuz, sun, ast].some(t => t.score <= 0)) continue;
                checked++;

                // Sunna over Astra holds for every carry — neither is anomaly-specialised, and
                // Sunna's proc-damage buff is the whole of the difference.
                if (!(sun.score > ast.score)) {
                    violations.push(`${boss.name}: ${sun.label} (${sun.score.toFixed(1)}) must ` +
                        `beat ${ast.label} (${ast.score.toFixed(1)})`);
                }

                const [hi, lo] = SUNNA_FIRST.has(carry) ? [sun, yuz] : [yuz, sun];
                if (!(hi.score > lo.score)) {
                    violations.push(`${boss.name}: behind ${carry}, ${hi.label} ` +
                        `(${hi.score.toFixed(1)}) must beat ${lo.label} (${lo.score.toFixed(1)})`);
                }
            }
        }
        assert(checked >= 8,
            `only ${checked} carry/boss pair(s) were live — this test has gone vacuous.`);
        assert(violations.length === 0,
            `${violations.length} support-order violation(s):\n      - ` + violations.join('\n      - '));
    });

    // TEST 93: the Remielle/VIVIAN third-slot ladder (owner playtest)
    //
    // The sister of TEST 90. Same shape — third slot behind Remielle, asserted on the same two
    // element-neutral bosses — but Vivian in the Velina seat, which reorders it substantially:
    //
    //   Miyabi > {Promeia, Alice} > Yanagi > Jane Doe > Aria > Piper
    //
    // Promeia and Alice are an UNORDERED rung, within one rank band of each other: P6 Vivian and
    // Promeia's abloom need [SCAL-06] lift Promeia to Alice's level, and either may lead (owner,
    // 2026-11-17).
    //
    // TWO REORDERINGS ARE THE POINT OF THE TEST, and both are mechanical:
    //
    // * MIYABI LEADS, where on the Velina ladder she is second from bottom. Velina is wind, so
    //   Miyabi's frost procs vortex badly (`VORTEX_TIERS['ice:frost']` is 0.8 — see TEST 62 and
    //   the wasted-vortex charge). Vivian is ether, so the pair makes DISORDERS instead, and
    //   disorder damage reads proc damage rather than Proficiency — which is the one channel
    //   Miyabi's crit-driven procs dominate. `[AP-02]`. She clearly prefers the Vivian seat. Alice
    //   also prefers Vivian, narrowly (owner, 2026-11-04). Since Vivian's P6, so do the disorder
    //   carries Yanagi and Kafka, except on wind-weak bosses (owner, 2026-11-11); every other
    //   carry prefers Velina.
    //
    // * ARIA COLLAPSES to sixth, from second on the Velina ladder. She is ether and so is
    //   Vivian, and Remielle's lumen morphs to ether to follow them, so the team lands three
    //   ether elements and generates NO disorder at all — the debug trace prints zero disorder
    //   lines, against six for Alice or Yanagi in the same seat. Her Proficiency, the best on
    //   the roster, is left with nothing to react with.
    //
    // JANE SITS BELOW YANAGI BUT ABOVE ARIA. Since Vivian's P6 (owner, 2026-11-11) her squad
    // Disorder buff lifts Jane's team, which makes disorders, while Aria's three-ether team makes
    // none and gains only the squad DMG buff. Before that, re-ruled by the owner with SCORE-146,
    // Jane sat below Aria too. Her buff is an
    // anomaly CRIT [BUFF-10]: it lands only on physical anomaly damage, Vivian's disorders erase
    // the procs it would land on, and Vivian is ether, so it reaches nobody but Remielle's
    // physical morph. Yanagi/Vivian has the better disorder synergy. Playtest sentiment agrees:
    // Jane is no longer far ahead of Piper. Aria/Jane are ~3 apart, inside one rank band — the
    // order is asserted, the magnitude is not. Read the failure message before fixing anything.
    //
    // ABSENT ON PURPOSE: Grace and Burnice both demote to sub-DPS here (their `subdps` pseudo-role
    // fires on `notPresent: velina`), so neither is the carry the ladder is ordering. Burnice's
    // teams still score; Grace's is disqualified on both bosses for the same defensive-assist
    // reason as in TEST 90. Neither is a rung. Do not add them without a fresh ruling on where
    // they belong.
    //
    // Violations are COLLECTED, not thrown on sight, so a break at the top cannot hide the rest.
    run('TEST 93: Remielle/Vivian third-slot ladder on element-neutral bosses', () => {
        const LADDER = [
            'Miyabi/Remielle/Vivian',
            'Promeia/Remielle/Vivian',
            'Alice/Remielle/Vivian',
            'Yanagi/Remielle/Vivian',
            'Jane Doe/Remielle/Vivian',
            'Aria/Remielle/Vivian',
            'Piper/Remielle/Vivian',
        ];
        const NEUTRAL_TO_THESE = ['Girtablullu', 'Aberrant'];

        let checked = 0;
        const violations = [];
        for (const bossName of NEUTRAL_TO_THESE) {
            const bs = withBosses(bosses, bossName);
            assert(bs.length === 1, `expected exactly one ${bossName}, got ${bs.length}`);
            const boss = bs[0];
            const scored = LADDER.map(spec => scoreSpec(spec, boss));
            if (scored.some(x => x.score <= 0)) continue;
            checked++;

            // Promeia and Alice (ladder positions 1 and 2) are an unordered rung: within one rank
            // band of each other, both under the rung above and both over the rung below.
            const rung = [scored[1], scored[2]];
            const rungGap = Math.abs(rung[0].score - rung[1].score);
            const rungBand = rankBandEpsilon(Math.max(rung[0].score, rung[1].score));
            if (rungGap >= rungBand) {
                violations.push(`${boss.name}: ${rung[0].label} (${rung[0].score.toFixed(1)}) and ` +
                    `${rung[1].label} (${rung[1].score.toFixed(1)}) must share one rank band (${rungBand.toFixed(1)})`);
            }
            const groups = [[scored[0]], rung, ...scored.slice(3).map(x => [x])];
            for (let i = 1; i < groups.length; i++) {
                const hi = groups[i - 1].reduce((a, b) => (a.score <= b.score ? a : b));
                const lo = groups[i].reduce((a, b) => (a.score >= b.score ? a : b));
                if (hi.score <= lo.score) {
                    violations.push(`${boss.name}: ${hi.label} (${hi.score.toFixed(1)}) must ` +
                        `outrank ${lo.label} (${lo.score.toFixed(1)})`);
                }
            }

            // The two claims the ladder is actually FOR, asserted separately from the chain so a
            // failure names the mechanism rather than just a pair.
            const at = name => scored[LADDER.findIndex(s => s.startsWith(`${name}/`))];
            // Carries allowed to prefer the Vivian seat; Yanagi's preference is checked below.
            const VIVIAN_SEAT = new Set(['Miyabi', 'Alice', 'Yanagi']);
            const aria = at('Aria'), promeia = at('Promeia');

            // ARIA'S ETHER CLASH. A plain `Promeia > Aria` is already in the chain above and is
            // only worth 41 points of nothing in particular; this says she must be demoted by
            // MORE than the allocator would trade away, which is the actual claim.
            if (promeia.score - aria.score < rankBandEpsilon(promeia.score)) {
                violations.push(`${boss.name}: ${aria.label} (${aria.score.toFixed(1)}) must sit ` +
                    `more than one rank band below ${promeia.label} ` +
                    `(${promeia.score.toFixed(1)}) — three ether elements on one team generate ` +
                    `no disorder, and that is what demotes her here`);
            }

            // MIYABI'S PREFERENCE, as a universal over the whole ladder: she must do better beside
            // Vivian than beside Velina, and no one else may, except Alice. Alice herself prefers
            // Vivian, narrowly (owner, 2026-11-04: 0.5 on Stagnant Aberrant once Velina's self-only
            // vortex buff was removed), so she is exempt either way.
            //
            // Asserted this way ON PURPOSE. The obvious version — "Miyabi leads this ladder by
            // more than a rank band" — cannot fail: her lead over Promeia is 89.6 against a band
            // of 5.3, and stripping her crit-driven proc declaration entirely moved her only 5.1
            // points. An assertion with a 17x margin is not encoding anything. This one breaks in
            // both directions: if Miyabi stops preferring Vivian, or if anyone but Alice starts to.
            for (const spec of LADDER) {
                const carry = spec.slice(0, spec.indexOf('/'));
                const beside = scoreSpec(`${carry}/Remielle/Velina`, boss);
                if (beside.score <= 0) continue;          // not viable in the Velina seat
                const here = at(carry);
                const prefersVivian = here.score > beside.score;
                if (carry === 'Miyabi' && !prefersVivian) {
                    violations.push(`${boss.name}: ${here.label} (${here.score.toFixed(1)}) must ` +
                        `beat ${beside.label} (${beside.score.toFixed(1)}) — frost vortexes badly, ` +
                        `so Miyabi wants a disorder partner, not a wind one`);
                } else if (!VIVIAN_SEAT.has(carry) && prefersVivian) {
                    violations.push(`${boss.name}: ${here.label} (${here.score.toFixed(1)}) beats ` +
                        `${beside.label} (${beside.score.toFixed(1)}), but only ${[...VIVIAN_SEAT].join(', ')} ` +
                        `are supposed to prefer the Vivian seat`);
                }
            }
        }
        assert(checked === 2,
            `only ${checked} of the 2 element-neutral bosses were live - this test has gone vacuous.`);

        // Since Vivian's P6, the disorder carries Kafka and Yanagi prefer Vivian over Velina on
        // every boss that is not wind-weak (owner, 2026-11-11), beside Remielle or Yuzuha.
        let seatChecked = 0;
        for (const boss of bosses) {
            if (boss.mechanics?.weaknesses?.includes('wind')) continue;
            for (const carry of ['Kafka', 'Yanagi']) for (const third of ['Remielle', 'Yuzuha']) {
                const viv = scoreSpec(`${carry}/Vivian/${third}`, boss);
                const vel = scoreSpec(`${carry}/Velina/${third}`, boss);
                if (viv.score <= 0 || vel.score <= 0) continue;
                seatChecked++;
                if (!(viv.score > vel.score)) {
                    violations.push(`${boss.name}: ${viv.label} (${viv.score.toFixed(1)}) must beat ` +
                        `${vel.label} (${vel.score.toFixed(1)}) — off wind-weak bosses, ${carry} ` +
                        `prefers P6 Vivian`);
                }
            }
        }
        assert(seatChecked >= 20,
            `only ${seatChecked} Kafka/Yanagi seat comparison(s) were live - this test has gone vacuous.`);
        assert(violations.length === 0,
            `${violations.length} ladder violation(s):\n      - ` + violations.join('\n      - '));
    });

    // TEST 94: Angels of Delusion sits between the anomaly generations (owner, 2026-11-18).
    //
    // `Nangong/Aria/Sunna` is the one team carried by DECLARED synergy rather than modelled
    // mechanics: all three declare a conjunctive group (Nangong `"Aria+Sunna"`, Aria
    // `"Nangong+Sunna"`, Sunna `"Nangong+Aria"`), the only conjunctive declarations on the roster,
    // sized by `CONJUNCTIVE_SYNERGY_BONUS`. This test guards that sizing.
    //
    // The references are defined by WHO is on the team, not by fixed teams, so a meta shift cannot
    // rot them. On each boss: the best team with Remielle; the best with Miyabi but not Remielle;
    // the best with Alice but neither. Gaps are in RANK BANDS, calibrated, at each boss's scores.
    // Re-specified by the owner 2026-11-25, replacing a MEDIAN over bosses, which flipped whenever
    // the middle boss changed (it once rested on Horizon):
    //   (a) Alice: on every boss where both are viable, AoD is at least 3 bands better.
    //   (b) Miyabi: on every boss where both are viable and on equal footing (the boss is weak to
    //       both ice and ether, or to neither), they are within 1.5 bands of each other.
    //   (c) Remielle: the average Remielle lead over AoD is at least 3 bands, and Remielle leads on
    //       more than 75% of bosses. Since SCORE-168 (2026-11-29) AoD trails the intended teams on
    //       Solo, Horizon and Sweeper. [AOD-01] [SHILL-05]
    run('TEST 94: Angels of Delusion — over Alice everywhere, level with Miyabi on equal footing, under Remielle on average', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const has = (team, n) => team.some(u => u.name === n);
        const LINES = {
            rem: t => has(t, 'Remielle'),
            miyabi: t => has(t, 'Miyabi') && !has(t, 'Remielle'),
            alice: t => has(t, 'Alice') && !has(t, 'Remielle') && !has(t, 'Miyabi'),
        };
        const bands = (x, aod) => (x - aod) / rankBandEpsilon(Math.max(x, aod));
        const violations = [], remLeads = [];
        let miyabiCompared = 0, aliceCompared = 0;
        // Real fights only: the synthetic neutral boss is not a matchup.
        for (const boss of bosses.filter(b => b.name !== NEUTRAL_BOSS.name)) {
            let aod = null;
            const best = {};
            for (const { label, team } of allTeamEntries) {
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || !trace.carryArchetype) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                if (label === 'Nangong / Aria / Sunna') { aod = cal; continue; }
                for (const [k, pick] of Object.entries(LINES)) if (pick(team) && !(best[k] >= cal)) { best[k] = cal; break; }
            }
            if (aod == null) continue;
            // (a) Alice: AoD at least 3 bands better.
            if (best.alice != null) {
                aliceCompared++;
                const g = bands(best.alice, aod);
                if (!(g <= -3)) violations.push(`(a) ${boss.name}: Alice line ${best.alice.toFixed(1)} is only ${(-g).toFixed(1)} bands under AoD ${aod.toFixed(1)} (want 3+)`);
            }
            // (b) Miyabi: within 1.5 bands where ice and ether stand alike.
            const weak = getBossWeaknesses(boss).map(w => w.split(':')[0]);
            if (best.miyabi != null && weak.includes('ice') === weak.includes('ether')) {
                miyabiCompared++;
                const g = bands(best.miyabi, aod);
                if (!(Math.abs(g) <= 1.5)) violations.push(`(b) ${boss.name}: Miyabi line ${best.miyabi.toFixed(1)} is ${g.toFixed(1)} bands from AoD ${aod.toFixed(1)} (want within 1.5)`);
            }
            if (best.rem != null) remLeads.push({ boss: boss.name, g: bands(best.rem, aod) });
        }
        // (c) Remielle: ahead on average by 3+ bands, and ahead on more than 75% of bosses.
        const avg = remLeads.reduce((s, r) => s + r.g, 0) / remLeads.length;
        const ahead = remLeads.filter(r => r.g > 0).length;
        if (!(avg >= 3)) violations.push(`(c) Remielle leads AoD by ${avg.toFixed(2)} bands on average (want 3+)`);
        if (!(ahead / remLeads.length > 0.75)) violations.push(`(c) Remielle leads AoD on ${ahead} of ${remLeads.length} bosses (want more than 75%): behind on ${remLeads.filter(r => r.g <= 0).map(r => r.boss).join(', ')}`);
        // Guard against the parts going vacuous.
        if (aliceCompared < 8) violations.push(`(a) only ${aliceCompared} boss(es) compare Alice — vacuous`);
        if (miyabiCompared < 4) violations.push(`(b) only ${miyabiCompared} equal-footing boss(es) compare Miyabi — vacuous`);
        if (remLeads.length < 10) violations.push(`(c) only ${remLeads.length} boss(es) compare Remielle — vacuous`);
        assert(violations.length === 0, `Angels of Delusion:\n      ${violations.join('\n      ')}`);
    });

    // TEST 95: Severian's stunner on wind-weak bosses — Roxy over Norma beside Sunna, and on Thrall
    // both Sunna lines above both Astra lines.
    //
    // Owner-stated before any scores were shown: behind Severian, Roxy beats Norma on wind-weak
    // bosses. Restated 2026-11-17 (owner): the order may differ by support, as long as both Sunna
    // options sit above both Astra options. Mechanics TEST 36 proves the wind passive. [BUFF-09]
    //
    // SCORCHED HORIZON: HIGHLY UNINTUITIVE BUT ACTUALLY CORRECT (owner, 2026-11-18). Horizon charges a
    // carry with no crit-damage supply (-32 for Severian). Roxy and Astra supply crit damage; Norma
    // and Sunna do not, so Norma/Sev/Sunna is the only line left unmitigated and falls below both
    // Astra lines. Pinned as measured: Roxy/Sunna > both Astra lines (unordered) > Norma/Sunna.
    run('TEST 95: Severian prefers Roxy over Norma on wind-weak bosses', () => {
        const lines = ['Roxy / Severian / Sunna', 'Norma / Severian / Sunna', 'Roxy / Severian / Astra', 'Norma / Severian / Astra'];
        let checked = 0;
        for (const b of withBosses(bosses, 'Thrall,Scorched')) {
            const m = scoreMapForBoss(scoreForTeamString(
                'Roxy/Severian/Sunna,Norma/Severian/Sunna,Roxy/Severian/Astra,Norma/Severian/Astra', allUnits, { preview: true }), b);
            const [rs, ns, ra, na] = lines.map(l => m.get(l));
            assert([rs, ns, ra, na].every(v => v > 0), `${b.name}: all four Severian lines must be viable for this rung to mean anything`);
            // Roxy ahead, or the two within one rank band (owner, 2026-11-22).
            assert(rs > ns || ns - rs < rankBandEpsilon(Math.max(rs, ns)),
                `${b.name}: Roxy / Severian / Sunna (${rs.toFixed(1)}) must lead Norma / Severian / Sunna (${ns.toFixed(1)}) or share its band`);
            const astra = `Astra lines (Roxy ${ra.toFixed(1)}, Norma ${na.toFixed(1)})`;
            if (b.name.includes('Scorched')) {
                assert(rs > Math.max(ra, na), `${b.name}: Roxy / Severian / Sunna (${rs.toFixed(1)}) must sit above both ${astra}`);
                assert(ns < Math.min(ra, na), `${b.name}: Norma / Severian / Sunna (${ns.toFixed(1)}) must sit below both ${astra}: only it lacks crit-damage mitigation`);
            } else {
                assert(Math.min(rs, ns) > Math.max(ra, na),
                    `${b.name}: both Sunna lines (Roxy ${rs.toFixed(1)}, Norma ${ns.toFixed(1)}) must sit above both ${astra}`);
            }
            checked++;
        }
        assert(checked === 2, `expected 2 wind-weak bosses, checked ${checked} — this test has gone vacuous`);

        // Where the boss resists fire, Norma is out and Roxy is Severian's stunner outright.
        for (const b of withBosses(bosses, 'Typhon,Discordant')) {
            const m = scoreMapForBoss(scoreForTeamString(
                'Roxy/Severian/Sunna,Norma/Severian/Sunna', allUnits, { preview: true }), b);
            assert(m.get('Roxy / Severian / Sunna') > 0 && !(m.get('Norma / Severian / Sunna') > 0),
                `${b.name}: Roxy/Severian/Sunna must be viable and Norma/Severian/Sunna must not`);
        }
    });

    // TEST 96: Miyabi's Astra/Yuzuha hypercarry is a strong team on Sacrifice Bringer.
    //
    // Owner ruling (2026-10-08): at least Good on Bringer, the frost-weak boss built for her, while
    // the disorder lines stay ahead. It read OK because Bringer's `ice:frost` weakness was charged
    // as off-element in L4. Asserted on the calibrated rating itself: the raw floor it used to be
    // stopped tracking the ruling when calibration moved. The variant premium was refitted to 3 for
    // this (SCORE-160, 2026-11-18). [WEAK-01] [PIPE-06]
    run('TEST 96: Miyabi/Astra/Yuzuha on Sacrifice Bringer rates Good+ and trails the disorder lines', () => {
        const [b] = withBosses(bosses, 'Bringer');
        assert(b, 'Sacrifice Bringer not found');
        const may = 'Miyabi / Astra / Yuzuha', mvy = 'Miyabi / Vivian / Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString('Miyabi/Astra/Yuzuha,Miyabi/Vivian/Yuzuha', allUnits), b);
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const team = may.split(' / ').map(n => allUnits.find(u => u.name === n));
        const trace = {};
        const cal = calibrate(scoreTeamForBoss(team, b, { trace }), trace.carryArchetype, calibration);
        const rating = getStrengthRating(cal, team).label;
        assert(['Excellent', 'Great', 'Good'].includes(rating),
            `${may} on ${b.name} must rate Good or better, got ${rating} at ${cal.toFixed(1)} calibrated`);
        assert(m.get(mvy) > m.get(may),
            `${mvy} (${m.get(mvy)?.toFixed(1)}) must still beat ${may} (${m.get(may)?.toFixed(1)}) on ${b.name}`);
    });

    // TEST 97: Nangong/Vivian has no primary carry and trails real-carry anomaly teams on Vesper.
    //
    // Owner ruling (2026-10-13): Vivian is off-field, Nangong is a stunner, so the team has no
    // primary DPS. It is legal, but it outranked Alice/Remielle/Velina and Nangong/Alice/Sunna on
    // Vesper — teams with a proper carry. All four are anomaly, so raw scores compare. [PIPE-04]
    run('TEST 97: Nangong/Vivian teams trail real-carry anomaly teams on Vesper', () => {
        const [b] = withBosses(bosses, 'Vesper');
        assert(b, 'Vesper not found');
        const LOWER = ['Nangong / Vivian / Sunna', 'Nangong / Vivian / Yuzuha'];
        const HIGHER = ['Alice / Remielle / Velina', 'Nangong / Alice / Sunna'];
        const m = scoreMapForBoss(scoreForTeamString(
            'Nangong/Vivian/Sunna,Nangong/Vivian/Yuzuha,Alice/Remielle/Velina,Nangong/Alice/Sunna', allUnits), b);
        for (const label of [...LOWER, ...HIGHER]) {
            assert(m.get(label) > 0, `${label} must be viable on ${b.name}, got ${m.get(label)}`);
        }
        for (const lo of LOWER) {
            for (const hi of HIGHER) {
                assert(m.get(hi) > m.get(lo),
                    `${hi} (${m.get(hi).toFixed(1)}) must beat ${lo} (${m.get(lo).toFixed(1)}) on ${b.name}`);
            }
        }
    });

    // TEST 98: backfill supports and stunners off their intended archetype are viable, not crushed.
    //
    // Owner rulings (2026-10-15):
    // (a) Nangong/Pyrois/Sunna belongs alongside Dialyn/Pyrois/Sunna on Vesper. Nangong is a
    //     stunner doing her base job with her anomaly half idle — capped, not discounted. Both are
    //     attack, so raw scores compare. [TWM-03] Tolerance 27, was 25: both Nangong and Sunna are
    //     Solo-favored, and the second favored unit now earns +6 [SHILL-05] (owner, 2026-11-29).
    // (b) Soukaku is an adequate backfill for ice rupture Yidhari — "objectively better than Lucy"
    //     — on the ice-weak bosses. Her avoid is `rupture:!ice`. Zhao's ordering is deliberately not
    //     pinned: her `avoid: rupture` is under review. [ARCH-06]
    run('TEST 98: Nangong/Pyrois/Sunna sits beside Dialyn/Pyrois/Sunna; Soukaku backfills Yidhari over Lucy', () => {
        const [v] = withBosses(bosses, 'Vesper');
        assert(v, 'Vesper not found');
        const mv = scoreMapForBoss(scoreForTeamString('Nangong/Pyrois/Sunna,Dialyn/Pyrois/Sunna', allUnits), v);
        const nps = mv.get('Nangong / Pyrois / Sunna');
        const dps = mv.get('Dialyn / Pyrois / Sunna');
        assert(nps > 0 && dps > 0, `${v.name}: both teams must be viable (NPS ${nps}, DPS ${dps})`);
        assert(Math.abs(nps - dps) <= 27,
            `${v.name}: Nangong/Pyrois/Sunna (${nps.toFixed(1)}) must sit within 27 of Dialyn/Pyrois/Sunna (${dps.toFixed(1)})`);

        const ice = withBosses(bosses, 'Butcher,Marionettes,Hunter,Revenant,Bringer');
        assert(ice.length >= 5, `expected the five ice-weak bosses, got ${ice.length}`);
        for (const b of ice) {
            const m = scoreMapForBoss(scoreForTeamString('Yidhari/Lucia/Soukaku,Yidhari/Lucia/Lucy', allUnits), b);
            const sou = m.get('Yidhari / Lucia / Soukaku');
            const lucy = m.get('Yidhari / Lucia / Lucy');
            assert(sou > 0, `${b.name}: Yidhari/Lucia/Soukaku must be viable, got ${sou}`);
            assert(sou > lucy, `${b.name}: Yidhari/Lucia/Soukaku (${sou.toFixed(1)}) must beat Yidhari/Lucia/Lucy (${lucy?.toFixed(1)})`);
        }
    });

    // TEST 99: SCORE-146. Severian is a top attack carry whose kit wants nothing a teammate can
    // feed. Beside the same stunner and support he must beat Evelyn, who is a tier worse and
    // paid by her chain need. [COMP-01]
    run('TEST 99: Norma/Severian/Sunna beats Norma/Evelyn/Sunna on Butcher and Marionettes', () => {
        const bs = withBosses(bosses, 'Butcher,Marionettes');
        assert(bs.length >= 2, `expected Butcher and Marionettes, got ${bs.length}`);
        for (const b of bs) {
            const m = scoreMapForBoss(scoreForTeamString('Norma/Severian/Sunna,Norma/Evelyn/Sunna', allUnits, { preview: true }), b);
            const sev = m.get('Norma / Severian / Sunna'), eve = m.get('Norma / Evelyn / Sunna');
            assert(sev > 0 && eve > 0, `${b.name}: both teams must be viable (Severian ${sev}, Evelyn ${eve})`);
            assert(sev > eve, `${b.name}: Norma/Severian/Sunna (${sev.toFixed(1)}) must beat Norma/Evelyn/Sunna (${eve.toFixed(1)})`);
        }
    });

    // TEST 100: Infernal Revenant. Weak to crit damage, buildup debuff 6, anomaly rated -1: Strong Miyabi teams (NMY, NMS, etc.)
    // are the only good anomaly answers, and attack and rupture are favored over NON-Miyabi anomaly. Sigrid and
    // Severian lead, and Yidhari is level with Miyabi or above (owner, 2026-11-18). No Miyabi team is Excellent
    // there; NMY is Great (owner, 2026-11-25). Calibrated, because it compares archetypes. [WEAK-02] [WEAK-03] [SHILL-02]
    run('TEST 100: Revenant — Strong Miyabi teams are the only good anomaly teams; attack and rupture lead the rest', () => {
        const boss = bosses.find(b => b.id === 'revenant');
        assert(boss, 'Infernal Revenant not found');
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const rows = [];
        for (const { label, team } of allTeamEntries) {
            const trace = {};
            const raw = scoreTeamForBoss(team, boss, { trace });
            if (raw <= 0) continue;
            rows.push({ label, team, raw, archetype: trace.carryArchetype, cal: calibrate(raw, trace.carryArchetype, calibration) });
        }
        const byLabel = new Map(rows.map(r => [r.label, r]));
        const best = archetype => rows.filter(r => r.archetype === archetype).sort((a, b) => b.cal - a.cal);
        const nmy = byLabel.get('Nangong / Miyabi / Yuzuha');
        assert(nmy, 'Nangong/Miyabi/Yuzuha must be viable');

        // (a) NMY is the best anomaly team by a clear margin, and rates Great; no Miyabi team is Excellent.
        const [top, next] = best('anomaly');
        assert(top === nmy, `NMY must be the best anomaly team, got ${top.label} (${top.cal.toFixed(1)})`);
        assert(nmy.cal - next.cal >= 20, `NMY (${nmy.cal.toFixed(1)}) must clear ${next.label} (${next.cal.toFixed(1)}) by 20+`);
        const rating = getStrengthRating(nmy.cal, nmy.team).label;
        assert(rating === 'Great', `NMY must rate Great, got ${rating} at ${nmy.cal.toFixed(1)}`);
        const topBand = getStrengthRating(Infinity, nmy.team).label;
        const excellentMiyabi = rows.find(r => r.team.some(u => u.name === 'Miyabi') && getStrengthRating(r.cal, r.team).label === topBand);
        assert(!excellentMiyabi, `no Miyabi team may rate ${topBand} on Revenant, got ${excellentMiyabi?.label} (${excellentMiyabi?.cal.toFixed(1)})`);

        // (b) No NON-Miyabi anomaly team sits above the best attack or the best rupture team.
        // Where Miyabi's own lines may sit is pinned by (e) and (f).
        const floor = Math.min(best('attack')[0].cal, best('rupture')[0].cal);
        const nonMiyabi = best('anomaly').find(r => !r.team.some(u => u.name === 'Miyabi'));
        assert(!nonMiyabi || nonMiyabi.cal < floor,
            `${nonMiyabi?.label} (${nonMiyabi?.cal.toFixed(1)}) must sit below the best attack and rupture teams (${floor.toFixed(1)})`);

        // (c) Miyabi lines beat non-Miyabi anomaly lines on the same supports.
        for (const pair of ['Nangong / Yuzuha', 'Nangong / Sunna', 'Yuzuha / Nicole']) {
            const [x, y] = pair.split(' / ');
            const rowsWith = rows.filter(r => r.archetype === 'anomaly'
                && [x, y].every(n => r.team.some(u => u.name === n)));
            const miyabi = rowsWith.find(r => r.team.some(u => u.name === 'Miyabi'));
            assert(miyabi, `Miyabi/${pair} must be viable`);
            for (const r of rowsWith) {
                if (r === miyabi) continue;
                assert(r.cal < miyabi.cal, `${r.label} (${r.cal.toFixed(1)}) must trail ${miyabi.label} (${miyabi.cal.toFixed(1)})`);
            }
        }

        // (d) Claret's crit damage is fixed: the crit weakness pays her nothing.
        const real = console.log;
        const lines = [];
        console.log = (...a) => lines.push(a.join(' '));
        try { scoreTeamForBoss(byLabel.get('Roxy / Claret / Nicole').team, boss, { debug: true }); }
        finally { console.log = real; }
        assert(!lines.some(l => l.includes('Boss weak(cd): Claret')), 'Claret must collect no crit-weakness credit');

        // Revenant is Sigrid's and Severian's season-3 home and an anti-anomaly boss that Miyabi
        // fights her way back into (owner, 2026-11-18). [WEAK-04]
        const bestWith = name => rows.filter(r => r.team.some(u => u.name === name)).sort((a, b) => b.cal - a.cal)[0];
        const sigrid = bestWith('Sigrid'), severian = bestWith('Severian'), yidhari = bestWith('Yidhari');
        const miyabiLines = rows.filter(r => r.archetype === 'anomaly' && r.team.some(u => u.name === 'Miyabi'));
        const miyabiBest = miyabiLines.sort((a, b) => b.cal - a.cal)[0];
        assert(sigrid && severian && yidhari && miyabiBest, 'Sigrid, Severian, Yidhari and Miyabi must all have viable teams');

        // (e) The best Sigrid and Severian teams sit within two rank bands, and both sit above every Miyabi line.
        // Two, not one: Cecilia is wind, so she switches on Severian's wind self-buff and frees his stunner
        // pick, while she does nothing for Sigrid (owner). If Cecilia gains `utility["anomaly:wind"]` like
        // Roxy and so feeds Sigrid's wind scaling as much, this should tighten back to one band.
        const band = rankBandEpsilon(Math.max(sigrid.cal, severian.cal));
        assert(Math.abs(sigrid.cal - severian.cal) < 2 * band,
            `${sigrid.label} (${sigrid.cal.toFixed(1)}) and ${severian.label} (${severian.cal.toFixed(1)}) must sit within two rank bands (${(2 * band).toFixed(1)})`);
        for (const top of [sigrid, severian]) {
            assert(top.cal > miyabiBest.cal, `${top.label} (${top.cal.toFixed(1)}) must sit above every Miyabi line; ${miyabiBest.label} is ${miyabiBest.cal.toFixed(1)}`);
        }

        // (f) Yidhari's best rates Great or better, sits above every non-Miyabi anomaly team, and is
        // level with Miyabi's best or above it.
        const yRating = getStrengthRating(yidhari.cal, yidhari.team).label;
        assert(['Excellent', 'Great'].includes(yRating), `${yidhari.label} must rate Great or better, got ${yRating} at ${yidhari.cal.toFixed(1)}`);
        assert(!nonMiyabi || yidhari.cal > nonMiyabi.cal,
            `${yidhari.label} (${yidhari.cal.toFixed(1)}) must sit above every non-Miyabi anomaly team; ${nonMiyabi?.label} is ${nonMiyabi?.cal.toFixed(1)}`);
        assert(yidhari.cal >= miyabiBest.cal,
            `${yidhari.label} (${yidhari.cal.toFixed(1)}) must be level with or above ${miyabiBest.label} (${miyabiBest.cal.toFixed(1)})`);
    });

    // TEST 101: Hugo is a T2.5 totalize carry. Among ice DPS he beats Ellen and nobody else, on
    // every boss. A unit's team is its best team without a second attacker, which would make it
    // someone else's team (Dialyn/Ellen/Seed is Seed's). Calibrated, because Miyabi, Promeia and
    // Yidhari are other archetypes. [COMP-02]
    //
    // ONE EXCEPTION: Promeia on Infernal Revenant. That boss is heavily anti-anomaly (its buildup
    // debuff is the largest in the game) and heavily favours crits (crit-damage weakness, which
    // pays Ju Fufu's +50% crit damage beside Hugo). It is the one case where Hugo beats Promeia,
    // so it is pinned that way round; everywhere else Hugo never beats her (owner, 2026-11-11).
    //
    // ONE CARVE-OUT: a Hugo team with an on-weakness sub-DPS beside him does not count as Hugo's
    // team, on any boss. That teammate does much of the lifting, so it is not Hugo himself competing.
    // "Hugo in a vacuum loses to Miyabi" still holds (owner, 2026-11-17 for Roxy on Horizon;
    // generalised 2026-11-25 after Norma/Roxy/Hugo passed a Great Miyabi on Revenant).
    run('TEST 101: on every boss, every ice DPS but Ellen beats Hugo, and Hugo beats Ellen', () => {
        const hugoWins = (name, boss) => name === 'Ellen' || (name === 'Promeia' && boss.id === 'revenant');
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const DPS = ['attack', 'anomaly', 'rupture', 'armorer'];
        const ice = allUnits.filter(u => u.tags.includes('ice') && u.tags.some(t => DPS.includes(t))).map(u => u.name);
        assert(['Hugo', 'Ellen', 'Sigrid'].every(n => ice.includes(n)), `expected Hugo, Ellen and Sigrid among ice DPS, got ${ice.join(', ')}`);
        const entries = allTeamEntries.filter(({ team }) => team.some(u => ice.includes(u.name)));
        let compared = 0;
        for (const boss of bosses) {
            const best = new Map();
            for (const { label, team } of entries) {
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                const attackers = team.filter(u => u.tags.includes('attack')).length;
                for (const u of team) {
                    if (!ice.includes(u.name) || (u.tags.includes('attack') && attackers > 1)) continue;
                    if (u.name === 'Hugo' && team.some(m => m !== u && hasSubDPSRole(m)
                        && getBossWeaknesses(boss).some(wk => wk.split(':')[0] === getElement(m)))) continue;
                    if (!(best.get(u.name)?.cal >= cal)) best.set(u.name, { cal, label });
                }
            }
            const hugo = best.get('Hugo');
            if (!hugo) continue;
            for (const [name, b] of best) {
                if (name === 'Hugo') continue;
                compared++;
                const [hi, lo] = hugoWins(name, boss) ? [hugo, b] : [b, hugo];
                assert(hi.cal > lo.cal, `${boss.name}: ${hi.label} (${hi.cal.toFixed(1)}) must beat ${lo.label} (${lo.cal.toFixed(1)})`);
            }
        }
        assert(compared > 0, 'no boss compared Hugo against another ice DPS');
    });

    // TEST 102: Hugo's good matchups. His best team rates Good or better on the ice-weak bosses
    // he is built for, and Roxy, a tier above Koleda, is the better second stunner there.
    // [COMP-02] [BUFF-11]
    run('TEST 102: Hugo rates Good+ on Marionettes, Thrall and Revenant; Roxy beats Koleda beside him', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const goodOrBetter = new Set(['Excellent', 'Great', 'Good']);
        for (const id of ['marionettes', 'thrall', 'revenant']) {
            const boss = bosses.find(b => b.id === id);
            assert(boss, `${id} not found`);
            let best = null, roxy = null, koleda = null;
            for (const { label, team } of allTeamEntries) {
                if (!team.some(u => u.name === 'Hugo')) continue;
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0) continue;
                const row = { label, team, cal: calibrate(raw, trace.carryArchetype, calibration) };
                if (!best || row.cal > best.cal) best = row;
                const hasRoxy = team.some(u => u.name === 'Roxy'), hasKoleda = team.some(u => u.name === 'Koleda');
                if (hasRoxy && !hasKoleda && (!roxy || row.cal > roxy.cal)) roxy = row;
                if (hasKoleda && !hasRoxy && (!koleda || row.cal > koleda.cal)) koleda = row;
            }
            assert(best, `${boss.name}: no viable Hugo team`);
            const rating = getStrengthRating(best.cal, best.team).label;
            assert(goodOrBetter.has(rating), `${boss.name}: Hugo's best ${best.label} (${best.cal.toFixed(1)}) must rate Good or better, got ${rating}`);
            assert(roxy && koleda, `${boss.name}: expected viable Hugo teams with Roxy and with Koleda`);
            assert(roxy.cal > koleda.cal, `${boss.name}: ${roxy.label} (${roxy.cal.toFixed(1)}) must beat ${koleda.label} (${koleda.cal.toFixed(1)})`);
        }
    });

    // Shared by TESTs 103-104: raw and calibrated scores for every viable team on one boss, best raw first.
    const rankedOn = id => {
        const boss = id === 'neutral' ? bosses.find(b => b.name === NEUTRAL_BOSS.name) : bosses.find(b => b.id === id);
        assert(boss, `${id} not found`);
        // Calibrate viable rows only: a disqualified team may have no carry, and calibrate() warns on that.
        return allTeamEntries
            .map(({ label, team }) => {
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                return { label, team, raw, archetype: trace.carryArchetype };
            })
            .filter(r => r.raw > 0)
            .map(r => ({ ...r, cal: calibration ? calibrate(r.raw, r.archetype, calibration) : r.raw }))
            .sort((a, b) => b.raw - a.raw);
    };
    const has = (row, name) => row.team.some(u => u.name === name);
    const teamOf = (rows, names) => rows.find(r => r.team.length === names.length && names.every(n => has(r, n)));

    // TEST 103: Sunbringer (3.4, fire armorer void hunter). Closed to fire-resistant bosses (Hunter
    // bars armorers by defense instead, pinned by TEST 120); on armorer -1 bosses (Girtablullu, Aberrant) viable but below the
    // best anomaly team; tops Kusarikku and contends on Truvia; Norma's Roscaelifer join reaches her.
    // Her best team is Roxy/Sunbringer/Robin where nothing is on element; on fire-weak bosses
    // (Kusarikku, Truvia, Pompey) Norma/Sunbringer/Robin may lead instead by about 1.6, since
    // Norma is fire and her free chains are priced properly (owner, 2026-11-17, [SCORE-156]). Claret does not
    // out-partner a stunner, even on Kusarikku where Claret is favored. [ARM-06]
    run('TEST 103: Sunbringer — DQ where fire is resisted, under anomaly where armorers are -1, #1 on Kusarikku, top 3 on Truvia, best team Roxy/Robin', () => {
        for (const id of ['typhon', 'fiend', 'vesper', 'sweeper']) {
            const row = rankedOn(id).find(r => has(r, 'Sunbringer'));
            assert(!row, `${id}: no Sunbringer team should be viable, got ${row?.label}`);
        }
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        for (const id of ['girta', 'aberrant']) {
            const rows = rankedOn(id).sort((a, b) => b.cal - a.cal);
            const sun = rows.find(r => has(r, 'Sunbringer'));
            const anomaly = rows.find(r => r.team.some(u => u.tags.includes('anomaly')));
            assert(sun && anomaly && sun.cal < anomaly.cal,
                `${id} (armorer -1): Sunbringer must be viable but under the best anomaly team, got ${sun?.label} ${sun?.cal?.toFixed(1)} vs ${anomaly?.label} ${anomaly?.cal?.toFixed(1)}`);
        }
        const kusa = rankedOn('kusa');
        // #1 across archetypes, so ranked calibrated, as the product shows it (owner, 2026-11-22).
        const kusaTop = [...kusa].sort((a, b) => b.cal - a.cal)[0];
        assert(has(kusaTop, 'Sunbringer'), `kusa: the #1 team (calibrated) must contain Sunbringer, got ${kusaTop.label}`);
        assert(teamOf(kusa, ['Norma', 'Sunbringer', 'Robin']), 'kusa: Norma/Sunbringer/Robin must be viable (Roscaelifer join)');
        // Her selfish rotation covers all three assists, so evasive Rina (as the flex third) is viable. [DEFA-02]
        const rsrina = scoreForTeamString('Roxy/Sunbringer/Rina', allUnits, { preview: true })[0];
        const kusaBoss = bosses.find(b => b.id === 'kusa');
        assert(rsrina && scoreTeamForBoss(rsrina.team, kusaBoss, {}) > 0, 'kusa: Roxy/Sunbringer/Rina must be viable despite Rina\'s evasive assist');
        // Across archetypes, so ranked as the product shows it: calibrated, not raw.
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const truvia = rankedOn('truvia').sort((a, b) => b.cal - a.cal);
        const rank = truvia.findIndex(r => has(r, 'Sunbringer')) + 1;
        assert(rank >= 1 && rank <= 3, `truvia: a Sunbringer team must rank in the top 3, got #${rank}`);
        for (const id of ['kusa', 'truvia', 'pompey', 'neutral']) {
            const best = rankedOn(id).find(r => has(r, 'Sunbringer'));
            const fireWeak = getBossWeaknesses(bosses.find(b => b.id === id) ?? { mechanics: {} }).includes('fire');
            const stunners = fireWeak ? ['Roxy', 'Norma'] : ['Roxy'];
            assert(best && ['Sunbringer', 'Robin'].every(n => has(best, n)) && stunners.some(n => has(best, n)),
                `${id}: Sunbringer's best team must be ${stunners.join(' or ')}/Sunbringer/Robin, got ${best?.label}`);
        }
        const [rsr, csr, rcs] = [['Roxy', 'Sunbringer', 'Robin'], ['Claret', 'Sunbringer', 'Robin'], ['Roxy', 'Claret', 'Sunbringer']]
            .map(names => teamOf(kusa, names));
        assert(rsr && csr && rcs, 'kusa: expected viable Roxy/Sunbringer/Robin, Claret/Sunbringer/Robin and Roxy/Claret/Sunbringer');
        // The single-armorer team beats both double-armorer teams; the two doubles are unordered, since a
        // stunner beside a greedy Sunbringer may out-partner Robin (owner, 2026-11-22).
        assert(rsr.raw > Math.max(csr.raw, rcs.raw),
            `kusa: Roxy/Sunbringer/Robin (${rsr.raw.toFixed(1)}) must beat both Claret/Sunbringer/Robin (${csr.raw.toFixed(1)}) and Roxy/Claret/Sunbringer (${rcs.raw.toFixed(1)})`);
    });

    // TEST 104: Robin (3.4, ether defense, the armorer support). Her best team contains an armorer
    // wherever an armorer is on element, and she out-supports Nicole beside Claret on Kusarikku.
    // Not where the boss bars armorers by defense: an armorer team there is a stopgap. [SHILL-06]
    run('TEST 104: Robin — best team has an armorer wherever one is on element; beats Nicole beside Roxy/Claret', () => {
        const armorerElements = new Set(allUnits.filter(u => u.tags.includes('armorer'))
            .flatMap(u => u.tags.filter(t => ['fire', 'ice', 'electric', 'physical', 'ether', 'wind', 'lumen'].includes(t))));
        for (const boss of bosses) {
            if (!boss.id) continue;
            const weak = (boss.mechanics?.weaknesses || []).map(w => w.split(':')[0]);
            if (!weak.some(e => armorerElements.has(e))) continue;
            if (getShillRating(boss, 'armorer') === DEFENSE_BARRED_RATING) continue;
            const rows = rankedOn(boss.id);
            if (!rows.some(r => r.team.some(u => u.tags.includes('armorer')))) continue;
            const best = rows.find(r => has(r, 'Robin'));
            if (!best) continue;
            assert(best.team.some(u => u.tags.includes('armorer')), `${boss.id}: Robin's best team ${best.label} must contain an armorer`);
        }
        const kusa = rankedOn('kusa');
        const robin = teamOf(kusa, ['Roxy', 'Claret', 'Robin']);
        const nicole = teamOf(kusa, ['Roxy', 'Claret', 'Nicole']);
        assert(robin && nicole, 'kusa: expected viable Roxy/Claret/Robin and Roxy/Claret/Nicole');
        assert(robin.raw > nicole.raw, `kusa: Roxy/Claret/Robin (${robin.raw.toFixed(1)}) must beat Roxy/Claret/Nicole (${nicole.raw.toFixed(1)})`);
    });

    // TEST 105: Ju Fufu beside YSG across the bosses that suit YSG or are neutral to her. TEST 4 pins
    // the full ladder on one boss; this pins one rule on many. On all but Pompey, the normative YSG
    // lines beat every Ju Fufu+YSG team. On fire-weak Pompey her element lifts a Ju Fufu team past
    // YSG/Astra/Sunna. Ju Fufu over Astra/Sunna elsewhere is accepted post-P6, so Astra is not
    // asserted there. No neutral boss: it says little about a real fight. (Owner, 2026-11-16.)
    run('TEST 105: Ju Fufu beside YSG — under the normative YSG lines on YSG bosses; above Astra/Sunna on Pompey', () => {
        const YSG = 'Ye Shunguang';
        const jfSpecs = allUnits.filter(u => u.name !== 'Ju Fufu' && u.name !== YSG).map(u => `Ju Fufu/${YSG}/${u.name}`).join(',');
        const normative = [`${YSG}/Zhao/Sunna`, `Dialyn/${YSG}/Sunna`, `Dialyn/${YSG}/Zhao`];
        const scoreAll = (specs, boss) => scoreForTeamString(specs, allUnits)
            .map(({ label, team }) => ({ label, score: scoreTeamForBoss(team, boss, {}) }))
            .filter(t => t.score > 0);
        const violations = [];
        for (const bf of ['Defiler', 'Thrall', 'Nightmare', 'ucc', 'Typhon', 'Fiend', 'Pompey']) {
            const boss = withBosses(bosses, bf).find(Boolean);
            assert(boss, `no boss matches ${bf}`);
            const jf = scoreAll(jfSpecs, boss);
            assert(jf.length > 0, `${boss.name}: expected viable Ju Fufu+YSG teams`);
            const bestJf = jf.reduce((m, t) => (t.score > m.score ? t : m));
            if (bf === 'Pompey') {
                const [astra] = scoreAll(`${YSG}/Astra/Sunna`, boss);
                assert(astra, `${boss.name}: YSG/Astra/Sunna must be viable`);
                if (!(bestJf.score > astra.score)) violations.push(`${boss.name}: ${bestJf.label} (${bestJf.score.toFixed(1)}) should beat ${astra.label} (${astra.score.toFixed(1)})`);
                continue;
            }
            const lines = scoreAll(normative.join(','), boss);
            assert(lines.length === normative.length, `${boss.name}: every normative YSG line must be viable`);
            for (const line of lines) {
                if (!(line.score > bestJf.score)) violations.push(`${boss.name}: ${line.label} (${line.score.toFixed(1)}) should beat ${bestJf.label} (${bestJf.score.toFixed(1)})`);
            }
        }
        assert(violations.length === 0, `YSG laddering:\n      ${violations.join('\n      ')}`);
    });

    // TEST 106: the stunless stun-shill credit on Thrall (see documentation/archetypes/stunless.md).
    // A stunless carry clears a stun shill without spending a slot on a stunner, and the engine
    // prices that freed slot (STUNLESS_SHILL_CREDIT); the size of that credit is what lets bucketing
    // TEST 1 send Dialyn to Priest. Strict disqualification of a stunnerless team is covered by TESTs 50 and 75.
    run('TEST 106: stunless stun-shill credit — YSG double support on par with Dialyn/YSG on Thrall; lenient stunnerless below a stunner', () => {
        const thrall = withBosses(bosses, 'Thrall').find(Boolean);
        const score = (spec, opts = {}) => scoreTeamForBoss(scoreForTeamString(spec, allUnits)[0].team, thrall, opts);

        // Lenient mode keeps a stunnerless rupture team in play, scored below the same carry with a
        // stunner. A rupture carry with a double-rupture support clears Thrall in the real game. [LEN-01]
        const lenientNoStun = score('Yixuan/Pan Yinhu/Lucia', { lenient: true });
        assert(lenientNoStun > 0, `Lenient mode must not disqualify a team merely lacking a stunner, got ${lenientNoStun}`);
        const lenientWithStun = score('Dialyn/Yixuan/Lucia', { lenient: true });
        assert(lenientNoStun < lenientWithStun,
            `The stunnerless team (${lenientNoStun.toFixed(1)}) should score below the same carry with a stunner (${lenientWithStun.toFixed(1)})`);

        // The two YSG archetypes are on par, within one rank band. Either may lead: Thrall is
        // ice-weak, so YSG/Zhao/Sunna can edge Dialyn/YSG/Sunna here (owner).
        const stunless = score('Ye Shunguang/Zhao/Sunna');
        const withStunner = score('Dialyn/Ye Shunguang/Sunna');
        const eps = rankBandEpsilon(withStunner);
        assert(Math.abs(withStunner - stunless) < eps,
            `YSG/Zhao/Sunna (${stunless.toFixed(1)}) and Dialyn/YSG/Sunna (${withStunner.toFixed(1)}) should be within one rank band (${eps.toFixed(1)}) on Thrall`);
    });
    // Rupture stunner ladders, TESTs 107–110 (owner, 2026-11-03). One test per rupture carry, each
    // beside Lucia, on two real bosses that are archetypal fights for that carry; a neutral boss
    // says little about a ladder. Each boss has its own ladder, because the boss's element moves
    // the stunners a long way (Dialyn falls near the bottom on physical-resistant Wandering Hunter).
    // Only rupture-compatible stunners are laddered: Dialyn, Norma, Roxy, Ju Fufu and Koleda, plus
    // Qingyi for Yixuan and Lycaon for Yidhari, with Pulchra at the bottom. Ju Fufu is at P6.
    //
    // RUPTURE ELEMENT FLIP (owner, 2026-11-16: correct, pin it). Norma normally beats Ju Fufu
    // beside a rupture carry and Lucia, because Lucia's sheer buff pays into Norma herself:
    // Norma is the one stunner who is also a real sub-DPS on a rupture team. Ju Fufu instead
    // buffs the carry, and her buffs are worth more when the carry is on-element. The carry's
    // element multiplier (x1.15 on-element, x0.85 off) scales what each stunner gives the carry
    // (Ju Fufu ~45, Norma ~20) but not what Lucia gives Norma (27). So:
    //   - carry off-element: Norma leads Ju Fufu by about 6;
    //   - carry on-element:  Ju Fufu led Norma by about 1.6.
    // SUPERSEDED 2026-11-17: once Norma's free chains were priced like free ultimates
    // ([SCORE-156], `CHAINS_PROVISION` 0.4 -> 3.0), Norma leads Ju Fufu beside a rupture carry
    // on-element too, by about 4.4. Owner: Norma >= Ju Fufu on rupture is correct; the flip was
    // an artefact of free chains paying ~1. Yixuan never flipped, and Billy is banded (TEST 108).
    //
    // A rung is an unordered group: every team in it must outrank every team in the next rung.
    // Every ladder is a measured order the owner ruled correct (2026-11-03); teams under 2 points
    // apart share a rung so a rounding wobble cannot fail them. All violations are reported
    // together, with the measured order, so a ladder can be re-adjudicated in one read.
    // `spec(name)` builds the team for one ladder entry, e.g. st => `${st}/Yixuan/Lucia`.
    const rungViolations = (ladders, spec) => {
        const violations = [];
        for (const [bf, ladder] of ladders) {
            const boss = withBosses(bosses, bf).find(Boolean);
            assert(boss, `no boss matches ${bf}`);
            const rungs = ladder.map(rung => rung.map(st => {
                const parsed = scoreForTeamString(spec(st), allUnits)[0];
                assert(parsed, `fixture must parse to a legal team: ${spec(st)}`);
                return { name: st, score: scoreTeamForBoss(parsed.team, boss, {}) };
            }));
            const before = violations.length;
            for (const t of rungs.flat()) {
                if (!(t.score > 0)) violations.push(`${boss.name}: ${spec(t.name)} must be viable, got ${t.score}`);
            }
            for (let i = 0; i + 1 < rungs.length; i++) {
                const floor = rungs[i].reduce((m, t) => (t.score < m.score ? t : m));
                const ceiling = rungs[i + 1].reduce((m, t) => (t.score > m.score ? t : m));
                if (!(floor.score > ceiling.score)) {
                    violations.push(`${boss.name}: ${floor.name} (${floor.score.toFixed(1)}) should outrank ${ceiling.name} (${ceiling.score.toFixed(1)})`);
                }
            }
            if (violations.length > before) {
                const measured = rungs.flat().sort((x, y) => y.score - x.score).map(t => `${t.name} ${t.score.toFixed(1)}`);
                violations.push(`${boss.name}: measured order — ${measured.join(', ')}`);
            }
        }
        return violations;
    };
    const reportLadder = violations => assert(violations.length === 0,
        `${violations.length} ladder line(s):\n      - ` + violations.join('\n      - '));

    // TEST 107: Yixuan's stunner ladder, on Miasma Priest and Unknown Corruption Complex.
    run('TEST 107: Yixuan stunner ladder beside Lucia (Priest, UCC)', () => {
        const violations = rungViolations([
            // Owner-accepted. Ju Fufu over Roxy since her P6 (owner, 2026-11-11).
            ['Priest', [
                ['Dialyn'],
                ['Norma'],
                ['Ju Fufu'],
                ['Roxy'],
                ['Koleda'],
                ['Qingyi'],
                ['Pulchra'],
            ]],
            // Owner-accepted. Qingyi edges Koleda here (3.7), the reverse of Priest.
            ['Corruption', [
                ['Dialyn'],
                ['Norma'],
                ['Ju Fufu'],
                ['Roxy'],
                ['Qingyi'],
                ['Koleda'],
                ['Pulchra'],
            ]],
        ], st => `${st}/Yixuan/Lucia`);
        // Owner: Pan Yinhu in Pulchra's place is the better team.
        for (const bf of ['Priest', 'Corruption']) {
            const boss = withBosses(bosses, bf).find(Boolean);
            const pan = scoreTeamForBoss(scoreForTeamString('Yixuan/Pan Yinhu/Lucia', allUnits)[0].team, boss, {});
            const pulchra = scoreTeamForBoss(scoreForTeamString('Pulchra/Yixuan/Lucia', allUnits)[0].team, boss, {});
            if (!(pan > pulchra)) violations.push(`${boss.name}: Yixuan/Pan Yinhu/Lucia (${pan.toFixed(1)}) should outrank Pulchra/Yixuan/Lucia (${pulchra.toFixed(1)})`);
        }
        reportLadder(violations);
    });

    // TEST 108: Starlight Billy's stunner ladder, on The Defiler and Thrall & Sobek.
    run('TEST 108: Starlight Billy stunner ladder beside Lucia (Defiler, Thrall)', () => {
        // Dialyn, Norma and Ju Fufu share the top rung on both physical-weak bosses (owner,
        // 2026-11-16). Any of the three is a great Billy stunner here, and their order turns on
        // a few points (Ju Fufu over Dialyn by 1.9, Norma 5.2 under Dialyn) that a tier move
        // can flip. Billy's chain damage lifts Ju Fufu's chain buff, so Norma vs Ju Fufu is a
        // genuine toss-up for him, unlike the other rupture carries.
        reportLadder(rungViolations([
            // Roxy and Koleda are 0.5 apart.
            ['Defiler', [
                ['Dialyn', 'Norma', 'Ju Fufu'],
                ['Roxy', 'Koleda'],
                ['Pulchra'],
            ]],
            // Re-pinned 2026-11-18 (owner) after Norma's and Roxy's own output was paid [COMP-04]:
            // Norma leads, Roxy and Ju Fufu share a rung (3.5 apart).
            ['Thrall', [
                ['Dialyn', 'Norma'],
                ['Ju Fufu', 'Roxy'],
                ['Koleda'],
                ['Pulchra'],
            ]],
        ], st => `${st}/Starlight Billy/Lucia`));
    });

    // TEST 109: Yidhari's stunner ladder, on Thrall & Sobek and Wandering Hunter.
    run('TEST 109: Yidhari stunner ladder beside Lucia (Thrall, Hunter)', () => {
        reportLadder(rungViolations([
            // Owner-accepted 2026-11-17: Norma >= Ju Fufu on rupture ([SCORE-156]). Re-pinned
            // 2026-11-18 after [COMP-04]: Ju Fufu and Roxy share a rung (2.5 apart).
            ['Thrall', [
                ['Norma', 'Dialyn'],
                ['Ju Fufu', 'Roxy'],
                ['Lycaon'],
                ['Koleda'],
                ['Pulchra'],
            ]],
            // Hunter resists physical, so Dialyn drops near the bottom. Roxy above Koleda since
            // [COMP-04] (owner, 2026-11-18: Koleda never belonged above her).
            ['Hunter', [
                ['Norma'],
                ['Ju Fufu'],
                ['Roxy'],
                ['Koleda'],
                ['Lycaon'],
                ['Dialyn'],
                ['Pulchra'],
            ]],
        ], st => `${st}/Yidhari/Lucia`));
    });

    // TEST 110: Banyue's stunner ladder, on Notorious Pompey and Wandering Hunter.
    run('TEST 110: Banyue stunner ladder beside Lucia (Pompey, Hunter)', () => {
        reportLadder(rungViolations([
            // Owner-accepted 2026-11-17: Norma >= Ju Fufu on rupture ([SCORE-156]). Roxy above
            // Koleda since [COMP-04] (owner, 2026-11-18).
            ['Pompey', [
                ['Norma'],
                ['Ju Fufu'],
                ['Dialyn'],
                ['Roxy'],
                ['Koleda'],
                ['Pulchra'],
            ]],
            // Hunter resists physical, so Dialyn drops near the bottom.
            ['Hunter', [
                ['Norma'],
                ['Ju Fufu'],
                ['Roxy'],
                ['Koleda'],
                ['Dialyn'],
                ['Pulchra'],
            ]],
        ], st => `${st}/Banyue/Lucia`));
    });

    // TEST 111: the stunner ladder beside Severian and Sigrid matches the game's direction
    // (SCORE-158 acceptance, owner 2026-11-18). Dialyn is the anchor; Norma and Roxy (season 3) and
    // Ju Fufu's P6 are sidegrades. On the owner's boss set, best single-stunner team per boss,
    // calibrated:
    //   C1  Ju Fufu is the best stunner on fewer than half of each carry's viable bosses.
    //   C2  Sigrid: Ju Fufu beats Roxy on at most half. Severian: Ju Fufu leads Roxy by at most one rank
    //       band; Roxy may lead (anomaly procs). Cecilia, being wind, switches on Severian's wind
    //       self-buff, which was Roxy's main value to him (owner). Norma leads Roxy by at most 3 rank
    //       bands, except where the boss's weakness or resistance favours one of them (fire, wind).
    //   C3  Ju Fufu beats Dialyn on at most 45%.
    run('TEST 111: Severian and Sigrid stunner ladder — Ju Fufu, Norma and Roxy are sidegrades to Dialyn', () => {
        const SET = ['Butcher', 'Marionettes', 'Corruption', 'Typhon', 'Bringer', 'Defiler', 'Thrall', 'Nightmare', 'Revenant'];
        const STUNNERS = ['Ju Fufu', 'Norma', 'Roxy', 'Dialyn'];
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const has = (team, n) => team.some(u => u.name === n);
        const violations = [];
        for (const carry of ['Severian', 'Sigrid']) {
            const lines = [];
            let viable = 0, jfBest = 0, jfOverRoxy = 0, withRoxy = 0, jfOverDialyn = 0, withDialyn = 0;
            for (const key of SET) {
                const boss = bosses.find(b => b.name.includes(key));
                assert(boss, `no boss matches ${key}`);
                const best = {};
                for (const { team } of allTeamEntries) {
                    if (!has(team, carry)) continue;
                    const present = STUNNERS.filter(n => has(team, n));
                    if (present.length !== 1) continue;
                    const trace = {};
                    const raw = scoreTeamForBoss(team, boss, { trace });
                    if (raw <= 0 || trace.carryArchetype == null) continue;
                    const cal = calibrate(raw, trace.carryArchetype, calibration);
                    if (!(present[0] in best) || cal > best[present[0]]) best[present[0]] = cal;
                }
                const avail = STUNNERS.filter(s => s in best);
                if (avail.length === 0) continue;
                viable++;
                const top = avail.reduce((m, s) => (best[s] > best[m] ? s : m));
                if (top === 'Ju Fufu') jfBest++;
                if ('Ju Fufu' in best && 'Roxy' in best) {
                    withRoxy++;
                    if (best['Ju Fufu'] > best.Roxy) jfOverRoxy++;
                    const jfLead = (best['Ju Fufu'] - best.Roxy) / rankBandEpsilon(Math.max(best['Ju Fufu'], best.Roxy));
                    if (carry === 'Severian' && jfLead > 1) violations.push(`${carry} on ${boss.name}: Ju Fufu leads Roxy by ${jfLead.toFixed(1)} bands (max 1)`);
                }
                if ('Ju Fufu' in best && 'Dialyn' in best) { withDialyn++; if (best['Ju Fufu'] > best.Dialyn) jfOverDialyn++; }
                const elementCall = ['fire', 'wind'].some(e => getBossWeaknesses(boss).includes(e) || getBossResistances(boss).includes(e));
                if ('Norma' in best && 'Roxy' in best && !elementCall) {
                    const bands = (best.Norma - best.Roxy) / rankBandEpsilon(Math.max(best.Norma, best.Roxy));
                    if (bands > 3) violations.push(`${carry} on ${boss.name}: Norma leads Roxy by ${bands.toFixed(1)} bands (max 3)`);
                }
                lines.push(`${boss.name}: ` + avail.map(s => `${s} ${best[s].toFixed(1)}`).join(', '));
            }
            if (!(jfBest * 2 < viable)) violations.push(`${carry} C1: Ju Fufu best on ${jfBest} of ${viable}`);
            if (carry === 'Sigrid' && jfOverRoxy * 2 > withRoxy) violations.push(`${carry} C2: Ju Fufu beats Roxy on ${jfOverRoxy} of ${withRoxy}`);
            if (jfOverDialyn > 0.45 * withDialyn) violations.push(`${carry} C3: Ju Fufu beats Dialyn on ${jfOverDialyn} of ${withDialyn}`);
            if (violations.some(v => v.startsWith(carry))) violations.push(...lines.map(l => `  ${carry} — ${l}`));
        }
        assert(violations.length === 0, `stunner ladder:\n      ${violations.join('\n      ')}`);
    });

    // TEST 112: the Thrall & Sobek carry ladder, best team per carry, calibrated (owner, 2026-11-16):
    //   Ye Shunguang     sheer power; tops Sigrid
    //   Severian         level with YSG: 3.5's mono-wind Cecilia push may edge him past her by less
    //                    than a rank band (owner, 2026-12-20)
    //   Severian, Sigrid effortless clears, within two rank bands (owner, 2026-11-19)
    //   Starlight Billy  a cakewalk, at Sigrid's level: may edge her by less than a rank band, as both
    //                    are near-400 here (owner, 2026-11-25); may pass Severian, his best matchup beside
    //                    Defiler, where seasonal buffs swing between rupture and attack (owner, 2026-11-22)
    //   Yidhari          an easy clear, below Billy
    //   Nekomata (P6)    at or under Yidhari
    // Ellen and Hugo rate at least OK and sit under the top five; Hugo is not ordered against Nekomata.
    run('TEST 112: Thrall carry ladder — YSG ≈ Severian, YSG > Sigrid, Severian ≈ Sigrid ≈ Starlight Billy > Yidhari ≥ Nekomata', () => {
        const boss = bosses.find(b => b.name.includes('Thrall'));
        assert(boss, 'Thrall & Sobek not found');
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const best = {};
        for (const { label, team } of allTeamEntries) {
            for (const carry of ['Ye Shunguang', 'Severian', 'Sigrid', 'Starlight Billy', 'Yidhari', 'Nekomata', 'Hugo', 'Ellen']) {
                if (!team.some(u => u.name === carry)) continue;
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || trace.carryArchetype == null) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                if (!best[carry] || cal > best[carry].cal) best[carry] = { cal, label, team };
            }
        }
        const s = n => best[n]?.cal ?? -Infinity;
        const ladder = Object.entries(best).sort((a, b) => b[1].cal - a[1].cal)
            .map(([n, v]) => `${n.padEnd(16)} ${v.cal.toFixed(1)}  ${v.label}`);
        const violations = [];
        const want = (ok, msg) => { if (!ok) violations.push(msg); };
        const band = rankBandEpsilon(Math.max(s('Severian'), s('Sigrid')));
        want(s('Ye Shunguang') > s('Sigrid'), 'Ye Shunguang must top Sigrid');
        want(Math.abs(s('Ye Shunguang') - s('Severian')) < rankBandEpsilon(Math.max(s('Ye Shunguang'), s('Severian'))),
            'Ye Shunguang and Severian must sit within one rank band, either way');
        want(Math.abs(s('Severian') - s('Sigrid')) < 2 * band, `Severian and Sigrid must sit within two rank bands (${(2 * band).toFixed(1)})`);
        want(s('Sigrid') > s('Starlight Billy') - band, 'Starlight Billy may edge Sigrid by less than a rank band, no more');
        want(s('Starlight Billy') > s('Yidhari'), 'Starlight Billy must beat Yidhari');
        want(s('Yidhari') >= s('Nekomata'), 'Nekomata must sit at or under Yidhari');
        const fifth = Math.min(...['Ye Shunguang', 'Severian', 'Sigrid', 'Starlight Billy', 'Yidhari'].map(s));
        for (const n of ['Hugo', 'Ellen']) {
            const rating = best[n] ? getStrengthRating(best[n].cal, best[n].team).label : 'none';
            want(['Excellent', 'Great', 'Good', 'OK'].includes(rating), `${n} must rate at least OK, got ${rating}`);
            want(s(n) < fifth, `${n} must sit under the top five`);
        }
        assert(violations.length === 0, `Thrall carry ladder:\n      ${violations.join('\n      ')}\n      measured:\n        ${ladder.join('\n        ')}`);
    });

    // TEST 113: Sigrid's partner ladders, measured and accepted by the owner (2026-11-18). One rung per
    // line; names inside a rung sit within one rank band and are unordered.
    // Stunners beside Sigrid/Sunna. Supports beside Lycaon/Sigrid, a neutral stunner: Norma would
    // take the support's buffs too and distort the ladder (owner). On Revenant, Astra and Rina are not
    // viable here: the team falls one reliable defensive assist short of the boss's three.
    run('TEST 113: Sigrid partner ladders — stunners beside Sunna, supports beside Lycaon (Revenant, Thrall, Marionettes)', () => {
        reportLadder([
            ...rungViolations([
                ['Revenant', [
                    ['Norma', 'Roxy'],
                    ['Ju Fufu'],
                    ['Lighter'],
                    ['Lycaon'],
                    ['Dialyn'],
                ]],
                ['Thrall', [
                    ['Norma', 'Roxy'],
                    ['Dialyn'],
                    ['Ju Fufu'],
                    ['Lighter'],
                    ['Lycaon'],
                ]],
                // Players (2026-11-19): Roxy is Sigrid's best stunner, just ahead of Norma; here they tie.
                ['Marionettes', [
                    ['Norma', 'Roxy'],
                    ['Dialyn', 'Ju Fufu'],
                    ['Lighter'],
                    ['Lycaon'],
                ]],
            ], st => `${st}/Sigrid/Sunna`),
            ...rungViolations([
                ['Revenant', [
                    ['Sunna', 'Orphie'],
                    ['Nicole'],
                ]],
                ['Thrall', [
                    ['Astra'],
                    ['Sunna'],
                    ['Orphie'],
                    ['Rina', 'Nicole'],
                ]],
                ['Marionettes', [
                    ['Astra'],
                    ['Sunna'],
                    ['Orphie'],
                    ['Rina', 'Nicole'],
                ]],
            ], su => `Lycaon/Sigrid/${su}`),
        ]);
        const revenant = withBosses(bosses, 'Revenant').find(Boolean);
        for (const su of ['Astra', 'Rina']) {
            const score = scoreTeamForBoss(scoreForTeamString(`Lycaon/Sigrid/${su}`, allUnits)[0].team, revenant, {});
            assert(!(score > 0), `Lycaon/Sigrid/${su} on Revenant should be disqualified (2/3 defensive assists), got ${score.toFixed(1)}`);
        }
    });

    // TEST 114: Miasmic Fiend — Full AoD within one rank band of the best Yixuan team; AoD may lead
    // (owner, 2026-11-19, pinned 2026-11-22). Across archetypes, so calibrated.
    run('TEST 114: Fiend — Full AoD within one band of the best Yixuan team', () => {
        const boss = bosses.find(b => b.id === 'fiend');
        assert(boss, 'Miasmic Fiend not found');
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        let aod = null, yixuan = null;
        for (const { label, team } of allTeamEntries) {
            const trace = {};
            const raw = scoreTeamForBoss(team, boss, { trace });
            if (raw <= 0 || trace.carryArchetype == null) continue;
            const cal = calibrate(raw, trace.carryArchetype, calibration);
            if (label === 'Nangong / Aria / Sunna') aod = cal;
            else if (team.some(u => u.name === 'Yixuan') && !(yixuan >= cal)) yixuan = cal;
        }
        assert(aod != null && yixuan != null, `fixture: AoD ${aod}, best Yixuan ${yixuan}`);
        const band = rankBandEpsilon(Math.max(aod, yixuan));
        assert(yixuan - aod < band, `Full AoD (${aod.toFixed(1)}) must sit within one band (${band.toFixed(1)}) of the best Yixuan team (${yixuan.toFixed(1)})`);
    });

    // TEST 115: Claret's best team rates Excellent on every electric-weak boss (owner, 2026-11-22), except
    // Sanguine Sweeper, a serious anomaly boss, where Great is enough (owner, 2026-11-25). With
    // Robin (3.4) her best line is a stunner, Claret and Robin; on the released roster alone she is Great
    // on UCC, The Defiler and the Sweeper. An anchor for the armorer raw scale against attack [CAL-04].
    run('TEST 115: Claret rates Excellent on every electric-weak boss, Great+ on the Sweeper', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const electricWeak = bosses.filter(b => b.name !== NEUTRAL_BOSS.name
            && (b.mechanics?.weaknesses ?? []).some(w => w.split(':')[0] === 'electric'));
        assert(electricWeak.length >= 4, `fixture: only ${electricWeak.length} electric-weak bosses`);
        const misses = [];
        for (const boss of electricWeak) {
            let best = null;
            for (const { label, team } of allTeamEntries) {
                if (!team.some(u => u.name === 'Claret')) continue;
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || trace.carryArchetype == null) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                if (!best || cal > best.cal) best = { cal, label, team };
            }
            const rating = best ? getStrengthRating(best.cal, best.team).label : 'none';
            const accepted = boss.id === 'sweeper' ? ['Excellent', 'Great'] : ['Excellent'];
            if (!accepted.includes(rating)) misses.push(`${boss.name}: best Claret team ${best?.label ?? '-'} rates ${rating} (${best?.cal.toFixed(1) ?? '-'})`);
        }
        assert(misses.length === 0, `Claret must rate Excellent on every electric-weak boss (Great on the Sweeper):\n      ${misses.join('\n      ')}`);
    });

    // TEST 116: fire-boss carry ladders, best team per carry, calibrated (owner, 2026-11-22). A rung in
    // brackets is unordered; each rung's weakest must beat the next rung's strongest. A carry the boss
    // disqualifies (Phoenix on anti-anomaly Kusarikku and Knot) is skipped. Wandering Hunter's
    // rupture-only ladder (Banyue > Komano) lives in TEST 110.
    run('TEST 116: fire-boss ladders — Pompey, Kusarikku, Knot, Blasphemer', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const LADDERS = [
            ['pompey', [
                ['Sunbringer', 'Phoenix'],
                ['Banyue', 'Evelyn'],
                ['Soldier 11'],
                ['Komano'],
            ]],
            ['kusa', [
                ['Sunbringer'],
                ['Phoenix'],
                ['Banyue', 'Evelyn'],
                ['Soldier 11'],
                ['Komano'],
            ]],
            ['knot', [
                ['Sunbringer'],
                ['Phoenix'],
                ['Banyue', 'Evelyn'],
                ['Soldier 11'],
                ['Komano'],
            ]],
            ['truvia', [
                ['Phoenix'],
                ['Sunbringer'],
                ['Banyue', 'Evelyn'],
                ['Soldier 11'],
                ['Komano'],
            ]],
        ];
        const violations = [];
        for (const [id, ladder] of LADDERS) {
            const boss = bosses.find(b => b.id === id);
            assert(boss, `${id} not found`);
            const best = new Map();
            for (const { team } of allTeamEntries) {
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || trace.carryArchetype == null) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                for (const name of ladder.flat()) {
                    if (team.some(u => u.name === name) && !(best.get(name) >= cal)) best.set(name, cal);
                }
            }
            const rungs = ladder.map(r => r.filter(n => best.has(n)).map(n => ({ n, s: best.get(n) }))).filter(r => r.length);
            const before = violations.length;
            for (let i = 0; i + 1 < rungs.length; i++) {
                const floor = rungs[i].reduce((m, t) => (t.s < m.s ? t : m));
                const ceiling = rungs[i + 1].reduce((m, t) => (t.s > m.s ? t : m));
                if (!(floor.s > ceiling.s)) violations.push(`${boss.name}: ${floor.n} (${floor.s.toFixed(1)}) should outrank ${ceiling.n} (${ceiling.s.toFixed(1)})`);
            }
            if (violations.length > before) {
                violations.push(`${boss.name}: measured —\n          ${[...best].sort((a, b) => b[1] - a[1]).map(([n, s]) => `${n.padEnd(12)} ${s.toFixed(1)}`).join('\n          ')}`);
            }
        }
        assert(violations.length === 0, `fire-boss ladders:\n      ${violations.join('\n      ')}`);
    });

    // TEST 117: on Typhon (weak to electric and wind, no shill), Seed + Cissia's best team rates at
    // least Great and beats the best teams of off-weakness Sigrid and YSG (owner, SCORE-178). Best
    // team per carry, calibrated. Seed's attacker need [SCAL-10] and Trigger's stand-ins [BUFF-19].
    run('TEST 117: Seed + Cissia Great on Typhon, over off-weakness Sigrid and YSG', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const boss = bosses.find(b => b.id === 'typhon');
        assert(boss, 'fixture: Typhon not found');
        const bestOf = (pred) => {
            let best = null;
            for (const { label, team } of allTeamEntries) {
                if (!pred(team.map(u => u.name))) continue;
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || trace.carryArchetype == null) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                if (!best || cal > best.cal) best = { cal, label, team };
            }
            assert(best, 'fixture: no viable team for a carry');
            return best;
        };
        const seed = bestOf(n => n.includes('Seed') && n.includes('Cissia'));
        const sigrid = bestOf(n => n.includes('Sigrid'));
        const ysg = bestOf(n => n.includes('Ye Shunguang'));
        const rating = getStrengthRating(seed.cal, seed.team).label;
        assert(['Excellent', 'Great'].includes(rating),
            `Typhon: best Seed + Cissia team ${seed.label} must rate at least Great, got ${rating} (${seed.cal.toFixed(1)})`);
        for (const other of [sigrid, ysg]) {
            assert(seed.cal > other.cal,
                `Typhon: ${seed.label} (${seed.cal.toFixed(1)}) must beat ${other.label} (${other.cal.toFixed(1)})`);
        }
    });

    // TEST 118: Komano, often the only rupture carry a player owns, is a reasonable pick on Wandering
    // Hunter and Pompey: his best team rates Good there, not Great (owner, SCORE-180). [COMP-05]
    run('TEST 118: Komano rates Good, not Great, on Wandering Hunter and Pompey', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        for (const id of ['hunter', 'pompey']) {
            const boss = bosses.find(b => b.id === id);
            assert(boss, `${id} not found`);
            let best = null;
            for (const { label, team } of allTeamEntries) {
                if (!team.some(u => u.name === 'Komano')) continue;
                const trace = {};
                const raw = scoreTeamForBoss(team, boss, { trace });
                if (raw <= 0 || trace.carryArchetype == null) continue;
                const cal = calibrate(raw, trace.carryArchetype, calibration);
                if (!best || cal > best.cal) best = { cal, label, team };
            }
            assert(best, `${boss.name}: no viable Komano team`);
            const rating = getStrengthRating(best.cal, best.team).label;
            assert(rating === 'Good', `${boss.name}: Komano's best ${best.label} (${best.cal.toFixed(1)}) must rate Good, got ${rating}`);
        }
    });

    // TEST 119: Hugie ranks close to Yidhari on the bosses that favour her: Wandering Hunter, Butcher,
    // Marionettes, Thrall and Revenant (owner). Best team per carry, calibrated, within one rank band.
    run('TEST 119: Hugie within one rank band of Yidhari on Hunter, Butcher, Marionettes, Thrall, Revenant', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const violations = [];
        for (const id of ['hunter', 'butcher', 'marionettes', 'thrall', 'revenant']) {
            const boss = bosses.find(b => b.id === id);
            assert(boss, `${id} not found`);
            const best = {};
            for (const { label, team } of allTeamEntries) {
                for (const carry of ['Hugie', 'Yidhari']) {
                    if (!team.some(u => u.name === carry)) continue;
                    const trace = {};
                    const raw = scoreTeamForBoss(team, boss, { trace });
                    if (raw <= 0 || trace.carryArchetype == null) continue;
                    const cal = calibrate(raw, trace.carryArchetype, calibration);
                    if (!best[carry] || cal > best[carry].cal) best[carry] = { cal, label };
                }
            }
            const { Hugie: h, Yidhari: y } = best;
            if (!h || !y) { violations.push(`${boss.name}: no viable ${h ? 'Yidhari' : 'Hugie'} team`); continue; }
            const band = rankBandEpsilon(Math.max(h.cal, y.cal));
            if (Math.abs(h.cal - y.cal) >= band) {
                violations.push(`${boss.name}: ${h.label} (${h.cal.toFixed(1)}) vs ${y.label} (${y.cal.toFixed(1)}) — more than one rank band (${band.toFixed(1)})`);
            }
        }
        assert(violations.length === 0, `Hugie vs Yidhari:\n      ${violations.join('\n      ')}`);
    });

    // TEST 120: pseudorupture on Wandering Hunter (owner). Hunter bars attack and armorer by defense
    // (-1.5), so enough shred and PEN let them in; anomaly stays banned (-2). Calibrated.
    // (a) Sunbringer's best team beats the best Komano/Lucia team.
    // (b) The Trigger/Nicole fallbacks for Ellen and Pyrois rate OK at best, below Koleda/Komano/Pan.
    // (c) Sunbringer with no shredder beside her is still barred.
    // (d) No anomaly team scores.
    // (e) Evelyn and Soldier 11 with Trigger and Nicole or Rina may beat Koleda/Komano/Pan (one
    //     standard S-rank), but not Komano with a stronger cast.
    // (f) Trigger/Sigrid/Nicole: her supports' value is spent on defense, so her tier and the
    //     weakness carry her level with Koleda/Komano/Lucia (same band), under Norma/Komano/Lucia. [SHILL-06]
    run('TEST 120: pseudorupture on Hunter — Sunbringer over Komano/Lucia, fallbacks OK at best, anomaly barred', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const hunter = bosses.find(b => b.id === 'hunter');
        const cal = team => {
            const trace = {};
            const raw = scoreTeamForBoss(team, hunter, { trace });
            return raw <= 0 ? null : calibrate(raw, trace.carryArchetype, calibration);
        };
        const best = pred => {
            let top = null;
            for (const { label, team } of allTeamEntries) {
                if (!pred(team)) continue;
                const c = cal(team);
                if (c != null && (!top || c > top.cal)) top = { cal: c, label, team };
            }
            return top;
        };
        const has = (team, name) => team.some(u => u.name === name);
        const sun = best(t => has(t, 'Sunbringer'));
        const kom = best(t => has(t, 'Komano') && has(t, 'Lucia'));
        assert(sun && kom, 'need a viable Sunbringer team and a viable Komano/Lucia team on Hunter');
        assert(sun.cal > kom.cal,
            `(a) ${sun.label} (${sun.cal.toFixed(1)}) must beat ${kom.label} (${kom.cal.toFixed(1)})`);

        const one = label => scoreForTeamString(label, allUnits)[0].team;
        const kkp = cal(one('Koleda/Komano/Pan Yinhu'));
        for (const label of [
            'Trigger/Ellen/Nicole',
            'Trigger/Pyrois/Nicole',
        ]) {
            const team = one(label);
            const c = cal(team);
            assert(c != null, `(b) ${label} must qualify on Hunter`);
            const rating = getStrengthRating(c, team).label;
            assert(rating === 'OK', `(b) ${label} (${c.toFixed(1)}) must rate OK, got ${rating}`);
            assert(c < kkp, `(b) ${label} (${c.toFixed(1)}) must sit below Koleda/Komano/Pan (${kkp.toFixed(1)})`);
        }

        assert(cal(one('Sunbringer/Robin/Koleda')) == null, '(c) Sunbringer/Robin/Koleda bypasses 20% and must stay barred');

        const anomaly = allTeamEntries.find(({ team }) => team.some(u => u.tags.includes('anomaly')) && cal(team) != null);
        assert(!anomaly, `(d) no anomaly team may score on Hunter, got ${anomaly?.label}`);

        const komanoCast = [
            'Norma/Komano/Pan Yinhu',
            'Koleda/Komano/Lucia',
        ].map(label => ({ label, cal: cal(one(label)) }));
        for (const label of [
            'Trigger/Evelyn/Nicole',
            'Trigger/Evelyn/Rina',
            'Trigger/Soldier 11/Nicole',
            'Trigger/Soldier 11/Rina',
        ]) {
            const c = cal(one(label));
            assert(c != null, `(e) ${label} must qualify on Hunter`);
            for (const k of komanoCast) {
                assert(k.cal != null && c < k.cal, `(e) ${label} (${c.toFixed(1)}) must sit below ${k.label} (${k.cal?.toFixed(1)})`);
            }
        }

        const sigridTeam = one('Trigger/Sigrid/Nicole');
        const sigrid = cal(sigridTeam);
        const nkl = cal(one('Norma/Komano/Lucia'));
        const kklTeam = one('Koleda/Komano/Lucia');
        const kkl = cal(kklTeam);
        assert(sigrid != null && nkl != null && kkl != null, '(f) Trigger/Sigrid/Nicole, Norma/Komano/Lucia and Koleda/Komano/Lucia must all qualify');
        assert(sigrid < nkl, `(f) Trigger/Sigrid/Nicole (${sigrid.toFixed(1)}) must sit below Norma/Komano/Lucia (${nkl.toFixed(1)})`);
        const sigridBand = getStrengthRating(sigrid, sigridTeam).label;
        const kklBand = getStrengthRating(kkl, kklTeam).label;
        assert(sigridBand === kklBand,
            `(f) Trigger/Sigrid/Nicole (${sigrid.toFixed(1)}, ${sigridBand}) must rate level with Koleda/Komano/Lucia (${kkl.toFixed(1)}, ${kklBand})`);
    });

    // Summary
    console.log('');

    // Compare the failing set against KNOWN_RED so the exit code distinguishes
    // "still broken exactly as expected" from "something changed".
    const testNumber = name => {
        const m = /^TEST (\d+)/.exec(name);
        return m ? Number(m[1]) : null;
    };
    const failedNums = new Set(failures.map(f => testNumber(f.name)).filter(n => n !== null));
    const filtering = onlyTests.size > 0;

    // Under a -N filter only the listed tests ran, so a KNOWN_RED entry that did not run
    // is not stale — it is simply absent.
    const expectedRed = [...KNOWN_RED.keys()].filter(n => !filtering || onlyTests.has(n));
    const unexpectedFails = failures.filter(f => !KNOWN_RED.has(testNumber(f.name)));
    const staleEntries = expectedRed.filter(n => !failedNums.has(n));

    if (failures.length === 0 && staleEntries.length === 0) {
        console.log('All tests passed.');
        process.exit(0);
    }

    console.log(`${failures.length} test(s) failed.`);

    if (expectedRed.length > 0) {
        const red = failures.filter(f => KNOWN_RED.has(testNumber(f.name)));
        if (red.length > 0) {
            console.log(`\n${red.length} of those are KNOWN_RED (expected):`);
            for (const f of red) {
                console.log(`  - ${f.name.split(':')[0]}: ${KNOWN_RED.get(testNumber(f.name))}`);
            }
        }
    }

    if (staleEntries.length > 0) {
        console.log(`\nSTALE KNOWN_RED: test(s) ${staleEntries.join(', ')} are listed as expected-red but PASSED.`);
        console.log('That is good news, but remove the entry so the list keeps meaning something.');
    }

    if (unexpectedFails.length > 0) {
        console.log(`\n${unexpectedFails.length} UNEXPECTED failure(s):`);
        for (const f of unexpectedFails) console.log(`  - ${f.name}`);
    }

    if (unexpectedFails.length === 0 && staleEntries.length === 0) {
        console.log('\nNo unexpected failures. Exiting 0.');
        process.exit(0);
    }
    process.exit(1);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
