// tests/rankings/test-carries.mjs (RC). On one boss, which carry is better?

import { getBossWeaknesses, getElement, hasSubDPSRole, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { rankBandEpsilon } from '../../app/public/lib/common/team-builder.js';
import { getStrengthRating } from '../../app/public/lib/common/strength-rating.js';
import { calibrate } from '../../lib/calibration.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, scoreMapForBoss, withBosses, releasedTeams } from '../../lib/scoring-test-utils.js';

export default function carries(context) {
    const { run, allUnits, bosses, allTeamEntries, calibration } = context;

    // RC01: Nangong/Alice/Yuzuha competitive with Miyabi/Vivian/Yuzuha on Fiend — Alice is T1
    // physical anomaly and Fiend is physical+ether weak, so NAY should beat or be close to MVY.
    run('RC01: Nangong/Alice/Yuzuha >= Miyabi/Vivian/Yuzuha on Fiend', () => {
        const b = withBosses(bosses, 'Fiend').find(Boolean);
        const t = 'Nangong/Alice/Yuzuha,Miyabi/Vivian/Yuzuha';
        const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        const nay = m.get('Nangong / Alice / Yuzuha');
        const mvy = m.get('Miyabi / Vivian / Yuzuha');
        assert(
            nay >= mvy - 15,
            `Fiend: NAY (${nay}) should be >= MVY (${mvy}) or within 15 points`
        );

        // (b) Alice is favored and on-element, Miyabi neither, so beside Nangong and Yuzuha Alice leads
        // and Miyabi's team is Great, not Excellent (owner). [SHILL-03]
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const rate = (...names) => {
            const { team } = allTeamEntries.find(({ team }) => names.every(n => team.some(u => u.name === n)));
            const trace = {};
            const cal = calibrate(scoreTeamForBoss(team, b, { trace }), trace.carryArchetype, calibration);
            return { cal, label: getStrengthRating(cal, team).label };
        };
        const alice = rate('Nangong', 'Alice', 'Yuzuha');
        const miyabi = rate('Nangong', 'Miyabi', 'Yuzuha');
        assert(alice.cal > miyabi.cal, `Fiend: Nangong/Alice/Yuzuha (${alice.cal.toFixed(1)}) must lead Nangong/Miyabi/Yuzuha (${miyabi.cal.toFixed(1)})`);
        assert(miyabi.label === 'Great', `Fiend: Nangong/Miyabi/Yuzuha (${miyabi.cal.toFixed(1)}) must rate Great, got ${miyabi.label}`);
    });

    // RC02: Vesper — Alice should not be overranking Aria teams
    run('RC02: Alice without Sunna should not do as well as Aria variants', () => {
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

    // RC03: Angels of Delusion sits between the anomaly generations (owner, 2026-11-18).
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
    run('RC03: Angels of Delusion — over Alice everywhere, level with Miyabi on equal footing, under Remielle on average', () => {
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

    // RC04: SCORE-146. Severian is a top attack carry whose kit wants nothing a teammate can
    // feed. Beside the same stunner and support he must beat Evelyn, who is a tier worse and
    // paid by her chain need. [COMP-01]
    run('RC04: Norma/Severian/Sunna beats Norma/Evelyn/Sunna on Butcher and Marionettes', () => {
        const bs = withBosses(bosses, 'Butcher,Marionettes');
        assert(bs.length >= 2, `expected Butcher and Marionettes, got ${bs.length}`);
        for (const b of bs) {
            const m = scoreMapForBoss(scoreForTeamString('Norma/Severian/Sunna,Norma/Evelyn/Sunna', allUnits, { preview: true }), b);
            const sev = m.get('Norma / Severian / Sunna'), eve = m.get('Norma / Evelyn / Sunna');
            assert(sev > 0 && eve > 0, `${b.name}: both teams must be viable (Severian ${sev}, Evelyn ${eve})`);
            assert(sev > eve, `${b.name}: Norma/Severian/Sunna (${sev.toFixed(1)}) must beat Norma/Evelyn/Sunna (${eve.toFixed(1)})`);
        }
    });

    // RC05: Hugo is a T2.5 totalize carry. Among ice DPS he beats Ellen and nobody else, on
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
    run('RC05: on every boss, every ice DPS but Ellen beats Hugo, and Hugo beats Ellen', () => {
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

    // RC06: the Thrall & Sobek carry ladder, best team per carry, calibrated (owner, 2026-11-16):
    //   Ye Shunguang     sheer power; tops Sigrid and Severian, by any margin: Cecilia is a major
    //                    upgrade for YSG teams, so the two need not share a band (owner, 2026-12-23)
    //   Severian, Sigrid effortless clears, within two rank bands (owner, 2026-11-19)
    //   Starlight Billy  a cakewalk, at Sigrid's level: may edge her by less than a rank band, as both
    //                    are near-400 here (owner, 2026-11-25); may pass Severian, his best matchup beside
    //                    Defiler, where seasonal buffs swing between rupture and attack (owner, 2026-11-22)
    //   Yidhari          an easy clear, below Billy
    //   Nekomata (P6)    at or under Yidhari
    // Ellen and Hugo rate at least OK and sit under the top five; Hugo is not ordered against Nekomata.
    run('RC06: Thrall carry ladder — YSG > Severian, YSG > Sigrid, Severian ≈ Sigrid ≈ Starlight Billy > Yidhari ≥ Nekomata', () => {
        const boss = bosses.find(b => b.name.includes('Thrall'));
        assert(boss, 'Thrall & Sobek not found');
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const best = {};
        for (const { label, team } of releasedTeams(allTeamEntries)) {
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
        want(s('Ye Shunguang') > s('Severian'), 'Ye Shunguang must top Severian');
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

    // RC07: Miasmic Fiend — Full AoD within one rank band of the best Yixuan team; AoD may lead
    // (owner, 2026-11-19, pinned 2026-11-22). Across archetypes, so calibrated.
    run('RC07: Fiend — Full AoD within one band of the best Yixuan team', () => {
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

    // RC08: fire-boss carry ladders, best team per carry, calibrated (owner, 2026-11-22). A rung in
    // brackets is unordered; each rung's weakest must beat the next rung's strongest. A carry the boss
    // disqualifies (Phoenix on anti-anomaly Kusarikku and Knot) is skipped. Wandering Hunter's
    // rupture-only ladder (Banyue > Komano) lives in RP38.
    run('RC08: fire-boss ladders — Pompey, Kusarikku, Knot, Blasphemer', () => {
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

    // RC09: on Typhon (weak to electric and wind, no shill), Seed + Cissia's best team rates at
    // least Great and beats the best teams of off-weakness Sigrid and YSG (owner, SCORE-178). Best
    // team per carry, calibrated. Seed's attacker need [SCAL-10] and Trigger's stand-ins [BUFF-19].
    run('RC09: Seed + Cissia Great on Typhon, over off-weakness Sigrid and YSG', () => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const boss = bosses.find(b => b.id === 'typhon');
        assert(boss, 'fixture: Typhon not found');
        const bestOf = (pred) => {
            let best = null;
            for (const { label, team } of releasedTeams(allTeamEntries)) {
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

    // RC10: Hugie ranks close to Yidhari on the bosses that favour her: Wandering Hunter, Butcher,
    // Marionettes, Thrall and Revenant (owner). Best team per carry, calibrated, within one rank band.
    run('RC10: Hugie within one rank band of Yidhari on Hunter, Butcher, Marionettes, Thrall, Revenant', () => {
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
}
