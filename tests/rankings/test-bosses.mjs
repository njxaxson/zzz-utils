// tests/rankings/test-bosses.mjs (RB). Does a boss's design move the right teams?

import { resolveBossVariation, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { rankBandEpsilon } from '../../app/public/lib/common/team-builder.js';
import { getStrengthRating } from '../../app/public/lib/common/strength-rating.js';
import { calibrate } from '../../lib/calibration.js';
import { assert, scoreForTeamString, scoreMapForBoss, withBosses } from '../../lib/scoring-test-utils.js';

export default function bosses(context) {
    const { run, allUnits, bosses, allTeamEntries, calibration } = context;

    // RB01: Orphie fire resist vs Cissia on Slugger
    run('RB01: Trigger/Cissia/Seed > Trigger/Orphie/SAnby on Slugger', () => {
        const b = withBosses(bosses, 'Slugger').find(Boolean);
        const t = 'Trigger/Orphie/SAnby,Trigger/Cissia/Seed,Trigger/Cissia/SAnby,Ju Fufu/Orphie/SAnby';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        assert(
            m.get('Trigger / Cissia / Seed') > m.get('Trigger / Orphie / SAnby'),
            'Slugger: Cissia/Seed should edge Orphie line'
        );
    });

    // RB02: UCC (Corruption Complex) rates anomaly -1: Miyabi teams stay viable but pay for it,
    // so they score below the UCC open variation, which rates nothing. Checked on Marionettes too. [SHILL-01]
    run('RB02: Miyabi/Astra/Nicole 290+ on Marionettes; UCC anomaly -1 costs Miyabi against the open variant', () => {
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

    // RB03: Promeia ice vortex dominance on Scorched Horizon
    run('RB03: Promeia teams dominate Scorched Horizon; outscore Miyabi teams', () => {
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

    // RB04: Lighter/Promeia/Burnice abloom synergy on Scorched Horizon
    run('RB04: Lighter/Promeia/Burnice competitive on Scorched Horizon (abloom + vortex)', () => {
        const teams = scoreForTeamString('Lighter/Promeia/Burnice', allUnits);
        for (const b of withBosses(bosses, 'Horizon')) {
            const m = scoreMapForBoss(teams, b);
            const lpb = m.get('Lighter / Burnice / Promeia');
            assert(lpb > 320, `${b.name}: LPB (${lpb}) expected > 320 (abloom + dual vortex)`);
        }
    });

    // RB05: Miyabi weakness on Horizon vs strength on Sacrifice Bringer
    run('RB05: Miyabi/Vivian/Yuzuha much stronger on Bringer than Horizon', () => {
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

    // RB06: Polarity providers mitigate Miyabi on Horizon
    run('RB06: Nangong/Miyabi/Yuzuha > Miyabi/Vivian/Yuzuha on Horizon (polarity mitigation)', () => {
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

    // RB07: Regression — existing compositions unchanged on non-Horizon bosses
    run('RB07: Key compositions identical on Sacrifice Bringer (no vortex regression)', () => {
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

    // RB08: Vesper's veil weakness rewards veil providers proportionally — Sunna (veils:3)
    // beats zero-veil Astra, and Zhao (veils:2) beats zero-veil Nicole.
    run('RB08: Vesper veil weakness — Sunna > Astra; Zhao > Nicole (veil generation bonus)', () => {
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

    // RB09: both Miyabi (frost) and Promeia (ice) get Bringer's full freeze bonus (+60); Alice
    // (ether anomaly) gets none and should score clearly below both.
    run('RB09: Bringer freeze — ice anomaly teams score high; non-ice anomaly does not benefit', () => {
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

    // RB10: Sweeper's stun weakness gives any team with a stunner +15, one of several
    // contributors here, so the gap should be well above that floor.
    run('RB10: Sweeper stun weakness — stunner team outscores stunnerless team by meaningful gap', () => {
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

    // RB11: Promeia has no CD scaling (baseline 0) so takes zero of Horizon's CD debuff, while
    // Miyabi's scaling.cd:3 eats a real penalty — Promeia teams should clearly beat Miyabi teams.
    // Separately, Astra's buffs.cd:3 should fully offset the debuff for an attacker.
    run('RB11: Scorched Horizon CD debuff — Promeia unpenalized over Miyabi; Astra offsets for attackers', () => {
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

    // RB12: Promeia and Vivian share abloom:3, but Promeia also gets an ice vortex advantage
    // on Horizon, so her team should outscore Vivian's.
    run('RB12: Scorched Horizon abloom weakness — Promeia/Nangong/Yuzuha > Vivian/Nangong/Yuzuha', () => {
        const b = withBosses(bosses, 'Horizon').find(Boolean);
        const t = 'Nangong/Promeia/Yuzuha,Nangong/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const npy = m.get('Nangong / Promeia / Yuzuha');
        const nvy = m.get('Nangong / Vivian / Yuzuha');
        assert(npy > nvy,
            `Horizon: NPY (${npy}) should beat NVY (${nvy}) — ice vortex + abloom + favored advantages`);
    });

    // RB13: Promeia/Vivian/Yuzuha > Nangong/Promeia/Yuzuha > Nangong/Vivian/Yuzuha on Scorched
    // Horizon. Vivian's P6 combines with Promeia's abloom buff, so she passes Nangong as Promeia's
    // partner (owner, 2026-11-11). Before her P6 the two were a near-tie with no order claimed.
    run('RB13: PVY > NPY > Nangong/Vivian/Yuzuha (Scorched Horizon)', () => {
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

    // RB14: Infernal Revenant. Weak to crit damage, buildup debuff 6, anomaly rated -1: Strong Miyabi teams (NMY, NMS, etc.)
    // are the only good anomaly answers, and attack and rupture are favored over NON-Miyabi anomaly. Sigrid and
    // Severian lead, and Yidhari is level with Miyabi or above (owner, 2026-11-18). No Miyabi team is Excellent
    // there; NMY is Great (owner, 2026-11-25). Calibrated, because it compares archetypes. [WEAK-02] [WEAK-03] [SHILL-02]
    run('RB14: Revenant — Strong Miyabi teams are the only good anomaly teams; attack and rupture lead the rest', () => {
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

    // RB15: the stunless stun-shill credit on Thrall (see documentation/archetypes/stunless.md).
    // A stunless carry clears a stun shill without spending a slot on a stunner, and the engine
    // prices that freed slot (STUNLESS_SHILL_CREDIT); the size of that credit is what lets bucketing
    // TEST 1 send Dialyn to Priest. Strict disqualification of a stunnerless team is covered by MB14 and 75.
    run('RB15: stunless stun-shill credit — YSG double support on par with Dialyn/YSG on Thrall; lenient stunnerless below a stunner', () => {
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

    // RB16: pseudorupture on Wandering Hunter (owner). Hunter bars attack and armorer by defense
    // (-1.5), so enough shred and PEN let them in; anomaly stays banned (-2). Calibrated.
    // (a) Sunbringer's best team beats the best Komano/Lucia team.
    // (b) The Trigger/Nicole fallbacks for Ellen and Pyrois rate OK at best, below Koleda/Komano/Pan.
    // (c) Sunbringer with no shredder beside her is still barred.
    // (d) No anomaly team scores.
    // (e) Evelyn and Soldier 11 with Trigger and Nicole or Rina may beat Koleda/Komano/Pan (one
    //     standard S-rank), but not Komano with a stronger cast.
    // (f) Trigger/Sigrid/Nicole: her supports' value is spent on defense, so her tier and the
    //     weakness carry her level with Koleda/Komano/Lucia (same band), under Norma/Komano/Lucia. [SHILL-06]
    run('RB16: pseudorupture on Hunter — Sunbringer over Komano/Lucia, fallbacks OK at best, anomaly barred', () => {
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

    // RB17: Discordant Solo — Aria/Velina/Sunna may lead Aria/Remielle/Velina only from inside one rank
    // band (owner: Remielle's team is the better one, so Sunna must stay free to go elsewhere).
    run('RB17: Solo — Aria/Velina/Sunna within one band of Aria/Remielle/Velina', () => {
        const boss = bosses.find(b => b.id === 'vesper');
        assert(boss, 'Discordant Solo not found');
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const cal = (...names) => {
            const entry = allTeamEntries.find(({ team }) => names.every(n => team.some(u => u.name === n)));
            assert(entry, `fixture: no legal team ${names.join('/')}`);
            const trace = {};
            const raw = scoreTeamForBoss(entry.team, boss, { trace });
            assert(raw > 0 && trace.carryArchetype != null, `${names.join('/')} must qualify on Solo`);
            return calibrate(raw, trace.carryArchetype, calibration);
        };
        const sunna = cal('Aria', 'Velina', 'Sunna');
        const remielle = cal('Aria', 'Remielle', 'Velina');
        const band = rankBandEpsilon(Math.max(sunna, remielle));
        assert(sunna - remielle < band, `Aria/Velina/Sunna (${sunna.toFixed(1)}) must not lead Aria/Remielle/Velina (${remielle.toFixed(1)}) by a full band (${band.toFixed(1)})`);
    });

    // RB18: SAnby's aftershock teams are cohesive but don't out-damage modern carries (owner). [BUFF-06]
    // Part (b): on Kusarikku she may edge out Severian, but only from inside one rank band.
    run('RB18: SAnby/Orphie sits under Seed teams and modern carries', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const cal = (bossId, label) => {
            const boss = bosses.find(b => b.id === bossId);
            assert(boss, `${bossId} not found`);
            const names = label.split('/');
            const entry = allTeamEntries.find(({ team }) => names.every(n => team.some(u => u.name === n)));
            assert(entry, `fixture: no legal team ${label}`);
            const trace = {};
            const raw = scoreTeamForBoss(entry.team, boss, { trace });
            assert(raw > 0 && trace.carryArchetype != null, `${label} must qualify on ${bossId}`);
            return calibrate(raw, trace.carryArchetype, calibration);
        };
        const team = 'SAnby/Trigger/Orphie';
        for (const [bossId, above] of [
            ['ucc', 'Ju Fufu/Seed/Cissia'],
            ['defiler', 'Ju Fufu/Seed/Cissia'],
            ['defiler', 'Dialyn/Seed/Orphie'],
            ['defiler', 'Roxy/Claret/Robin'],
            ['nightmare', 'Dialyn/Seed/Orphie'],
            ['nightmare', 'Dialyn/Seed/Cissia'],
            ['revenant', 'Norma/Evelyn/Sunna'],
            ['revenant', 'Norma/Seed/Orphie'],
        ]) {
            const s = cal(bossId, team), a = cal(bossId, above);
            assert(s < a, `(a) ${bossId}: ${team} (${s.toFixed(1)}) must sit under ${above} (${a.toFixed(1)})`);
        }
        const sanby = cal('kusa', 'SAnby/Ju Fufu/Orphie');
        const severian = cal('kusa', 'Severian/Ju Fufu/Orphie');
        const band = rankBandEpsilon(Math.max(sanby, severian));
        assert(sanby - severian < band, `(b) Kusarikku: SAnby (${sanby.toFixed(1)}) must not lead Severian (${severian.toFixed(1)}) by a full band (${band.toFixed(1)})`);
    });

    // RB19: Phoenix without Velina is worse than Phoenix without Remielle (owner), unless the boss is weak
    // to ether or abloom, or favors Remielle. Her crit lands on vortexes, not on disorders. [COH-05]
    run('RB19: Phoenix/Velina/Yuzuha over Phoenix/Remielle/Vivian', () => {
        for (const bossId of ['truvia', 'pompey', 'bringer', 'girta']) {
            const boss = bosses.find(b => b.id === bossId);
            assert(boss, `${bossId} not found`);
            const m = scoreMapForBoss(scoreForTeamString('Phoenix/Velina/Yuzuha,Phoenix/Remielle/Vivian', allUnits), boss);
            const velina = m.get('Phoenix / Velina / Yuzuha');
            const vivian = m.get('Phoenix / Remielle / Vivian');
            assert(velina > vivian, `${boss.name}: Phoenix/Velina/Yuzuha (${velina}) must lead Phoenix/Remielle/Vivian (${vivian})`);
        }
    });
}
