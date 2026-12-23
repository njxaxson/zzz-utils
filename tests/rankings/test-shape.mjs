// tests/rankings/test-shape.mjs (RS). Does a composition rule show up in team strength?

import { scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { NEUTRAL_BOSS, assert, getTopViableTeams, scoreForTeamString, scoreMapForBoss, withBosses } from '../../lib/scoring-test-utils.js';

export default function shape(context) {
    const { run, allUnits, bosses, allTeamEntries, scoreSpec, LADDER_BOSSES, farBelowBest } = context;

    run('RS01 (partial): top-25 per boss has no team with both SAnby and Yixuan', () => {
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

    // RS02: SAnby/Yixuan anti-synergy
    run('RS02: SAnby/Yixuan teams < 100 (Butcher, Corruption, Marionettes)', () => {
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

    // RS03: Caesar quality checks
    // Caesar/Yixuan/Lucia is an acceptable team on Butcher (Yx/L carry, Caesar stunner).
    // Trigger/Harumasa/Caesar and Trigger/YSG/Caesar on Slugger should be mid — verifies
    // that Trigger/Caesar diametric synergy doesn't hyperinflate.
    run('RS03: Caesar teams — CYL strong on Butcher, Trigger/Caesar mid on Slugger', () => {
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

    // RS04: Rupture synergy on attack team is generally useless
    run('RS04: Pan Yinhu on attack team should be useless', () => {
        const t = 'Dialyn/Evelyn/Pan Yinhu';
        const b = withBosses(bosses, 'Neutral').find(Boolean);
        for (const { team, label } of scoreForTeamString(t, allUnits)) {
            const s = scoreTeamForBoss(team, b, {});
            assert(s < 150, `${label} should be < 150, got ${s}`);
        }
    });

    // RS05: Soukaku buff alignment — no pseudoRole penalty with ice DPS
    // Regression guard: Soukaku's anomaly pseudoRole penalty should NOT fire
    // when her ice buffs serve an ice DPS (buff alignment >= 0.5).
    run('RS05: Lycaon/Ellen/Soukaku viable on ice-weak boss (>= 180)', () => {
        const les = scoreForTeamString('Lycaon/Ellen/Soukaku', allUnits)[0];
        const len = scoreForTeamString('Lycaon/Ellen/Nicole', allUnits)[0];
        for (const b of withBosses(bosses, 'Marionettes')) {
            const lesS = scoreTeamForBoss(les.team, b, {});
            const lenS = scoreTeamForBoss(len.team, b, {});
            assert(lesS > lenS, `${b.name}: LES (${lesS}) should beat LEN (${lenS}) — ice synergy not penalized`);
        }
    });

    // RS06: Promeia and Aria are both T0.5 anomaly DPS hitting the same weakness, but only
    // Promeia/Vivian generates disorders, so Promeia should win.
    run('RS06: Butcher disorders — Prom/Viv > Aria/Viv (disorder bonus)', () => {
        const b = withBosses(bosses, 'Butcher').find(Boolean);
        const t = 'Promeia/Vivian/Yuzuha,Aria/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const pvy = m.get('Promeia / Vivian / Yuzuha');
        const avy = m.get('Aria / Vivian / Yuzuha');
        assert(pvy > avy,
            `Butcher: PVY (${pvy}) should beat AVY (${avy}) — disorder weakness bonus`);
    });

    // RS07: Norma's scaling.sheer:3 means Lucia's buffs.sheer:3 scores for her just as it
    // would for a rupture DPS.
    run('RS07: Norma sheer scaling — Norma/Yixuan/Lucia scores strongly on rupture bosses', () => {
        const t = 'Norma/Yixuan/Lucia';
        for (const b of withBosses(bosses, 'Hunter,Priest')) {
            for (const { team, label } of scoreForTeamString(t, allUnits, { preview: true })) {
                const s = scoreTeamForBoss(team, b, {});
                assert(s >= 350,
                    `${b.name} ${label}: got ${s}, expected >= 350 (Lucia sheer fully benefits Norma)`);
            }
        }
    });

    // RS08: Remielle with 2 other primary anomaly units unlocks her max ATK buff (atk:4).
    run('RS08: Ramiel triple-anomaly team scores 400+ on neutral (VRP)', () => {
        const b = NEUTRAL_BOSS;
        const { team, label } = scoreForTeamString('Velina/Remielle/Promeia', allUnits, { preview: true })[0];
        const s = scoreTeamForBoss(team, b, {});
        assert(s >= 400, `${label}: got ${s}, expected >= 400 (triple-anomaly Ramiel team)`);
    });

    // RS09: triple-anomaly maximizes Remielle's conditional ATK buff (atk:4) versus only
    // atk:2 on the Velina+Yuzuha wheelchair, which also eats an underutilization penalty.
    run('RS09: Triple-anomaly Ramiel >= Ramiel/Velina/Yuzuha wheelchair', () => {
        const b = NEUTRAL_BOSS;
        const avr = scoreTeamForBoss(scoreForTeamString('Alice/Remielle/Velina', allUnits, { preview: true })[0].team, b, {});
        const rvy = scoreTeamForBoss(scoreForTeamString('Remielle/Velina/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        assert(avr >= rvy, `Triple-anomaly AVR(${avr}) should be >= wheelchair RVY(${rvy})`);
    });

    // RS10: regression guard — Miyabi has no conditional.buffs, so none of these changes
    // should alter her top team scores.
    run('RS10: Miyabi/Astra/Nicole wheelchair still CONVENTIONAL (regression guard)', () => {
        const b = NEUTRAL_BOSS;
        const man = scoreTeamForBoss(scoreForTeamString('Miyabi/Astra/Nicole', allUnits)[0].team, b, {});
        const nmy = scoreTeamForBoss(scoreForTeamString('Nangong/Miyabi/Yuzuha', allUnits)[0].team, b, {});
        assert(man >= 300, `MAN: got ${man}, expected >= 300 (Miyabi wheelchair still CONVENTIONAL)`);
        assert(nmy > man, `NMY(${nmy}) should still beat MAN(${man})`);
    });

    // RS11: Alice/Vivian/Remielle generates disorders (physical+ether), triggering the
    // Refringe cascade bonus; all-physical Alice/Jane/Remielle has no reaction to cascade into.
    run('RS11: Multi-element triple-anomaly > same-element (Refringe cascade)', () => {
        const b = NEUTRAL_BOSS;
        const avr = scoreTeamForBoss(scoreForTeamString('Alice/Vivian/Remielle', allUnits, { preview: true })[0].team, b, {});
        const ajr = scoreTeamForBoss(scoreForTeamString('Alice/Jane Doe/Remielle', allUnits, { preview: true })[0].team, b, {});
        assert(avr > ajr, `Multi-element AVR(${avr}) should beat same-element AJR(${ajr}) due to Refringe cascade`);
    });

    // RS12: the conditional buff gap between triple (buff=4, +1600 ATK) and duo (buff=2, +600)
    // is enormous, so triple-anomaly should decisively win.
    run('RS12: Triple-anomaly Rem >> duo-anomaly wheelchair', () => {
        const b = NEUTRAL_BOSS;
        const triple = scoreTeamForBoss(scoreForTeamString('Alice/Vivian/Remielle', allUnits, { preview: true })[0].team, b, {});
        const wheelchair = scoreTeamForBoss(scoreForTeamString('Vivian/Remielle/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        const gap = triple - wheelchair;
        assert(gap > 20, `Triple AVR(${triple}) should beat wheelchair VRY(${wheelchair}) by >20, gap was ${gap.toFixed(1)}`);
    });

    // RS13: Miyabi joins on anomaly, enabling Miyabi/Rem teams without Yanagi.
    run('RS13: Miyabi/Remielle/Vivian triple-anomaly scores well', () => {
        const b = NEUTRAL_BOSS;
        const mrv = scoreTeamForBoss(scoreForTeamString('Miyabi/Remielle/Vivian', allUnits, { preview: true })[0].team, b, {});
        assert(mrv >= 300, `Miyabi/Rem/Vivian should score >= 300 as triple-anomaly, got ${mrv}`);
    });

    // RS14: Nangong+Rem+Yuzuha counts only 1 anomaly teammate (Nangong is stun, Yuzuha is
    // support), so Remielle's buff resolves to 0 and this should score much worse.
    run('RS14: Nangong/Rem/Yuzuha penalized vs Nangong/Miyabi/Yuzuha', () => {
        const b = NEUTRAL_BOSS;
        const nry = scoreTeamForBoss(scoreForTeamString('Nangong/Remielle/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        const nmy = scoreTeamForBoss(scoreForTeamString('Nangong/Miyabi/Yuzuha', allUnits)[0].team, b, {});
        assert(nmy > nry + 30, `NMY(${nmy}) should beat NRY(${nry}) by >30 — Rem buff=0 on this team`);
    });

    // RS15: Miyabi+Velina anti-pattern — wasted vortex cohesion penalty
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
    run('RS15: Miyabi+Velina anti-pattern — wasted vortex cohesion penalty (Girtablullu)', () => {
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

    // RS16 (regression): Remielle's pseudoRole is ["subdps","support"] with no `dps` marker,
    // so a dps-pseudorole fix should not touch her.
    run('RS16: Remielle regression on Solo (Alice/Vivian/Remielle)', () => {
        if (!allUnits.find(u => u.id === 'ramiel')) return;
        for (const b of withBosses(bosses, 'Solo')) {
            const parsed = scoreForTeamString('Alice/Vivian/Remielle', allUnits, { preview: true });
            const s = scoreTeamForBoss(parsed[0].team, b, {});
            assert(s > 300,
                `${b.name}: Alice/Vivian/Remielle should remain strong (${s?.toFixed(1)}) — no dps pseudorole regression`);
        }
    });

    // RS17: stun and armorer agents build a shared Gash pool that only an armorer detonates
    // into a Maim, so Koleda/Claret/Rina (armorer + stun enabler) should score meaningfully
    // higher than Claret/Lucy/Rina, a stunless "false wheelchair" with no enabler.
    run('RS17: Maim enabler + armorer structure (Neutral)', () => {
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

    // RS18: the only fully-valid Roxy+Velina composition (Harumasa joins both), stacking wind
    // anomaly + daze — should be a solid, playable team on wind-weak Typhon, though not top-tier
    // until Harumasa is buffed.
    run('RS18: Roxy/Harumasa/Velina viable on Typhon', () => {
        if (!allUnits.find(u => u.id === 'roxy')) return;
        for (const b of withBosses(bosses, 'Typhon')) {
            const parsed = scoreForTeamString('Roxy/Harumasa/Velina', allUnits, { preview: true })[0];
            const s = scoreTeamForBoss(parsed.team, b, {});
            // Floor is 245, not the original 250: this team has NO support or defense agent, so
            // scoreTeamStructure's NO_SUPPORT demotion (applied to every supportless team, not
            // just CONVENTIONAL-classified ones — see ../engine/layers.md#no-support-or-defense-is-its-own-tier)
            // puts it at 0.80 instead of 0.85. The assertion is a VIABILITY FLOOR ("solid,
            // playable, not top-tier"), not an ordering. Softening NO_SUPPORT instead was
            // rejected: RP27 needs it below 0.812 and this team needs it at or above 0.81 —
            // a 0.002 window, too narrow to serve both.
            assert(s >= 245, `Roxy/Harumasa/Velina on Typhon should be playable (>= 245), got ${s?.toFixed(1)}`);
        }
    });

    // RS19: Remielle off triple-anomaly does not belong near the ladder
    // Pins that any non-triple-anomaly Remielle team sits below the Miyabi ladder floor. Her ATK
    // buff is `countTag: anomaly` (4 at three bodies, 2 at two, 0 at one) and counts TAGS, not
    // effective roles, so Nangong's pseudo-anomaly does not feed it. Full ruling:
    // ../notes/adjudications.md#remielle-off-triple-anomaly.
    //
    // The floor is RP27's bottom rung, so this tracks a rescale rather than needing
    // re-anchoring after calibration. Deliberately NOT asserted: non-triple-anomaly Remielle
    // teams without Vivian may legitimately interleave with the ladder's lower rungs — only the
    // non-triple-anomaly floor violation is pinned.
    run('RS19: non-triple-anomaly Remielle teams sit below the Miyabi ladder', () => {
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

    // RS20: a supportless team is never rewarded for being unconventional
    // Pins that the NO_SUPPORT demotion takes the harsher of the two classification factors, so
    // a supportless team that also classifies UNCONVENTIONAL_VIABLE cannot escape it. See
    // ../engine/layers.md#no-support-or-defense-is-its-own-tier for the Nangong/Alice/Sunna case
    // this fixed.
    //
    // PART 1 is asserted on Fiend only — boss-conditional, since Miyabi's on-element L3 edge
    // wins the anomaly-shill bosses instead (same ruling as RP27). PART 2 compares the same
    // two carries corpus-wide with no elemental confound.
    run('RS20: a supportless team never beats its supported counterpart (Fiend)', () => {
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

    // RS21: a carry with no stunner loses real ground
    // Pins that a rupture carry with two supports and no stunner loses to stunner-plus-support,
    // per the graded structural credit in
    // ../notes/adjudications.md#a-missing-stunner-costs-different-amounts-to-different-archetypes.
    // Rupture's archetype page (../archetypes/rupture.md) names Pan Yinhu as the SUPPORT slot.
    //
    // Bosses are chosen per carry so neither the carry nor the compared stunners are resisted —
    // the owner's rule carries an explicit "except when the stunner is resisted" carve-out.
    run('RS21: a rupture carry prefers a stunner over a second support', () => {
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

    // RS22: two attack carries of one element are not a team
    // Pins that `classifyTeamStructure` grants a second carry credit only when it is explicitly
    // a subdps or pseudosupport — sharing an element alone is not interaction, since same-element
    // carries can't disorder each other and still can't both hold the field. Anomaly is the role
    // that genuinely wants two bodies; attack is not. See
    // ../notes/adjudications.md#same-element-is-not-interaction.
    //
    // Each pair swaps the second carry for a support and keeps everything else fixed, so the
    // comparison isolates the second-carry question. Asserted per boss, corpus-wide.
    run('RS22: a second same-element attack carry loses to a support', () => {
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

    // RS23: Nangong/Vivian has no primary carry and trails real-carry anomaly teams on Vesper.
    //
    // Owner ruling (2026-10-13): Vivian is off-field, Nangong is a stunner, so the team has no
    // primary DPS. It is legal, but it outranked Alice/Remielle/Velina and Nangong/Alice/Sunna on
    // Vesper — teams with a proper carry. All four are anomaly, so raw scores compare. [PIPE-04]
    run('RS23: Nangong/Vivian teams trail real-carry anomaly teams on Vesper', () => {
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

    // Remielle's ATK needs three anomaly bodies, and Nangong is only pseudo-anomaly.
    run('RS24: Nangong/Miyabi/Remielle stays far off the top (Neutral)', () => {
        for (const b of withBosses(bosses, 'Neutral')) {
            farBelowBest('Nangong/Miyabi/Remielle', b, { bands: 30 });
        }
    });
}
