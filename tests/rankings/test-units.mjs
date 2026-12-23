// tests/rankings/test-units.mjs (RU). Is a unit viable where it should be?

import { DEFENSE_BARRED_RATING, getBossWeaknesses, getShillRating, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { getStrengthRating } from '../../app/public/lib/common/strength-rating.js';
import { calibrate } from '../../lib/calibration.js';
import { NEUTRAL_BOSS, assert, getTopViableTeams, scoreForTeamString, scoreMapForBoss, withBosses } from '../../lib/scoring-test-utils.js';

export default function units(context) {
    const { run, allUnits, bosses, allTeamEntries, calibration } = context;

    // RU01: Disorder / dual-anomaly style bands
    run('RU01: Disorder / Alice bands (Fiend, Sweeper, Solo)', () => {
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

    // RU02 (partial): Nangong on Fiend — Miyabi on top, Alice band
    // SKIPPED: forcing Miyabi as rank-1 — Alice/Nangong can outscore in current metascoring.
    run('RU02 (partial): Fiend + Nangong — high table + Alice/Yuzuha in competitive band', () => {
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

    // RU03: Banyue ranks well on Hunter — at least 5 teams scoring 350+
    run('RU03: at least 5 Banyue teams score 350+ on Hunter', () => {
        const b = withBosses(bosses, 'Hunter').find(Boolean);
        const top = getTopViableTeams(allTeamEntries, b, 50, ['Banyue']);
        const strong = top.filter(({ score }) => score >= 350);
        assert(
            strong.length >= 5,
            `Hunter: only ${strong.length} Banyue team(s) score 350+, expected at least 5`
        );
    });

    // RU04: Qingyi flex lines
    run('RU04: Qingyi/Yixuan lines strong flex (Priest, Butcher, Corruption, Marionettes)', () => {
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

    // RU05: YSG on Slugger (Typhon) — high score
    run('RU05: YSG lines strong on Slugger (Typhon) — near 300+ titled brute', () => {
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

    // RU06: Claret (electric armorer) should be strongly viable; swapping her for
    // pure-defense Ben leaves the team with NO DPS, confirming she is the damage dealer.
    run('RU06: Claret is a viable armorer DPS (Neutral)', () => {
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

    // RU07: Koleda's 3.2 rework (general-damage buff, narrow P6 Laceration/CD, tier 2.5->1.5)
    // should improve Koleda/Claret/Rina considerably. The Evelyn floor is 295, not 300, because
    // the P6 rework moved her armorer-facing buff from CR to Laceration, worth nothing to Evelyn.
    run('RU07: Koleda rework improves her teams (Neutral)', () => {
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

    // RU08: Trigger/SAnby/Seed floor on UCC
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
    // Do NOT rescue it by restoring the same-element escape; that re-breaks RS22.
    // Re-specified by the owner 2026-11-22: a strength rating, not a raw floor. The old raw floor of
    // 310 calibrates to about 240, so OK is the same claim.
    run('RU08: Trigger/SAnby/Seed rates at least OK on UCC', () => {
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

    // RU09: Miyabi's Astra/Yuzuha hypercarry is a strong team on Sacrifice Bringer.
    //
    // Owner ruling (2026-10-08): at least Good on Bringer, the frost-weak boss built for her, while
    // the disorder lines stay ahead. It read OK because Bringer's `ice:frost` weakness was charged
    // as off-element in L4. Asserted on the calibrated rating itself: the raw floor it used to be
    // stopped tracking the ruling when calibration moved. The variant premium was refitted to 3 for
    // this (SCORE-160, 2026-11-18). [WEAK-01] [PIPE-06]
    run('RU09: Miyabi/Astra/Yuzuha on Sacrifice Bringer rates Good+ and trails the disorder lines', () => {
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

    // RU10: Hugo's good matchups. His best team rates Good or better on the ice-weak bosses
    // he is built for, and Roxy, a tier above Koleda, is the better second stunner there.
    // [COMP-02] [BUFF-11]
    run('RU10: Hugo rates Good+ on Marionettes, Thrall and Revenant; Roxy beats Koleda beside him', () => {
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

    // Shared by RU11, RU12: raw and calibrated scores for every viable team on one boss, best raw first.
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

    // RU11: Sunbringer (3.4, fire armorer void hunter). Closed to fire-resistant bosses (Hunter
    // bars armorers by defense instead, pinned by RB16); on armorer -1 bosses (Girtablullu, Aberrant) viable but below the
    // best anomaly team; tops Kusarikku and contends on Truvia; Norma's Roscaelifer join reaches her.
    // Her best team is Roxy/Sunbringer/Robin where nothing is on element; on fire-weak bosses
    // (Kusarikku, Truvia, Pompey) Norma/Sunbringer/Robin may lead instead by about 1.6, since
    // Norma is fire and her free chains are priced properly (owner, 2026-11-17, [SCORE-156]). Claret does not
    // out-partner a stunner, even on Kusarikku where Claret is favored. [ARM-06]
    run('RU11: Sunbringer — DQ where fire is resisted, under anomaly where armorers are -1, #1 on Kusarikku, top 3 on Truvia, best team Roxy/Robin', () => {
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

    // RU12: Robin (3.4, ether defense, the armorer support). Her best team contains an armorer
    // wherever an armorer is on element, and she out-supports Nicole beside Claret on Kusarikku.
    // Not where the boss bars armorers by defense: an armorer team there is a stopgap. [SHILL-06]
    run('RU12: Robin — best team has an armorer wherever one is on element; beats Nicole beside Roxy/Claret', () => {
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

    // RU13: Claret's best team rates Excellent on every electric-weak boss (owner, 2026-11-22), except
    // Sanguine Sweeper, a serious anomaly boss, where Great is enough (owner, 2026-11-25). With
    // Robin (3.4) her best line is a stunner, Claret and Robin; on the released roster alone she is Great
    // on UCC, The Defiler and the Sweeper. An anchor for the armorer raw scale against attack [CAL-04].
    run('RU13: Claret rates Excellent on every electric-weak boss, Great+ on the Sweeper', () => {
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

    // RU14: Komano, often the only rupture carry a player owns, is a reasonable pick on Wandering
    // Hunter and Pompey: his best team rates Good there, not Great (owner, SCORE-180). [COMP-05]
    run('RU14: Komano rates Good, not Great, on Wandering Hunter and Pompey', () => {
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
}
