// tests/rankings/test-partners.mjs (RP). Beside one carry, which teammate is better?

import { getBossResistances, getBossWeaknesses, getPrimaryCarry, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { rankBandEpsilon } from '../../app/public/lib/common/team-builder.js';
import { getStrengthRating } from '../../app/public/lib/common/strength-rating.js';
import { calibrate } from '../../lib/calibration.js';
import { NEUTRAL_BOSS, assert, filterIncludeOneOf, getTopViableTeams, scoreForTeamString, scoreMapForBoss, withBosses, isReleased } from '../../lib/scoring-test-utils.js';

export default function partners(context) {
    const { run, allUnits, bosses, allTeamEntries, calibration, scoreSpec, LADDER_BOSSES, STRICT_LADDER_BOSSES, score, clearlyAbove, farBelowBest } = context;

    // RP01: SAnby proper teams on UCC — ordering and floor
    run('RP01: SAnby proper teams on UCC — ordering and floor (>= 315)', () => {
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
        // Trigger/SAnby/Seed's floor lives in RU08. Split out so the rest of RP01 keeps
        // guarding its other floors and three orderings independently of it.
        assert(tZhao   >= 290, `Trigger+SAnby: Zhao   (${tZhao  }) >= 290`);

        assert(tOrphie > tCissia, `Trigger+SAnby: Orphie (${tOrphie}) > Cissia (${tCissia})`);
        assert(tOrphie > tAstra, `Trigger+SAnby: Orphie (${tOrphie}) > Astra (${tAstra})`);

        // Only Trigger over Ju Fufu is pinned; Dialyn vs Ju Fufu on SAnby lacks playtest data to settle (owner).
        const oTrigger = m.get('Trigger / Orphie / SAnby');
        const oJuFufu = m.get('Ju Fufu / Orphie / SAnby');
        assert(oTrigger > oJuFufu, `SAnby+Orphie: Trigger (${oTrigger}) > Ju Fufu (${oJuFufu})`);

        
    });

    // RP02: YSG + support ladder on Nightmare. Dialyn teams lead, except that Dialyn/Astra (no ether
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
    run('RP02: YSG support ordering (Nightmare)', () => {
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

    // RP03: Lucia on YSG (rupture-irrelevant 3rd) — every Lucia line must score strictly less
    // than every reference support line on the same boss.
    run('RP03: Lucia on YSG below Sunna/Zhao/Astra-style lines (Nightmare, Sweeper)', () => {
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

    // RP04: Hugo + Sunna vs real stunners
    run('RP04: Hugo + Sunna vs stunner bands (Thrall, Marionettes)', () => {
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

    // RP05: Evelyn stunner ordering — Pompey (fire-weak) ladder Norma > {Ju Fufu, Dialyn} >
    // Lighter > Koleda, rest unordered but below Koleda. Ju Fufu and Dialyn are an unordered rung
    // since her P6 (owner, 2026-11-11). On Neutral: Ju Fufu > Koleda. Koleda > Trigger holds where
    // Trigger is resisted (Pompey). [BUFF-03]
    run('RP05: Evelyn stunner ordering (Pompey, Neutral)', () => {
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

    // RP06: Nangong/Miyabi support ordering — Yuzuha > Astra/Sunna > Nicole/Soukaku >> Harumasa.
    // Bringer is excluded: its freeze mechanic gives Soukaku's pseudo-anomaly a bonus that
    // inverts the ordering.
    run('RP06: Nangong/Miyabi support ordering (Butcher, Marionettes)', () => {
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

    // RP07: Nangong/Aria support order — Sunna > Yuzuha > Astra > Zhao > Nicole > Vivian on
    // Sweeper/Butcher. Solo scrambles the middle, so only Sunna-best and Nicole > Vivian hold.
    // Astra passed Zhao once her free chains were priced properly (owner, 2026-11-17, [SCORE-156]).
    run('RP07: Nangong/Aria support order (Solo, Sweeper, Butcher)', () => {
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

    // RP08: Pan vs Astra (rupture) on Hunter
    run('RP08: Pan beats Astra for listed pairs (Hunter)', () => {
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

    // RP09: which support line belongs behind Banyue, and that they are all playable.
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
    run('RP09: Banyue support ladder, and every line stays playable (Pompey, Hunter)', () => {
        // Norma leads Ju Fufu beside Banyue even on-element: see RUPTURE ELEMENT FLIP above
        // RP35 (superseded by [SCORE-156], owner 2026-11-17).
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

    // RP10: Nangong/Yixuan/Sunna — the emergent-team-building proof
    // The FLAGSHIP proof that emergent scoring beats template matching. Sunna reads as a trash
    // pick for a rupture carry (attack/anomaly support beside rupture Yixuan), but Nangong (T0
    // fast stunner) + Sunna's daze + their combined stun-multiplier is exactly what greedy-window
    // Yixuan wants — confirmed by owner playtesting, not just the engine. Full story:
    // ../notes/lessons-learned.md#the-team-that-was-supposed-to-be-the-bane.
    //
    // Sunna's rupture avoid was removed from units.json for the same reason (see RP28).
    run('RP10: Nangong/Yixuan/Sunna rises — Sunna >= Astra on rupture with Nangong', () => {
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

    // RP11: JF vs Astra on Yixuan/Lucia
    run('RP11: Ju Fufu/Yixuan/Lucia > Yixuan/Astra/Lucia (Hunter)', () => {
        const a = scoreForTeamString('Ju Fufu/Yixuan/Lucia', allUnits)[0];
        const b2 = scoreForTeamString('Yixuan/Astra/Lucia', allUnits)[0];
        for (const b of withBosses(bosses, 'Hunter')) {
            assert(
                scoreTeamForBoss(a.team, b, {}) > scoreTeamForBoss(b2.team, b, {}),
                `${b.name}: JF/Yixuan/Lucia should beat Yixuan/Astra/Lucia`
            );
        }
    });

    // RP12: Soukaku activation
    // Lycaon/Yixuan/Soukaku mid; YSG/Zhao/Soukaku mid (boss-dependent); Nangong/Miyabi/Soukaku high.
    run('RP12: Soukaku — mid without anomaly enabler, high with Nangong/Miyabi (where viable)', () => {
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

    // RP13: YSG + Dialyn vs other stunners
    run('RP13: Dialyn/YSG beats JF/YSG (Sunna and Zhao) on Thrall, Defiler, Neutral', () => {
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

    // RP14: MVY below Nangong/Miyabi variants — Solo can invert (Vivian's anomaly package),
    // so only checked on Sweeper/Butcher.
    // (b) The Sweeper is Miyabi's one good corruptive-barrier matchup: NMY stays Excellent through
    // the barrier's cd 1 debuff (owner, 2026-12-02).
    run('RP14: Nangong/Miyabi/Yuzuha > Miyabi/Vivian/Yuzuha (Sweeper, Butcher); NMY Excellent on Sweeper', () => {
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

    // RP15: Yuzuha on rupture (low). The window dropped 15 when the title stopped being paid
    // twice. [PIPE-06]
    run('RP15: Yuzuha on Yixuan/Lucia low vs baselines (Priest, Hunter)', () => {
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

    // RP16: Bringer (Sacrifice) — all MV* high, Yuzu best among listed
    run('RP16: MV* on Bringer (Sacrifice) — all > 300, MVY tops Nicole/Soukaku/Astra', () => {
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

    // RP17: disorder scaling sanity — Nangong > MVY > Astra
    run('RP17: Nangong/Miyabi/Yuzuha > MVY > Miyabi/Astra/Yuzuha (Sacrifice, Fiend)', () => {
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

    // RP18: AoD (Nangong/Aria) beats non-AoD on Priest
    run('RP18: Nangong/Aria/Sunna > Aria/Burnice/Sunna on Priest', () => {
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

    // RP19: Lighter should beat Trigger on fire-weak bosses
    run('RP19: Lighter > Trigger for Evelyn on Pompey', () => {
        const teams = scoreForTeamString('Lighter/Evelyn/Astra,Trigger/Evelyn/Astra', allUnits);
        for (const b of withBosses(bosses, 'Pompey')) {
            const m = scoreMapForBoss(teams, b);
            const lighter = m.get('Lighter / Evelyn / Astra');
            const trigger = m.get('Trigger / Evelyn / Astra');
            assert(lighter > trigger, `${b.name}: Lighter/Evelyn/Astra (${lighter}) should beat Trigger/Evelyn/Astra (${trigger})`);
        }
    });

    // RP20: Sigrid's stunner ladder on ice-weak Marionettes. Norma's free chains feed her
    // scaling.chains 3, so Norma leads. Sigrid's ultimate is strong 2 [SCORE-161], so Dialyn's free
    // ultimate lands and he is next. Lighter and Lycaon are one rung, unordered (0.2 apart), and
    // Koleda trails them on tier. Re-pinned by the owner, 2026-11-17.
    run('RP20: Sigrid stunner ordering — Norma > Dialyn > Lighter, Lycaon > Koleda (Marionettes)', () => {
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

    // RP21: Norma has scaling.atk:3 and damage.chain:3, so Astra's atk/cd/chain-provision
    // suite should make her significantly better than Nicole here.
    run('RP21: Norma/Astra synergy — Astra significantly better than Nicole (Pompey)', () => {
        const t = 'Norma/Evelyn/Astra,Norma/Evelyn/Nicole';
        for (const b of withBosses(bosses, 'Pompey')) {
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const astra = m.get('Norma / Evelyn / Astra');
            const nicole = m.get('Norma / Evelyn / Nicole');
            assert(astra > nicole + 30, `${b.name}: Norma+Astra(${astra?.toFixed(1)}) >> Norma+Nicole(${nicole?.toFixed(1)}) — Astra provides better buff suite`);
        }
    });

    // RP22: Norma is a fire stunner with subdps chain damage; Dialyn is physical with free
    // ultimates. Fire-weak bosses let Norma's on-element bonus + chain provision exceed Dialyn's
    // generic utility. Beside Starlight Billy on physical-weak bosses Norma leads outright: his
    // `scaling.chains: 1` takes her free chains, and her own sub-DPS output is paid [COMP-04]
    // (owner, 2026-11-18; was "one band" before that). Neutral: Dialyn's tier and ultimate
    // provision keep him ahead.
    run('RP22: Norma vs Dialyn — fire-weak favors Norma; beside Starlight Billy, Norma; neutral, Dialyn', () => {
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

    // RP23: Claret/Rina stunner ranking, Roxy > Trigger > Koleda > Lycaon > Anby on
    // electric-weak UCC and electric-neutral Marionettes alike. Typhon
    // (electric + wind weak) is checked separately on a Claret/Nicole base, since Rina (evasive
    // assist) can't join Typhon's 3-defensive-assist requirement and Lycaon can't join either:
    // Roxy > Trigger > Koleda > Anby.
    run('RP23: Claret stunner order — electric-weak, electric-neutral, and Typhon', () => {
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

    run('RP24: Nangong/Miyabi/Yuzuha is Miyabi\'s strongest composition, per boss', () => {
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
    run('RP25: a third anomaly agent does not out-value a strong support for Miyabi', () => {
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
    // measuring composition rather than partner quality. That rule is pinned by RS19 instead.
    const PARTNER_THIRDS = ['Yuzuha', 'Astra', 'Nicole'];
    run('RP26: Miyabi\'s anomaly partners — Vivian first, then Burnice unless the third buffs disorders', () => {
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

    // RP27: the owner's Miyabi best-in-slot ladder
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
    run('RP27: Miyabi best-in-slot ladder (owner-stated)', () => {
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

    // RP28: Sunna beats Astra on attack and anomaly carries (owner spec from play results).
    // Re-specified by the owner 2026-11-22. Carries in tiers 0-1.5 (Orphie is a support in practice and
    // is not counted); direction only; Sunna the pick in at least 54% of cases (rounded), per archetype.
    //  * ATTACK: on every real boss, each carry's best team that rates Good or better and runs no Cecilia;
    //    count whether it runs Sunna or Astra (teams running neither are left out). Cecilia outranks both
    //    on attack teams (owner); this test asks only Sunna vs Astra, not where Cecilia falls.
    //  * ANOMALY: Sunna can only join an anomaly team through her faction, so compare the carry's best
    //    Sunna shape (Aria with Sunna; anyone else as Nangong/<carry>/Sunna) with its best Astra team,
    //    the carry the PRIMARY in both (not a sub-DPS), both rating at least OK.
    // The rupture half was removed earlier (playtesting): ../notes/lessons-learned.md#the-team-that-was-supposed-to-be-the-bane.
    run('RP28: Sunna beats Astra on attack/anomaly carries', () => {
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

    // RP29: the Remielle/Velina third-slot ladder (owner playtest)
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
    // RP27 for the same pattern on the Miyabi ladder). Girtablullu and Stagnant Aberrant are
    // the two anomaly-shill bosses that are element-neutral to every unit here, so they are
    // where the ladder is a statement about the units rather than the matchup. DO NOT widen this
    // to every boss; it will fail, and correctly.
    run('RP29: Remielle/Velina third-slot ladder on element-neutral bosses', () => {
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
            // as RP24/RP26/82.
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
            // RS15 being right, not the ladder being wrong. Quantifying over the full chain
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

    // MF06 lives in test-mechanics.mjs. It pins the conjunctive-group MECHANISM, which is
    // roster-independent, and it had been rewritten onto live data twice already (Alice's
    // "Remielle+Velina", then SAnby's "Trigger+Seed") — breaking both times when that data was
    // removed rather than when the mechanism changed. It now runs against a synthetic clone.

    // RP30: which support belongs behind Nangong and an anomaly carry.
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
    run('RP30: Nangong/<anomaly> support order — Yuzuha > Sunna > Astra, except Aria', () => {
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

    // RP31: the Remielle/VIVIAN third-slot ladder (owner playtest)
    //
    // The sister of RP29. Same shape — third slot behind Remielle, asserted on the same two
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
    //   Miyabi's frost procs vortex badly (`VORTEX_TIERS['ice:frost']` is 0.8 — see RS15 and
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
    // reason as in RP29. Neither is a rung. Do not add them without a fresh ruling on where
    // they belong.
    //
    // Violations are COLLECTED, not thrown on sight, so a break at the top cannot hide the rest.
    run('RP31: Remielle/Vivian third-slot ladder on element-neutral bosses', () => {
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

    // RP32: Severian's stunner on wind-weak bosses — Roxy over Norma beside Sunna, and on Thrall
    // both Sunna lines above both Astra lines.
    //
    // Owner-stated before any scores were shown: behind Severian, Roxy beats Norma on wind-weak
    // bosses. Restated 2026-11-17 (owner): the order may differ by support, as long as both Sunna
    // options sit above both Astra options. Mechanics MP07 proves the wind passive. [BUFF-09]
    //
    // SCORCHED HORIZON: HIGHLY UNINTUITIVE BUT ACTUALLY CORRECT (owner, 2026-11-18). Horizon charges a
    // carry with no crit-damage supply (-32 for Severian). Roxy and Astra supply crit damage; Norma
    // and Sunna do not, so Norma/Sev/Sunna is the only line left unmitigated and falls below both
    // Astra lines. Pinned as measured: Roxy/Sunna > both Astra lines (unordered) > Norma/Sunna.
    run('RP32: Severian prefers Roxy over Norma on wind-weak bosses', () => {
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

    // RP33: backfill supports and stunners off their intended archetype are viable, not crushed.
    //
    // Owner rulings (2026-10-15):
    // (a) Nangong/Pyrois/Sunna belongs alongside Dialyn/Pyrois/Sunna on Vesper. Nangong is a
    //     stunner doing her base job with her anomaly half idle — capped, not discounted. Both are
    //     attack, so raw scores compare. [TWM-03] Tolerance 27, was 25: both Nangong and Sunna are
    //     Solo-favored, and the second favored unit now earns +6 [SHILL-05] (owner, 2026-11-29).
    // (b) Soukaku is an adequate backfill for ice rupture Yidhari — "objectively better than Lucy"
    //     — on the ice-weak bosses. Her avoid is `rupture:!ice`. Zhao's ordering is deliberately not
    //     pinned: her `avoid: rupture` is under review. [ARCH-06]
    run('RP33: Nangong/Pyrois/Sunna sits beside Dialyn/Pyrois/Sunna; Soukaku backfills Yidhari over Lucy', () => {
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

    // RP34: Ju Fufu beside YSG across the bosses that suit YSG or are neutral to her. RP02 pins
    // the full ladder on one boss; this pins one rule on many. On all but Pompey, the normative YSG
    // lines beat every Ju Fufu+YSG team. On fire-weak Pompey her element lifts a Ju Fufu team past
    // YSG/Astra/Sunna. Ju Fufu over Astra/Sunna elsewhere is accepted post-P6, so Astra is not
    // asserted there. No neutral boss: it says little about a real fight. (Owner, 2026-11-16.)
    run('RP34: Ju Fufu beside YSG — under the normative YSG lines on YSG bosses; above Astra/Sunna on Pompey', () => {
        const YSG = 'Ye Shunguang';
        const jfSpecs = allUnits.filter(u => isReleased(u) && u.name !== 'Ju Fufu' && u.name !== YSG).map(u => `Ju Fufu/${YSG}/${u.name}`).join(',');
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

    // Rupture stunner ladders, RP35, RP36, RP37, RP38 (owner, 2026-11-03). One test per rupture carry, each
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
    // an artefact of free chains paying ~1. Yixuan never flipped, and Billy is banded (RP36).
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

    // RP35: Yixuan's stunner ladder, on Miasma Priest and Unknown Corruption Complex.
    run('RP35: Yixuan stunner ladder beside Lucia (Priest, UCC)', () => {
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

    // RP36: Starlight Billy's stunner ladder, on The Defiler and Thrall & Sobek.
    run('RP36: Starlight Billy stunner ladder beside Lucia (Defiler, Thrall)', () => {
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

    // RP37: Yidhari's stunner ladder, on Thrall & Sobek and Wandering Hunter.
    run('RP37: Yidhari stunner ladder beside Lucia (Thrall, Hunter)', () => {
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

    // RP38: Banyue's stunner ladder, on Notorious Pompey and Wandering Hunter.
    run('RP38: Banyue stunner ladder beside Lucia (Pompey, Hunter)', () => {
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

    // RP39: the stunner ladder beside Severian and Sigrid matches the game's direction
    // (SCORE-158 acceptance, owner 2026-11-18). Dialyn is the anchor; Norma and Roxy (season 3) and
    // Ju Fufu's P6 are sidegrades. On the owner's boss set, best single-stunner team per boss,
    // calibrated:
    //   C1  Ju Fufu is the best stunner on fewer than half of each carry's viable bosses.
    //   C2  Sigrid: Ju Fufu beats Roxy on at most half. Severian: Ju Fufu leads Roxy by at most one rank
    //       band; Roxy may lead (anomaly procs). Cecilia, being wind, switches on Severian's wind
    //       self-buff, which was Roxy's main value to him (owner). Norma leads Roxy by at most 3 rank
    //       bands, except where the boss's weakness or resistance favours one of them (fire, wind).
    //   C3  Ju Fufu beats Dialyn on at most 45%.
    run('RP39: Severian and Sigrid stunner ladder — Ju Fufu, Norma and Roxy are sidegrades to Dialyn', () => {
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

    // RP40: Sigrid's partner ladders, measured and accepted by the owner (2026-11-18). One rung per
    // line; names inside a rung sit within one rank band and are unordered.
    // Stunners beside Sigrid/Sunna. Supports beside Lycaon/Sigrid, a neutral stunner: Norma would
    // take the support's buffs too and distort the ladder (owner). On Revenant, Astra and Rina are not
    // viable here: the team falls one reliable defensive assist short of the boss's three.
    run('RP40: Sigrid partner ladders — stunners beside Sunna, supports beside Lycaon (Revenant, Thrall, Marionettes)', () => {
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

    // Velina vortexes instead of disordering, so Kafka's Disorder buff lands on nobody beside her;
    // on disorder-weak Butcher that must cost real points. The size is the pin, not the order. [BUFF-12]
    run('RP41: Kafka\'s disorder buff whiffs beside Velina (Butcher)', () => {
        for (const b of withBosses(bosses, 'Butcher')) {
            clearlyAbove(score('Kafka/Vivian/Yuzuha', b), score('Kafka/Velina/Yuzuha', b), { bands: 11 });
        }
    });

    // Yuzuha's anomaly and disorder buffs land on nobody beside a rupture carry. Lucia is the
    // right partner for Yixuan and is not what makes this weak.
    run('RP42: Yuzuha on Yixuan/Lucia is duo-plus-waste (Neutral)', () => {
        for (const b of withBosses(bosses, 'Neutral')) {
            farBelowBest('Yixuan/Lucia/Yuzuha', b, { bands: 30 });
        }
    });
}
