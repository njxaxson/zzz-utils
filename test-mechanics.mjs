/**
 * test-mechanics.mjs
 *
 * Assertion-based regression tests for isolated team-scoring engine mechanics
 * (predicates, conditional resolution, boss-variation merging, disorder-supply curves, etc.)
 * — the mechanism-focused half of what used to be test-scoring.mjs. These tests use synthetic
 * clones or direct engine calls, not roster rankings, so a new unit or boss should not require
 * changes here. Ranking/ladder assertions against the live roster live in test-rankings.mjs.
 *
 * Run from the repository root:
 *   node test-mechanics.mjs            — run all tests
 *   node test-mechanics.mjs -17 -22    — run only tests 17 and 22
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
import { archetypeSpecMatches, parseArchetypeSpec, chargeableElementArms, getBasicDamage, getBasicDamageBaseline, getMaxBurstWeight, quickAssistCohesionWeight, scoreTeamForBoss, resolveBossVariation, getShillRating, getBossShillRatings, computeDefenseBypass, resolveConditionalValue, getEffectiveScaling, effectiveDisorderSupply, effectiveDisorderWeakSupply, getChainMagnitude, CHAIN_BUFF_CENTRALITY, ELEMENT_MATCH_RATE, VARIANT_WEAKNESS_PREMIUM, UnitContext, getTeammateBuffs, getSelfBuffSpecs, isDPS, isStun, isSupport, isOnField, getElement, getEffectiveRoles, hasSubDPSRole, hasCounterAssist, evaluatePredicate, isCodependent } from './app/public/lib/common/team-scorer.js';
import { isValidTeam, joinsOn } from './app/public/lib/common/team-builder.js';
import { filterBosses } from './lib/boss-filter.js';
import { getStrengthRating } from './app/public/lib/common/strength-rating.js';
import { buildRosterTeams, canFormTeam } from './app/public/lib/common/team-pool.js';
import { NEUTRAL_BOSS, assert, makeAllViableTeamEntries, filterIncludeOneOf, getTopViableTeams, scoreForTeamString, scoreMapForBoss, withBosses } from './lib/scoring-test-utils.js';

// Viability / disqualification: `matchups.js` only *lists* teams with score > 0. A score <= 0
// means the comp is not viable for that boss (disqualification, anti-synergy, etc.). Assertions
// use the raw `scoreTeamForBoss` return value unless noted.

// Tests that are red ON PURPOSE: some assertions here encode an ordering the owner believes
// correct but the engine does not yet produce, listed rather than deleted so the disagreement
// is not lost. See documentation/tooling/verification-loop.md#why-known_red-works-the-way-it-does
// for why the exit code depends on the failing set matching this EXACTLY. Every entry needs a
// reason and the phase expected to clear it. Do NOT add an entry to silence a regression.
const KNOWN_RED = new Map([
]);

async function main() {
    // Collect -N flags (e.g. -17 -22 -34) from argv.
    const onlyTests = new Set();
    for (const arg of process.argv.slice(2)) {
        const m = /^-(\d+)$/.exec(arg);
        if (m) onlyTests.add(Number(m[1]));
    }

    const { units: allUnits, bosses: bossesRaw, roster } = await loadAllData();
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

    console.log('--- Team scoring tests: mechanics (raw scoreTeamForBoss) ---\n');



    // TEST 1: resolveBossVariation — merge semantics
    run('TEST 1: resolveBossVariation — merge semantics', () => {
        const butcher = bosses.find(b => b.id === 'butcher');
        assert(butcher, 'Butcher must be found');
        assert(butcher.variations?.raging, 'Butcher must have a "raging" variation');

        // Default returns the base object unchanged
        const defaultBoss = resolveBossVariation(butcher, null);
        assert(defaultBoss === butcher, 'null variationId should return the base object itself');

        // Raging variation: its shill object replaces the base one whole, debuffs are erased
        const ragingBoss = resolveBossVariation(butcher, 'raging');
        assert(ragingBoss !== butcher, 'resolved variation must be a new object');
        assert(getShillRating(ragingBoss, 'stun') === 2,
            `Raging Butcher should rate stun +2, got ${getShillRating(ragingBoss, 'stun')}`);
        assert(getShillRating(ragingBoss, 'anomaly') === 0,
            `Raging Butcher replaces the shill object, so anomaly falls back to 0, got ${getShillRating(ragingBoss, 'anomaly')}`);
        assert(!('debuffs' in ragingBoss.mechanics),
            'Raging Butcher should have no debuffs key (erased by null override)');
        assert(ragingBoss._variationId === 'raging', '_variationId should be set');

        // Base object is not mutated
        assert(getShillRating(butcher, 'anomaly') === 2 && getShillRating(butcher, 'stun') === 0, 'Base Butcher must still rate anomaly +2 and stun 0');
        assert('debuffs' in butcher.mechanics, 'Base Butcher debuffs must still exist');
    });

    // TEST 2: UCC rates anomaly; the og variation clears it; legacy shapes are rejected. [SHILL-01]
    run('TEST 2: UCC default rates anomaly; og variation clears it; legacy shill/anti rejected', () => {
        const ucc = bosses.find(b => b.id === 'ucc');
        assert(ucc, 'UCC must be found');
        assert(getShillRating(ucc, 'anomaly') < 0, `Default UCC must rate anomaly below 0, got ${getShillRating(ucc, 'anomaly')}`);

        const openUcc = resolveBossVariation(ucc, 'og');
        assert(getShillRating(openUcc, 'anomaly') === 0,
            `UCC og variation must clear the anomaly rating, got ${getShillRating(openUcc, 'anomaly')}`);

        // Legacy shapes and bad values throw, naming the boss.
        const throws = mechanics => { try { getBossShillRatings({ name: 'Probe', mechanics }); return false; } catch { return true; } };
        assert(throws({ shill: 'anomaly' }), 'a string shill must be rejected');
        assert(throws({ shill: {}, anti: ['anomaly'] }), 'a present anti must be rejected');
        assert(throws({ shill: { anomaly: 3 } }), 'a rating above 2 must be rejected');
        assert(throws({ shill: { anomlay: 1 } }), 'an unknown key must be rejected');
        assert(!throws({ shill: { stun: -1, support: 1 } }), 'role keys take the full range');
    });

    // TEST 3: filterBosses supports boss:variation syntax
    run('TEST 3: filterBosses boss:variation syntax resolves correctly', () => {
        const ragingBosses = filterBosses(bosses, 'butcher:raging');
        assert(ragingBosses.length === 1, `Expected 1 result for "butcher:raging", got ${ragingBosses.length}`);
        const rb = ragingBosses[0];
        assert(getShillRating(rb, 'stun') === 2,
            `Raging Butcher from filterBosses should rate stun +2, got ${getShillRating(rb, 'stun')}`);

        // Plain filter still returns default
        const defaultBosses = filterBosses(bosses, 'butcher');
        assert(defaultBosses.length === 1, 'Plain butcher filter should return 1');
        assert(getShillRating(defaultBosses[0], 'anomaly') === 2,
            'Default Butcher should still rate anomaly +2');
    });

    // TEST 4: Unified conditional framework — recipient-scoped + team-scoped
    // Koleda's P6 narrow buff: armorers receive Laceration, everyone else CD (recipient-scoped
    // `role` predicate). Remielle's ATK curve scales with anomaly count (team-scoped).
    run('TEST 4: conditional framework resolves per-recipient and per-team', () => {
        const koleda = allUnits.find(u => u.id === 'koleda');
        const rem = allUnits.find(u => u.id === 'ramiel');
        const armorer = { tags: ['armorer'] };
        const attacker = { tags: ['attack'] };
        const kLac = koleda.mechanics.buffs.laceration, kCd = koleda.mechanics.buffs.cd;
        // Recipient-scoped: armorer → Laceration:1/CD:0; non-armorer → Laceration:0/CD:3
        assert(resolveConditionalValue(kLac, { team: [], self: koleda, consumer: armorer }) === 1,
            'Koleda Laceration should be 1 for an armorer recipient');
        assert(resolveConditionalValue(kCd, { team: [], self: koleda, consumer: armorer }) === 0,
            'Koleda CD should be 0 for an armorer recipient');
        assert(resolveConditionalValue(kLac, { team: [], self: koleda, consumer: attacker }) === 0,
            'Koleda Laceration should be 0 for a non-armorer recipient');
        assert(resolveConditionalValue(kCd, { team: [], self: koleda, consumer: attacker }) === 3,
            'Koleda CD should be 3 for a non-armorer recipient');
        // Team-scoped: Remielle ATK by anomaly count (incl. self): 3+→4, 2→2, else 0
        const ano = n => Array.from({ length: n }, () => ({ tags: ['anomaly'] }));
        const rAtk = rem.mechanics.buffs.atk;
        assert(resolveConditionalValue(rAtk, { team: ano(3), self: rem, consumer: null }) === 4,
            'Remielle ATK should be 4 on a triple-anomaly team');
        assert(resolveConditionalValue(rAtk, { team: ano(2), self: rem, consumer: null }) === 2,
            'Remielle ATK should be 2 on a duo-anomaly team');
        assert(resolveConditionalValue(rAtk, { team: ano(1), self: rem, consumer: null }) === 0,
            'Remielle ATK should be 0 with a lone anomaly');
    });

    // TEST 5: Pyrois's ultimate:strong is conditioned on provisions:"anomaly:wind", which Roxy
    // meets via her utility["anomaly:wind"] surplus. Compared against a CLONE of Roxy with that
    // entry stripped, not a real stunner (e.g. Koleda) — see the TEST 11 lesson for why.
    run('TEST 5: Roxy enables Pyrois over a clone without wind-anomaly provision (Neutral)', () => {
        const roxy = allUnits.find(u => u.id === 'roxy');
        if (!roxy) return;
        assert(roxy.mechanics.utility?.['anomaly:wind'] > 0,
            'fixture assumption broken: Roxy should provision utility["anomaly:wind"]');
        const noWind = JSON.parse(JSON.stringify(roxy));
        noWind.id = 'roxy-nowind';
        noWind.name = 'Roxy Nowind';
        delete noWind.mechanics.utility['anomaly:wind'];
        const roster = [...allUnits, noWind];
        for (const b of withBosses(bosses, 'Neutral')) {
            const real = scoreForTeamString('Roxy/Pyrois/Astra', roster, { preview: true })[0];
            const clone = scoreForTeamString('Roxy Nowind/Pyrois/Astra', roster, { preview: true })[0];
            const rs = scoreTeamForBoss(real.team, b, {});
            const cs = scoreTeamForBoss(clone.team, b, {});
            assert(rs > 0 && cs > 0, `both fixtures must be legal teams, got ${rs} / ${cs}`);
            assert(rs > cs,
                `${b.name}: Roxy (${rs.toFixed(1)}, provisions anomaly:wind) must earn more from Pyrois than the same unit without that provision (${cs.toFixed(1)})`);
        }
    });

    // TEST 6: Pyrois's damage["ultimate:strong"] activates only with a wind-anomaly teammate,
    // `{ when: { hasUnit: "anomaly:wind" } }` — a colon-qualified hasUnit matches by effective
    // role + element, so Roxy (wind pseudo-anomaly) triggers it but ether-anomaly Vivian does not.
    run('TEST 6: hasUnit "anomaly:wind" predicate (Pyrois ultimate)', () => {
        if (!allUnits.find(u => u.id === 'roxy')) return;
        const pyrois = allUnits.find(u => u.id === 'pyrois');
        const roxy = allUnits.find(u => u.id === 'roxy');
        const vivian = allUnits.find(u => u.id === 'vivian');
        const spec = pyrois.mechanics.damage['ultimate:strong'];
        assert(resolveConditionalValue(spec, { team: [pyrois, roxy], self: pyrois, consumer: null }) === 1,
            'Pyrois ultimate:strong should be 1 with a wind-anomaly unit (Roxy) present');
        assert(resolveConditionalValue(spec, { team: [pyrois, vivian], self: pyrois, consumer: null }) === 0,
            'Pyrois ultimate:strong should be 0 with only ether anomaly (Vivian) present');
        assert(resolveConditionalValue(spec, { team: [pyrois], self: pyrois, consumer: null }) === 0,
            'Pyrois ultimate:strong should be 0 with no wind anomaly on the team');
    });


    // TEST 7: Laceration (the armorer's damage type, class analogue of rupture's Sheer) reaches
    // an armorer down two independent paths — baseline affinity (MULT.LACERATION_BUFF) and the
    // damage-lever dependency (getArmorerLeverSupply) — so each is pinned separately below; a
    // test that only checks "score went down" would pass even with MULT.LACERATION_BUFF zeroed.
    // Isolated by A/B-ing the SAME team with the buff stripped, so only the buff differs.
    run('TEST 7: laceration buffs are armorer-only', () => {
        const roxy = allUnits.find(u => u.id === 'roxy');
        if (!roxy || !allUnits.find(u => u.id === 'claret')) return;

        const rLac = roxy.mechanics.buffs.laceration;
        assert(resolveConditionalValue(rLac, { team: [], self: roxy, consumer: { tags: ['armorer'] } }) > 0,
            'Roxy laceration should not be 0 for an armorer recipient');
        assert(resolveConditionalValue(rLac, { team: [], self: roxy, consumer: { tags: ['attack'] } }) === 0,
            'Roxy laceration should be 0 for a non-armorer recipient');

        // Same units with the laceration buff neutralised to 0 (optionally on one named unit).
        // Zeroed rather than deleted on purpose: deleting Claret's only buff would empty her
        // `buffs` map and flip her into a different cohesion branch, which would show up as a
        // score change that has nothing to do with laceration.
        const stripLaceration = (team, onlyId = null) => team.map(u => {
            if (!u.mechanics?.buffs?.laceration) return u;
            if (onlyId && u.id !== onlyId) return u;
            return { ...u, mechanics: { ...u.mechanics, buffs: { ...u.mechanics.buffs, laceration: 0 } } };
        });
        const abTest = (teamString, b, onlyId = null) => {
            const team = scoreForTeamString(teamString, allUnits, { preview: true })[0].team;
            return [scoreTeamForBoss(team, b, {}), scoreTeamForBoss(stripLaceration(team, onlyId), b, {})];
        };

        for (const b of withBosses(bosses, 'Neutral')) {
            // (a) Combined effect: laceration is worth real points to an armorer team.
            const [withLac, withoutLac] = abTest('Roxy/Claret/Rina', b);
            assert(withLac > withoutLac,
                `${b.name}: stripping Roxy's laceration must cost Claret real points (${withLac?.toFixed(1)} → ${withoutLac?.toFixed(1)})`);

            // (b) Baseline-affinity path in isolation. Nicole's cr:1 + defense:3 already
            // saturate Claret's lever dependency (3.25 >= ARMORER_LEVER_FULL) with Roxy's
            // laceration removed, so lever utility is pinned at 1.0 on BOTH sides and the
            // entire remaining delta is the affinity term. This is the assertion that fails
            // if MULT.LACERATION_BUFF is zeroed.
            const [satWith, satWithout] = abTest('Roxy/Claret/Nicole', b);
            assert(satWith > satWithout + 20,
                `${b.name}: on a lever-saturated team the laceration affinity term must still land (${satWith?.toFixed(1)} → ${satWithout?.toFixed(1)})`);

            // (c) Recipient gate: Roxy's laceration is written as a `role: armorer` conditional,
            // so on a team with no armorer it resolves to 0 and the score must not move at all.
            const [attackWith, attackWithout] = abTest('Roxy/Harumasa/Rina', b);
            assert(attackWith === attackWithout,
                `${b.name}: a conditional laceration buff must be worth exactly nothing without an armorer (${attackWith?.toFixed(1)} vs ${attackWithout?.toFixed(1)})`);

            // (d) Consumer gate: Claret's OWN laceration:3 is unconditional, so nothing stops it
            // reaching Roxy and Rina except resolveBaselineWeight('laceration') returning 0 for
            // non-armorers. With no second armorer on the team it must land on nobody — stripping
            // it changes nothing. This is the assertion that fails if that gate is removed, and
            // (c) cannot cover it: Roxy's buff is already zeroed by its own conditional.
            const [claretWith, claretWithout] = abTest('Roxy/Claret/Rina', b, 'claret');
            assert(claretWith === claretWithout,
                `${b.name}: Claret's unconditional laceration must reach no non-armorer teammate (${claretWith?.toFixed(1)} vs ${claretWithout?.toFixed(1)})`);
        }
    });

    // TEST 8: Boss control skills — armorer quicktime intercept (synthetic)
    // A control skill locks the player out of everything but dodge/parry/assist. Armorers
    // intercept it and reduce it to a quicktime event, so their value rises with the count.
    // Teams without an armorer must be completely unaffected.
    run('TEST 8: control skills reward armorers only', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        const base = withBosses(bosses, 'Neutral')[0];
        const withControl = (n) => ({ ...base, mechanics: { ...base.mechanics, control: n } });
        const armorer = scoreForTeamString('Koleda/Claret/Rina', allUnits, { preview: true })[0].team;
        const noArmorer = scoreForTeamString('Koleda/Evelyn/Astra', allUnits)[0].team;

        const a0 = scoreTeamForBoss(armorer, withControl(0), {});
        const a3 = scoreTeamForBoss(armorer, withControl(3), {});
        assert(a3 > a0, `control:3 should lift the armorer team (${a0?.toFixed(1)} → ${a3?.toFixed(1)})`);

        const n0 = scoreTeamForBoss(noArmorer, withControl(0), {});
        const n3 = scoreTeamForBoss(noArmorer, withControl(3), {});
        assert(n0 === n3,
            `control skills must not move a team with no armorer (${n0?.toFixed(1)} vs ${n3?.toFixed(1)})`);
    });

    // TEST 9: no unit gets an ultimate need it did not declare
    // Pins that ultimate value flows through exactly two places — magnitude -> provision, and
    // `scaling.ultimates` -> need — with no manufactured floor bleeding into the second. Full
    // defect history: ../engine/ultimates-two-channel.md#never-fabricate-a-need.
    run('TEST 9: no unit has an ultimates need it did not declare', () => {
        const offenders = [];
        for (const u of allUnits) {
            const declared = u.mechanics?.scaling?.ultimates;
            const effective = getEffectiveScaling(u).ultimates;
            if (effective === undefined && declared === undefined) continue;
            if (effective !== declared) offenders.push(`${u.id} declares ${declared} but reports ${effective}`);
        }
        assert(offenders.length === 0,
            `effective ultimate need must equal the annotated value exactly: ${offenders.join('; ')}`);
        // And the population is small on purpose — only units that genuinely do something
        // extra with an ultimate belong here.
        const withNeed = allUnits.filter(u => getEffectiveScaling(u).ultimates !== undefined).map(u => u.id).sort();
        assert(withNeed.every(id => allUnits.find(u => u.id === id).mechanics.scaling.ultimates > 0),
            `every unit in the need channel must annotate a positive value, got ${withNeed.join(',')}`);
    });

    // TEST 10: scaling and magnitude are independent and both count
    // Pins that provision (magnitude) and need (declared scaling.ultimates) ADD, rather than the
    // old override semantics where the annotated value replaced the magnitude-derived one. See
    // ../engine/ultimates-two-channel.md#the-channels-do-not-overlap-and-that-is-the-whole-point.
    // Synthesised: no shipped unit currently pairs ultimate:strong 4 with a scaling annotation.
    run('TEST 10: a same-magnitude carry that also scales on ultimates is worth more to Dialyn', () => {
        const seed = allUnits.find(u => u.id === 'seed');
        assert(seed && seed.mechanics.damage['ultimate:strong'] === 4 && seed.mechanics.scaling?.ultimates === undefined,
            'fixture assumption broken: Seed should be ultimate:strong 4 with no scaling.ultimates');
        const terrence = JSON.parse(JSON.stringify(seed));
        terrence.id = 'terrence';
        terrence.name = 'Terrence';
        terrence.mechanics.scaling = { ...(terrence.mechanics.scaling || {}), ultimates: 1 };
        const roster = [...allUnits, terrence];
        for (const b of withBosses(bosses, 'Neutral')) {
            const withSeed = scoreForTeamString('Dialyn/Seed/Orphie', roster)[0];
            const withTerrence = scoreForTeamString('Dialyn/Terrence/Orphie', roster)[0];
            const ss = scoreTeamForBoss(withSeed.team, b, {});
            const ts = scoreTeamForBoss(withTerrence.team, b, {});
            assert(ss > 0 && ts > 0, `both fixtures must be legal teams, got Seed ${ss} / Terrence ${ts}`);
            assert(ts > ss,
                `${b.name}: Terrence (${ts.toFixed(1)}) has Seed's ultimate PLUS a declared benefit, so Dialyn must be worth more to him than to Seed (${ss.toFixed(1)})`);
        }
    });

    // TEST 11: ultimate magnitude is graded, not binary
    // Evelyn's ultimate:strong 1 (~4200%) must score above an unannotated ultimate (~3000-3600%)
    // through the provision channel alone, guarding the 1.0 -> 1.1 rung of ULTIMATE_MAGNITUDE.
    //
    // Compared against a CLONE of Evelyn with the annotation stripped, not a real unit — Evelyn
    // vs Ellen differ by ~90 points for unrelated reasons and would pass regardless (the "TEST 11
    // lesson", reused by several tests below). See
    // ../notes/known-pitfalls.md#a-test-that-cannot-fail-proves-nothing.
    run('TEST 11: ultimate magnitude is graded — annotating ultimate:strong 1 beats not annotating', () => {
        const evelyn = allUnits.find(u => u.id === 'evelyn');
        assert(evelyn && evelyn.mechanics.damage['ultimate:strong'] === 1,
            'fixture assumption broken: Evelyn should carry ultimate:strong 1');
        const plain = JSON.parse(JSON.stringify(evelyn));
        plain.id = 'evelyn-unannotated';
        plain.name = 'Evelyn Unannotated';
        delete plain.mechanics.damage['ultimate:strong'];
        const roster = [...allUnits, plain];
        for (const b of withBosses(bosses, 'Neutral')) {
            const real = scoreForTeamString('Dialyn/Evelyn/Astra', roster)[0];
            const clone = scoreForTeamString('Dialyn/Evelyn Unannotated/Astra', roster)[0];
            const rs = scoreTeamForBoss(real.team, b, {});
            const cs = scoreTeamForBoss(clone.team, b, {});
            assert(rs > 0 && cs > 0, `both fixtures must be legal teams, got ${rs} / ${cs}`);
            assert(rs > cs,
                `${b.name}: Evelyn (${rs.toFixed(1)}, ultimate:strong 1) must earn more from Dialyn than the same unit unannotated (${cs.toFixed(1)})`);
        }
    });

    // TEST 12: a weak ultimate earns a FRACTION of a free ultimate, and a conditional strong lifts it
    // A weak ultimate (`ultimate:weak`, no `ultimate:strong`) is still a real hit, about half a
    // normal one, so a free ultimate is worth part, not nothing and not a penalty (owner,
    // 2026-11-17). [ULT-02] Synthetic clones differing in one field, per the TEST 11 lesson: the
    // gain from Dialyn's free ultimates is measured against a Dialyn copy without them.
    run('TEST 12: weak ultimates earn part of a free ultimate, and a conditional strong ultimate lifts it', () => {
        const sigrid = allUnits.find(u => u.id === 'sigrid');
        const dialyn = allUnits.find(u => u.id === 'dialyn');
        const pyrois = allUnits.find(u => u.id === 'pyrois');
        if (!sigrid || !dialyn || !pyrois) return;
        const clone = (u, id, name, edit) => { const c = JSON.parse(JSON.stringify(u)); c.id = id; c.name = name; edit(c); return c; };
        const weak = clone(sigrid, 'weak-carry', 'Weak Carry', c => { delete c.mechanics.damage['ultimate:strong']; c.mechanics.damage['ultimate:weak'] = 1; });
        const plain = clone(sigrid, 'plain-carry', 'Plain Carry', c => { delete c.mechanics.damage['ultimate:strong']; delete c.mechanics.damage['ultimate:weak']; });
        const noUlt = clone(dialyn, 'dialyn-no-ult', 'Dialyn No Ult', c => { delete c.mechanics.utility.ultimates; });
        const roster = [...allUnits, weak, plain, noUlt];
        for (const b of withBosses(bosses, 'Neutral')) {
            const sc = spec => scoreTeamForBoss(scoreForTeamString(spec, roster)[0].team, b, {});
            const gainWeak = sc('Dialyn/Weak Carry/Sunna') - sc('Dialyn No Ult/Weak Carry/Sunna');
            const gainPlain = sc('Dialyn/Plain Carry/Sunna') - sc('Dialyn No Ult/Plain Carry/Sunna');
            assert(gainWeak > 0, `${b.name}: a weak ultimate must gain from Dialyn's free ultimates, got ${gainWeak.toFixed(1)}`);
            assert(gainWeak < gainPlain,
                `${b.name}: a weak ultimate (${gainWeak.toFixed(1)}) must gain less than an unannotated one (${gainPlain.toFixed(1)})`);
        }
        // Pyrois: the wind-anomaly conditional must still open the provision channel.
        if (allUnits.find(u => u.id === 'roxy')) {
            for (const b of withBosses(bosses, 'Neutral')) {
                const wind = scoreForTeamString('Dialyn/Pyrois/Roxy', allUnits, { preview: true })[0];
                const noWind = scoreForTeamString('Dialyn/Pyrois/Trigger', allUnits)[0];
                const ws = scoreTeamForBoss(wind.team, b, {});
                const ns = scoreTeamForBoss(noWind.team, b, {});
                assert(ws > ns,
                    `${b.name}: wind must unlock Pyrois's ultimate provision — Roxy ${ws.toFixed(1)} vs Trigger ${ns.toFixed(1)}`);
            }
        }
    });

    // TEST 13: partial ultimate coverage is priced by the FRACTION of the need met
    // Ju Fufu's `utility.ultimates: 1` must earn strictly less covering a scaling.ultimates 3
    // need than a 2 need — the "least hungry pays the most" ruling and the squared-ratio fix
    // (FRACTIONAL_COVERAGE_KEYS):
    // ../notes/adjudications.md#least-hungry-pays-the-most-is-correct-for-ultimates.
    //
    // Two clones of ONE unit differing in exactly that field, per the TEST 11 lesson.
    run('TEST 13: partial ultimate coverage is priced by fraction of need met', () => {
        const yixuan = allUnits.find(u => u.id === 'yixuan');
        const juFufu = allUnits.find(u => u.id === 'ju-fufu');
        assert(yixuan && yixuan.mechanics.scaling?.ultimates === 2,
            'fixture assumption broken: Yixuan should annotate scaling.ultimates 2');
        assert(juFufu && juFufu.mechanics.utility?.ultimates === 1,
            'fixture assumption broken: Ju Fufu should supply utility.ultimates 1');
        const clone = (k, id, name) => {
            const c = JSON.parse(JSON.stringify(yixuan));
            c.id = id;
            c.name = name;
            c.mechanics.scaling.ultimates = k;
            return c;
        };
        const half = clone(2, 'yixuan-half', 'Yixuan Halfcovered');
        const third = clone(3, 'yixuan-third', 'Yixuan Thirdcovered');
        const roster = [...allUnits, half, third];
        for (const b of withBosses(bosses, 'Neutral')) {
            const hs = scoreTeamForBoss(scoreForTeamString('Ju Fufu/Yixuan Halfcovered/Lucia', roster)[0].team, b, {});
            const ts = scoreTeamForBoss(scoreForTeamString('Ju Fufu/Yixuan Thirdcovered/Lucia', roster)[0].team, b, {});
            assert(hs > 0 && ts > 0, `both fixtures must be legal teams, got ${hs} / ${ts}`);
            assert(hs > ts,
                `${b.name}: Ju Fufu covers half of a scaling.ultimates 2 need (${hs.toFixed(1)}) and only a third of a 3 need (${ts.toFixed(1)}), so the first must score higher — equal scores mean the coverage ratio has stopped being priced`);
        }
    });

    // TEST 14: under-met ultimate scaling is a smaller bonus, never a penalty
    // Ultimates arrive naturally and only two units provision them, so wanting more than any
    // teammate supplies must never score worse than declaring no need at all — including a need
    // beyond what anyone in the roster covers. Full ruling:
    // ../notes/adjudications.md#annotating-an-ultimate-need-above-the-maximum-provision-is-intended.
    run('TEST 14: under-met ultimate scaling is a smaller bonus, never a penalty', () => {
        const yixuan = allUnits.find(u => u.id === 'yixuan');
        assert(yixuan && yixuan.mechanics.scaling?.ultimates === 2,
            'fixture assumption broken: Yixuan should annotate scaling.ultimates 2');
        const clone = (k, id, name) => {
            const c = JSON.parse(JSON.stringify(yixuan));
            c.id = id;
            c.name = name;
            if (k === null) delete c.mechanics.scaling.ultimates;
            else c.mechanics.scaling.ultimates = k;
            return c;
        };
        const none = clone(null, 'yixuan-noneed', 'Yixuan Noneed');
        const k3 = clone(3, 'yixuan-k3', 'Yixuan Wants Three');
        const k4 = clone(4, 'yixuan-k4', 'Yixuan Wants Four');
        const roster = [...allUnits, none, k3, k4];
        assert(getEffectiveScaling(none).ultimates === undefined,
            'the no-annotation clone must acquire no ultimates need (see TEST 9)');
        for (const b of withBosses(bosses, 'Neutral')) {
            const sc = name => scoreTeamForBoss(scoreForTeamString(`Ju Fufu/${name}/Lucia`, roster)[0].team, b, {});
            const ns = sc('Yixuan Noneed'), s3 = sc('Yixuan Wants Three'), s4 = sc('Yixuan Wants Four');
            assert(ns > 0 && s3 > 0 && s4 > 0, `all fixtures must be legal teams, got ${ns} / ${s3} / ${s4}`);
            assert(s3 > ns,
                `${b.name}: a need Ju Fufu covers a third of (${s3.toFixed(1)}) must still beat declaring no need at all (${ns.toFixed(1)})`);
            assert(s4 > ns,
                `${b.name}: a need beyond what any unit in the roster supplies (${s4.toFixed(1)}) must still be a bonus over no need (${ns.toFixed(1)}) — unmet ultimate scaling is never charged`);
            assert(s3 > s4,
                `${b.name}: coverage falls as the need grows, so a 3 need (${s3.toFixed(1)}) must earn Ju Fufu more than a 4 need (${s4.toFixed(1)})`);
        }
    });

    // TEST 15: disorder supply is MEASURED, not a constant
    // `scaling.disorders` declares a NEED, so Miyabi's score must track how much disorder the
    // team actually generates — it used to be a hardcoded supply of 2 behind a boolean, so every
    // disorder-generating team paid her exactly 28.0. Full defect:
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured.
    //
    // The load-bearing SECOND block clones Vivian onto fire (off Nangong's ether) so Miyabi gets
    // a second distinct cycling element with nothing else changed — the gradient alone passes
    // against the old flat model too (see
    // ../notes/known-pitfalls.md#a-test-that-cannot-fail-proves-nothing), since the old model's
    // boolean can't tell ONE cycling element from TWO.
    run('TEST 15: Miyabi rises with the team disorder supply', () => {
        for (const b of withBosses(bosses, 'Fiend')) {
            const t = 'Miyabi/Astra/Yuzuha,Miyabi/Vivian/Yuzuha,Nangong/Miyabi/Yuzuha';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
            const none = m.get('Miyabi / Astra / Yuzuha');
            const cycling = m.get('Miyabi / Vivian / Yuzuha');
            const both = m.get('Nangong / Miyabi / Yuzuha');
            assert(none > 0 && cycling > 0 && both > 0,
                `all three fixtures must be legal teams, got ${none} / ${cycling} / ${both}`);
            assert(cycling > none,
                `${b.name}: a cycling partner (${cycling.toFixed(1)}) must beat no disorder source at all (${none.toFixed(1)})`);
            assert(both > cycling,
                `${b.name}: cycling PLUS a polarity generator (${both.toFixed(1)}) must beat cycling alone (${cycling.toFixed(1)})`);
        }

        const vivian = allUnits.find(u => u.id === 'vivian');
        assert(vivian && vivian.tags.includes('ether'),
            'fixture assumption broken: Vivian should be an ether unit');
        const twin = JSON.parse(JSON.stringify(vivian));
        twin.id = 'vivian-fire'; twin.name = 'Vivian Fire';
        twin.tags = vivian.tags.map(t => (t === 'ether' ? 'fire' : t));
        const roster = [...allUnits, twin];
        for (const b of withBosses(bosses, 'Neutral')) {
            const sc = name => scoreTeamForBoss(
                scoreForTeamString(`Nangong/Miyabi/${name}`, roster)[0].team, b, {});
            const oneElement = sc('Vivian'), twoElements = sc('Vivian Fire');
            assert(oneElement > 0 && twoElements > 0,
                `both fixtures must be legal teams, got ${oneElement} / ${twoElements}`);
            assert(twoElements > oneElement,
                `${b.name}: Miyabi cycling with TWO distinct elements (${twoElements.toFixed(1)}) must out-supply cycling with one (${oneElement.toFixed(1)}) — equal scores mean disorder supply is a boolean again`);
        }
    });

    // TEST 16: cycling and polarity supply AGGREGATE against one need
    // The two disorder sources are independent and both real, so they must add. Pinned directly
    // via a polarity provider sharing Miyabi's exact elemental variant, so element cycling is
    // impossible (same variant -> no reaction) and forced polarity is the ONLY possible source —
    // if it did not enter the aggregate this team would have no disorder supply at all. See
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured for why a coverage-step
    // formulation cannot express this (it requires supply^2, deleting the appetite term).
    //
    // Two clones differing in exactly one field, per the TEST 11 lesson.
    run('TEST 16: forced polarity feeds the disorder need with no element cycling at all', () => {
        const nangong = allUnits.find(u => u.id === 'nangong');
        const miyabi = allUnits.find(u => u.id === 'miyabi');
        assert(nangong && nangong.mechanics.utility?.disorders === 2,
            'fixture assumption broken: Nangong should supply utility.disorders 2');
        assert(miyabi?.mechanics?.elementalVariant === 'frost',
            'fixture assumption broken: Miyabi should carry elementalVariant frost');
        // Re-elemented onto Miyabi's exact ice/frost gauge, so the pair cannot cycle.
        const mk = (id, name, withPolarity) => {
            const c = JSON.parse(JSON.stringify(nangong));
            c.id = id; c.name = name;
            c.tags = nangong.tags.map(t => (t === 'ether' ? 'ice' : t));
            c.mechanics.elementalVariant = 'frost';
            if (!withPolarity) delete c.mechanics.utility.disorders;
            return c;
        };
        const withPol = mk('nangong-frost', 'Nangong Frost', true);
        const noPol = mk('nangong-frost-nopol', 'Nangong Frost Nopol', false);
        const roster = [...allUnits, withPol, noPol];
        // Astra as the third slot, NOT Yuzuha: `utility.disorders` also gates the
        // `buffs.disorders` affinity channel via `teamHasPolarity`, so a teammate who buffs
        // disorders would make this pass through a completely different mechanism. Astra buffs
        // no disorders, which leaves the aggregate-supply channel as the only difference.
        for (const b of withBosses(bosses, 'Neutral')) {
            const sc = name => scoreTeamForBoss(
                scoreForTeamString(`${name}/Miyabi/Astra`, roster)[0].team, b, {});
            const polarity = sc('Nangong Frost'), none = sc('Nangong Frost Nopol');
            assert(polarity > 0 && none > 0,
                `both fixtures must be legal teams, got ${polarity} / ${none}`);
            assert(polarity > none,
                `${b.name}: forced polarity is Miyabi's only possible disorder source here (${polarity.toFixed(1)}) and must beat having none at all (${none.toFixed(1)}) — equal scores mean polarity has stopped feeding the aggregate supply`);
        }
    });

    // TEST 17: a disorder is a TEAM event — any source satisfies any consumer
    // The needs side used to satisfy a `disorders` need only from the consumer's own reaction or
    // a teammate's `utility.disorders`, so a consumer that was not itself half of the cycling
    // pair read as unmet on a team swimming in disorders. See
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured. Latent on the live roster
    // (both real `scaling.disorders` units are anomaly agents), hence the synthetic consumer.
    run('TEST 17: a non-anomaly disorder consumer is credited for teammates cycling without it', () => {
        const nicole = allUnits.find(u => u.id === 'nicole');
        assert(nicole && !nicole.tags.includes('anomaly') && !nicole.mechanics?.pseudoRole,
            'fixture assumption broken: Nicole should be a plain non-anomaly support');
        for (const id of ['miyabi', 'vivian']) {
            const u = allUnits.find(x => x.id === id);
            assert(!u.mechanics?.utility?.disorders,
                `fixture assumption broken: ${id} must not supply utility.disorders`);
        }
        const mk = (id, name, withNeed) => {
            const c = JSON.parse(JSON.stringify(nicole));
            c.id = id; c.name = name;
            c.mechanics.scaling = c.mechanics.scaling || {};
            if (withNeed) c.mechanics.scaling.disorders = 2;
            return c;
        };
        const needy = mk('nicole-needy', 'Nicole Needy', true);
        const plain = mk('nicole-plain', 'Nicole Plain', false);
        const roster = [...allUnits, needy, plain];
        for (const b of withBosses(bosses, 'Fiend')) {
            const sc = name => scoreTeamForBoss(
                scoreForTeamString(`Miyabi/Vivian/${name}`, roster)[0].team, b, {});
            const needyScore = sc('Nicole Needy'), plainScore = sc('Nicole Plain');
            assert(needyScore > 0 && plainScore > 0,
                `both fixtures must be legal teams, got ${needyScore} / ${plainScore}`);
            // The need is plainly supplied here, so declaring it must be a bonus over
            // declaring nothing. Before the fix it was a cohesion PENALTY and this went red.
            assert(needyScore > plainScore,
                `${b.name}: a disorder need met by two cycling teammates (${needyScore.toFixed(1)}) must beat declaring no need at all (${plainScore.toFixed(1)}) — a lower score means the consumer is charged for a need the team fills`);
        }
    });

    // TEST 18: elemental variants disorder with their own base element
    // A variant tracks a SEPARATE anomaly gauge, so Miyabi's frost genuinely reacts with plain
    // ice (documented on Soukaku's own entry). Two detectors disagreed and the live one compared
    // BASE elements, reading frost and ice as identical and zeroing Miyabi/Soukaku and
    // Miyabi/Promeia disorders entirely — the largest single mover in
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured.
    //
    // Control differs in exactly one field: a Soukaku clone handed Miyabi's own frost variant,
    // which genuinely should NOT disorder with her.
    run('TEST 18: an elemental variant disorders with its base element (Miyabi/Soukaku)', () => {
        const miyabi = allUnits.find(u => u.id === 'miyabi');
        const soukaku = allUnits.find(u => u.id === 'soukaku');
        assert(miyabi?.mechanics?.elementalVariant === 'frost',
            'fixture assumption broken: Miyabi should carry elementalVariant frost');
        assert(soukaku && !soukaku.mechanics?.elementalVariant,
            'fixture assumption broken: Soukaku should carry no elementalVariant');
        const twin = JSON.parse(JSON.stringify(soukaku));
        twin.id = 'soukaku-frost'; twin.name = 'Soukaku Frost';
        twin.mechanics.elementalVariant = 'frost';
        const roster = [...allUnits, twin];
        for (const b of withBosses(bosses, 'Fiend')) {
            const sc = name => scoreTeamForBoss(
                scoreForTeamString(`Miyabi/${name}/Yuzuha`, roster)[0].team, b, {});
            const plainIce = sc('Soukaku'), sameVariant = sc('Soukaku Frost');
            assert(plainIce > 0 && sameVariant > 0,
                `both fixtures must be legal teams, got ${plainIce} / ${sameVariant}`);
            assert(plainIce > sameVariant,
                `${b.name}: plain-ice Soukaku disorders with frost Miyabi (${plainIce.toFixed(1)}) where a frost twin cannot (${sameVariant.toFixed(1)}) — equal scores mean variants are compared on base element again`);
        }
    });

    // TEST 19: an anomaly PROC source reacts even without an anomaly role
    // MUTATION TEST. Reaction partners used to be enumerated as anomaly-ROLE agents only, so a
    // `utility["anomaly:<element>"]` proc supplier without the role contributed nothing — see
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured. Latent today (Alice is the
    // only holder, and her own element already supplies as an agent), hence the synthetic
    // enabler.
    run('TEST 19: a non-anomaly unit with utility[anomaly:<el>] completes a reaction', () => {
        const nicole = allUnits.find(u => u.id === 'nicole');
        assert(nicole && !nicole.tags.includes('anomaly') && !nicole.mechanics?.pseudoRole,
            'fixture assumption broken: Nicole should be a plain non-anomaly support');
        const mk = (id, name, withProcs) => {
            const c = JSON.parse(JSON.stringify(nicole));
            c.id = id; c.name = name;
            c.mechanics.utility = c.mechanics.utility || {};
            // Fire: an element nobody else on the fixture team supplies, so this annotation is
            // the ONLY thing physical Alice could possibly react with.
            if (withProcs) c.mechanics.utility['anomaly:fire'] = 2;
            return c;
        };
        const enabler = mk('nicole-procs', 'Nicole Enabler', true);
        const inert = mk('nicole-inert', 'Nicole Inert', false);
        const roster = [...allUnits, enabler, inert];
        for (const b of withBosses(bosses, 'Neutral')) {
            const sc = name => scoreTeamForBoss(
                scoreForTeamString(`Alice/${name}/Astra`, roster)[0].team, b, {});
            const withProcs = sc('Nicole Enabler'), without = sc('Nicole Inert');
            assert(withProcs > 0 && without > 0,
                `both fixtures must be legal teams, got ${withProcs} / ${without}`);
            assert(withProcs > without,
                `${b.name}: physical Alice disorders with a teammate's fire procs (${withProcs.toFixed(1)}) and has nothing to react with otherwise (${without.toFixed(1)}) — equal scores mean proc sources are still gated on holding an anomaly role`);
        }
    });

    // TEST 20: the two disorder supply curves have the shapes they claim
    // Pure arithmetic, asserted directly rather than through scores — a score-level test cannot
    // reach a team supply of 7 to prove the hard cap, and these are the properties the whole
    // model rests on. The two curves are DELIBERATELY different shapes; a future reader tempted
    // to unify them should find this red.
    run('TEST 20: disorder supply curves — consumer diminishes forever, boss weakness hard-caps', () => {
        // --- consumer side: full credit to the need, then unbounded but strictly diminishing ---
        for (const need of [2, 3]) {
            assert(effectiveDisorderSupply(need, need) === need,
                `E_need must be identity at the need (need=${need})`);
            assert(effectiveDisorderSupply(need - 1, need) === need - 1,
                `E_need must be identity below the need (need=${need})`);
            let prev = effectiveDisorderSupply(need, need);
            let prevStep = Infinity;
            for (let s = need + 1; s <= need + 12; s++) {
                const cur = effectiveDisorderSupply(s, need);
                const step = cur - prev;
                assert(step > 0,
                    `need=${need}: surplus must always be worth something (supply ${s} earned no more than ${s - 1})`);
                assert(step < prevStep,
                    `need=${need}: each extra point of surplus must be worth strictly less than the last (supply ${s})`);
                prev = cur; prevStep = step;
            }
            // Smooth join: the derivative at the need is 1, so there is no cliff of the kind the
            // old flat UNDERSUPPLY_FACTOR step produced.
            const h = 1e-6;
            const slope = (effectiveDisorderSupply(need + h, need) - need) / h;
            assert(Math.abs(slope - 1) < 1e-3,
                `need=${need}: E_need must join the linear part smoothly, got slope ${slope.toFixed(4)}`);
            // Unbounded: a truly absurd supply still earns more, just barely.
            assert(effectiveDisorderSupply(1000, need) > effectiveDisorderSupply(100, need),
                `need=${need}: E_need must stay unbounded — extreme play is still worth something`);
        }

        // --- boss weakness: hard cap, sixth source earns nothing ---
        assert(effectiveDisorderWeakSupply(3) === 3, 'E_weak identity up to the reference weight');
        assert(effectiveDisorderWeakSupply(4) > effectiveDisorderWeakSupply(3),
            'E_weak must still reward the 4th source');
        assert(effectiveDisorderWeakSupply(5) > effectiveDisorderWeakSupply(4),
            'E_weak must still reward the 5th source');
        const cap = effectiveDisorderWeakSupply(5);
        for (const s of [6, 7, 9, 20]) {
            assert(effectiveDisorderWeakSupply(s) === cap,
                `E_weak must hard-cap at 5 sources: supply ${s} earned ${effectiveDisorderWeakSupply(s)}, expected ${cap}`);
        }
        // The two shapes must not be collapsed into one.
        assert(effectiveDisorderSupply(20, 3) > effectiveDisorderSupply(6, 3),
            'the consumer curve must NOT hard-cap the way the boss-weakness curve does');
    });

    // TEST 21: Lighter's two element buffs are a menu, not two separate offerings
    // Lighter buffs fire AND ice so one of them matches whatever the team runs — he is the only
    // unit with more than one element buff. See [COH-02] for the menu rule cohesion applies.
    // Layer 4 has its own version: no penalty for an arm with no target, full credit for every
    // arm that lands, one penalty only when NOTHING lands. "Two arms landing beats one" is paid
    // by L4 per landing pair, NOT by cohesion — cohesion reads 100% in both cases, since all
    // usable kit is being used. Both halves are asserted here since the final score alone can't
    // tell them apart.
    run('TEST 21: Lighter element buffs are a menu — dead arms are not charged, live arms are paid', () => {
        const boss = withBosses(bosses, 'Butcher')[0];
        const scoreOf = (spec, roster = allUnits) => {
            const parsed = scoreForTeamString(spec, roster);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to exactly one team`);
            return scoreTeamForBoss(parsed[0].team, boss, {});
        };
        const l4Element = (teamSpec) => {
            // Count what LAYER 4 pays Lighter for element buffs, by reading the debug trace.
            const lines = [];
            const parsed = scoreForTeamString(teamSpec, allUnits);
            assert(parsed.length === 1, `fixture ${teamSpec} did not resolve to exactly one team`);
            const realLog = console.log;
            console.log = (...a) => lines.push(a.join(' '));
            try { scoreTeamForBoss(parsed[0].team, boss, { debug: true }); }
            finally { console.log = realLog; }
            let total = 0;
            let inLighterPair = false;
            for (const line of lines) {
                const pair = /^\s{6}(\S[^→]*?) → /.exec(line);
                if (pair) inLighterPair = pair[1].trim() === 'Lighter';
                const m = /element-buff\((\w+)\):\s*([\d.]+)/.exec(line);
                if (m && inLighterPair) total += parseFloat(m[2]);
            }
            return total;
        };

        // Burnice is fire, Promeia is ice: BOTH arms land.
        const both = l4Element('Lighter/Burnice/Promeia');
        // Evelyn is fire, Astra is ether: only the fire arm lands.
        const one = l4Element('Lighter/Evelyn/Astra');
        // Harumasa is electric, Astra is ether: neither arm lands.
        const none = l4Element('Lighter/Harumasa/Astra');

        assert(both > one,
            `two landing element arms must pay more than one: both=${both}, one=${one}`);
        assert(one > none,
            `one landing element arm must pay more than none: one=${one}, none=${none}`);
        assert(none === 0,
            `an element menu that matches nobody must pay nothing, got ${none}`);

        // The cohesion side. Asserted directly against the rule rather than through a team's
        // score, because it CANNOT be observed through a score today: the absolute-supply
        // threshold in computeBuffUtilization pins Lighter's utilization at 100% whether his
        // dead arm is charged or not. A score-level assertion here passes with the mechanism
        // reverted, which is worse than no test at all — it was tried.
        const lighterMenu = [['fire', 2], ['ice', 2]];
        const unit = (name) => {
            const u = allUnits.find(x => x.name === name);
            assert(u, `fixture unit ${name} not found`);
            return u;
        };
        const charged = (...names) =>
            chargeableElementArms(lighterMenu, names.map(unit)).map(a => a.key).sort().join('+');

        // Burnice fire + Promeia ice: both arms have a target, both are charged and credited.
        assert(charged('Burnice', 'Promeia') === 'fire+ice',
            `both arms land, both must be charged — got ${charged('Burnice', 'Promeia')}`);
        // Evelyn fire + Astra ether: only fire lands. The ice arm must not be charged at all.
        assert(charged('Evelyn', 'Astra') === 'fire',
            `only the fire arm lands, so only fire may be charged — got ${charged('Evelyn', 'Astra')}`);
        // Miyabi ice + Piper physical: only ice lands.
        assert(charged('Miyabi', 'Piper') === 'ice',
            `only the ice arm lands, so only ice may be charged — got ${charged('Miyabi', 'Piper')}`);
        // Harumasa electric + Astra ether: nothing on the menu matches. That IS a mismatch and
        // is still charged — but ONCE, not once per arm.
        const dead = chargeableElementArms(lighterMenu, ['Harumasa', 'Astra'].map(unit));
        assert(dead.length === 1,
            `a menu matching nobody must be charged once, not once per arm — got ${dead.length}`);
        assert(dead[0].rel === 0,
            `the dead arm must be charged at zero relevance, got ${dead[0].rel}`);

        // A single-element unit must behave exactly as it does today: Soukaku's lone ice buff
        // is charged whether it lands or not, so an unmatched one still costs her
        // (test-rankings.mjs TEST 18).
        const soukakuMenu = [['ice', 3]];
        const sLands = chargeableElementArms(soukakuMenu, ['Miyabi', 'Vivian'].map(unit));
        assert(sLands.length === 1 && sLands[0].rel > 0,
            'Soukaku ice into an ice carry: one arm, charged, landing');
        const sMisses = chargeableElementArms(soukakuMenu, ['Ye Shunguang', 'Zhao'].map(unit));
        assert(sMisses.length === 1 && sMisses[0].rel === 0,
            'Soukaku ice into a team that cannot use it: still charged, at zero — a real ' +
            'mismatch that must keep costing her');
    });

    // TEST 22: a quick assist is a small benefit that always lands
    // Every unit benefits from a quick assist; a few (Anton) declare a real need and get more
    // out of it. So offering quick assists is never a mismatch — a support must never be
    // recorded as wasting kit on the thing every carry happily uses.
    //
    // Asserted against the rule rather than through a score: computeBuffUtilization's
    // absolute-supply threshold pins these suppliers at 100% either way, so a score-level
    // assertion would pass even with the mechanism reverted.
    run('TEST 22: quick assists are small, always land, and pay more to a declared need', () => {
        const unit = (name) => {
            const u = allUnits.find(x => x.name === name);
            assert(u, `fixture unit ${name} not found`);
            return u;
        };
        // A carry with no declared quick-assist need. Astra offers `quick-assists: 3`.
        const ordinary = ['Nangong', 'Aria'].map(unit);
        const w3 = quickAssistCohesionWeight(3, ordinary);

        // It lands. The caller adds this SAME number to both the charged and the credited
        // side, so there is no shortfall to hold against the provider — that is the whole fix.
        // What is asserted here is that the number is small and strictly positive.
        assert(w3 > 0, 'a quick assist must be worth something to everyone, got 0');
        assert(w3 < 3, `a quick assist must be SMALL — weight 3 charged at ${w3}, the full annotation`);
        assert(Math.abs(w3 - 0.75) < 1e-9,
            `weight 3 at the standard 0.25 benefit should charge 0.75, got ${w3}`);

        // Linear in the annotation: offering more quick assists is worth proportionally more.
        assert(Math.abs(quickAssistCohesionWeight(1, ordinary) * 3 - w3) < 1e-9,
            'quick-assist weight must scale linearly with the annotation');

        // Anton declares `scaling.quick-assists`, so a provider is worth strictly more with
        // him on the team. This is the half a naive "always charge the small floor" fix loses.
        const withAnton = [unit('Anton'), unit('Seed')];
        const wAnton = quickAssistCohesionWeight(3, withAnton);
        assert(wAnton > w3,
            `Anton declares a real quick-assist need, so a provider must be worth more to him: ` +
            `${wAnton} vs ${w3} for a carry with no declared need`);

        // A team with no DPS at all still benefits — every unit takes the standard bonus.
        const noDPS = ['Lucy', 'Seth'].map(unit);
        assert(quickAssistCohesionWeight(3, noDPS) > 0,
            'every unit in the game benefits from a quick assist, including non-DPS');

    });

    // TEST 23: damage.basic is inherited from role, overridable, and never burst
    run('TEST 23: damage.basic inheritance — role baseline, max across roles, out of burst', () => {
        const unit = (name) => {
            const u = allUnits.find(x => x.name === name);
            assert(u, `fixture unit ${name} not found`);
            return u;
        };
        const base = (name) => getBasicDamageBaseline(unit(name));
        const basic = (name) => getBasicDamage(unit(name));

        // The role table.
        for (const name of ['Miyabi', 'Evelyn', 'Yixuan', 'Claret']) {
            assert(base(name) === 3, `${name} holds a DPS role and must inherit basic 3, got ${base(name)}`);
        }
        for (const name of ['Qingyi', 'Lycaon', 'Dialyn']) {
            assert(base(name) === 2, `${name} is a stunner and must inherit basic 2, got ${base(name)}`);
        }
        for (const name of ['Ben', 'Seth', 'Zhao', 'Pan Yinhu']) {
            assert(base(name) === 1, `${name} is a defence agent and must inherit basic 1, got ${base(name)}`);
        }
        for (const name of ['Astra', 'Lucy', 'Nicole', 'Rina']) {
            assert(base(name) === 0, `${name} is a plain support and must inherit basic 0, got ${base(name)}`);
        }

        // Max across roles, not first match: Caesar is tagged defence (1) and carries a
        // pseudo-stun role (2), so he must read 2.
        assert(base('Caesar') === 2,
            `Caesar is defence-tagged with a pseudo-stun role, so max-across-roles gives 2, got ${base('Caesar')}`);
        // subdps counts as a DPS role even when the unit's tag says otherwise.
        assert(base('Norma') === 3,
            `Norma is tagged stun but plays subdps, so she must read 3, got ${base('Norma')}`);

        // The overrides, and the whole point of the key: Sunna and Yuzuha deal real damage
        // where a support is assumed to deal none, and Astra genuinely deals none.
        assert(basic('Sunna') === 1 && base('Sunna') === 0,
            `Sunna must override her support baseline of 0 to 1, got ${basic('Sunna')} over ${base('Sunna')}`);
        assert(basic('Yuzuha') === 1 && base('Yuzuha') === 0,
            `Yuzuha must override her support baseline of 0 to 1, got ${basic('Yuzuha')} over ${base('Yuzuha')}`);
        assert(basic('Astra') === 0,
            `Astra deals no damage of her own and must stay at 0, got ${basic('Astra')}`);

        // Resolved against EFFECTIVE roles, so it is a property of the unit ON THIS TEAM.
        // Nangong reads 3 beside an anomaly agent (his pseudo-anomaly role activates) and 2 on
        // a team without one. A static number in units.json would lose this.
        const nangong = { ...unit('Nangong'), _activatedRoles: ['stun', 'anomaly'] };
        const nangongAlone = { ...unit('Nangong'), _activatedRoles: ['stun'] };
        assert(getBasicDamageBaseline(nangong) === 3,
            `Nangong with his anomaly role active must read 3, got ${getBasicDamageBaseline(nangong)}`);
        assert(getBasicDamageBaseline(nangongAlone) === 2,
            `Nangong as a pure stunner must read 2, got ${getBasicDamageBaseline(nangongAlone)}`);

        // basic must NEVER reach burst throughput. Sunna's damage accrues off-field while
        // someone else is on screen; feeding it into the burst channel would make her contend
        // for a stun window she does not use, which is phase 5's concern and would be wrong.
        assert(getMaxBurstWeight(unit('Sunna')) === 0,
            `basic must stay out of burst throughput; Sunna reads ${getMaxBurstWeight(unit('Sunna'))}`);
    });

    // TEST 24: two greedy carries cannot both own the stun window
    // Remielle cannot fire her double ultimate while Miyabi runs enhanced -> ultimate ->
    // enhanced. `scaling.greedy` measures how much of the window a unit needs to ITSELF — about
    // execution difficulty, not damage: Miyabi's enhanced attacks run twice as long as Promeia's
    // and need disorder fuel timed into the window, while Aria's are quick. Measuring by burst
    // size instead would penalise Aria and Promeia, two of Remielle's BEST partners.
    //
    // Only greed ABOVE 1 contends — that is the property most worth guarding: the penalty must
    // reach dual-greedy teams and nothing else.
    run('TEST 24: two greedy carries contend for the stun window; one greedy carry does not', () => {
        const boss = withBosses(bosses, 'Neutral')[0];
        const scoreOf = (spec) => {
            const parsed = scoreForTeamString(spec, allUnits);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to exactly one team`);
            return scoreTeamForBoss(parsed[0].team, boss, {});
        };
        const greedOf = (name) => {
            const u = allUnits.find(x => x.name === name);
            assert(u, `fixture unit ${name} not found`);
            return u.mechanics?.scaling?.greedy ?? 0;
        };

        // The annotation itself, so a silent data edit is caught here rather than as a mystery
        // score movement later.
        for (const [name, want] of [['Yixuan', 3], ['Remielle', 3], ['Miyabi', 3], ['Evelyn', 3]]) {
            assert(greedOf(name) === want,
                `${name} needs the stun window to itself and must be greedy ${want}, got ${greedOf(name)}`);
        }
        for (const name of ['Aria', 'Promeia', 'Alice', 'Sigrid', 'Harumasa']) {
            assert(greedOf(name) === 1,
                `${name} has a real enhanced-attack rotation but a quick one, so greedy 1, got ${greedOf(name)}`);
        }
        for (const name of ['Nangong', 'Velina', 'Yuzuha', 'Vivian', 'Burnice']) {
            assert(greedOf(name) === 0,
                `${name} does not compete for the burst window and must be greedy 0, got ${greedOf(name)}`);
        }

        // Remielle's own best teams pair her with a greedy-1 partner and must be UNTOUCHED by
        // burst contention. This is the sharpest check in the phase: a rule that penalised
        // these would be wrong even if it fixed everything else.
        //
        // ASSERTED ON THE CONTENTION TERM ITSELF, not on absolute scores — those are not on any
        // effectiveness scale and moved on nearly every engine change for unrelated reasons. See
        // ../notes/lessons-learned.md#the-rankings-pass--what-a-green-suite-was-hiding. Alice's
        // position in the playtested ladder is a known-open item, so this deliberately does NOT
        // pin it.
        const contentionOf = (spec) => {
            const parsed = scoreForTeamString(spec, allUnits);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to exactly one team`);
            const trace = {};
            scoreTeamForBoss(parsed[0].team, boss, { trace });
            return trace.contention;
        };
        for (const spec of ['Promeia/Remielle/Velina', 'Burnice/Remielle/Velina',
                            'Aria/Remielle/Velina', 'Alice/Remielle/Velina']) {
            assert(contentionOf(spec) === 0,
                `${spec} pairs Remielle with a greedy-1 partner and must take NO burst ` +
                `contention charge, got ${contentionOf(spec)}`);
        }
        // Anti-vacuity: the charge must actually reach a dual-greedy team, or the loop above
        // is asserting that a dead rule is dead.
        const contendedCharge = contentionOf('Miyabi/Remielle/Vivian');
        assert(contendedCharge < 0,
            `Miyabi beside Remielle is two greedy-3 carries and must be charged for burst ` +
            `contention, got ${contendedCharge}`);

        // Miyabi beside Remielle is two greedy carries, and must cost.
        const contended = scoreOf('Miyabi/Remielle/Vivian');
        const uncontended = scoreOf('Miyabi/Vivian/Yuzuha');
        assert(contended > uncontended,
            `Miyabi/Remielle/Vivian should still beat Miyabi/Vivian/Yuzuha — the owner rates it ` +
            `slightly better — got ${contended.toFixed(1)} vs ${uncontended.toFixed(1)}`);
        const best = scoreOf('Nangong/Miyabi/Yuzuha');
        assert(best > contended,
            `Nangong/Miyabi/Yuzuha is Miyabi's best team and must outrank Miyabi/Remielle/Vivian: ` +
            `${best.toFixed(1)} vs ${contended.toFixed(1)}`);

        // The charge SCALES with the greed squeezed out, not a flat per-clash cost (SCORE-141).
        // Sunbringer (greedy 2) beside Evelyn (greedy 3) loses 2 units of window; two greedy-3
        // carries lose 3. Viability doesn't matter: the term is asserted directly.
        assert(greedOf('Sunbringer') === 2 && greedOf('Evelyn') === 3,
            `fixture needs Sunbringer greedy 2 and Evelyn greedy 3, got ${greedOf('Sunbringer')} and ${greedOf('Evelyn')}`);
        const partialCharge = contentionOf('Sunbringer/Evelyn/Robin');
        assert(partialCharge < 0 && partialCharge > contendedCharge,
            `a greedy-2 clash must cost less than a greedy-3 clash: ${partialCharge} vs ${contendedCharge}`);
        assert(Math.abs(partialCharge / contendedCharge - 2 / 3) < 1e-9,
            `the charge must scale with the squeezed greed (2 of 3), got ${partialCharge} vs ${contendedCharge}`);
    });

    // TEST 25: a greedy carry gets more out of a shortened enemy recovery
    // The other half of `scaling.greedy`, and the reverse of TEST 24's penalty. Most carries
    // have plenty of time to land their burst inside a normal stun window, so a recovery debuff
    // is a modest bonus. A GREEDY carry is the one that was actually running out of window, and
    // extending it lets them land damage they otherwise could not.
    //
    // The case: Yixuan (greedy 3, no chains need) beside Dialyn's recovery debuff, against a
    // clone of herself with greed stripped. Difference of differences: how much the debuff is
    // worth to her, minus how much it is worth to the clone, is the greed share and nothing else.
    // Not Evelyn: her chains need outranks her greed, and only the stronger counts [SCAL-03].
    // Not "Lighter vs Trigger": that compared two whole kits, and broke when Trigger's did. (SCORE-178)
    run('TEST 25: a recovery debuff is worth more to a greedy carry than to an ordinary one', () => {
        const boss = withBosses(bosses, 'Neutral')[0];
        const scoreOf = (spec, roster = allUnits) => {
            const parsed = scoreForTeamString(spec, roster);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to exactly one team`);
            return scoreTeamForBoss(parsed[0].team, boss, {});
        };
        const patch = (roster, name, fn) => roster.map(u => u.name !== name ? u : fn(u));
        const noGreed = u => ({ ...u, mechanics: { ...u.mechanics, scaling: { ...u.mechanics.scaling, greedy: 0 } } });
        const noRecovery = u => ({ ...u, mechanics: { ...u.mechanics, debuffs: { ...u.mechanics.debuffs, recovery: 0 } } });

        const yixuan = allUnits.find(u => u.name === 'Yixuan');
        assert(yixuan.mechanics.scaling.greedy === 3 && !yixuan.mechanics.scaling.chains,
            'fixture intent: Yixuan is greedy 3 with no chains need, so greed alone drives the bonus');
        const spec = 'Dialyn/Yixuan/Lucia';
        const worth = (roster) => scoreOf(spec, roster) - scoreOf(spec, patch(roster, 'Dialyn', noRecovery));
        const greedyWorth = worth(allUnits);
        const plainWorth = worth(patch(allUnits, 'Yixuan', noGreed));
        assert(plainWorth > 0,
            `Dialyn's recovery debuff must be worth something to any burst carry: ${plainWorth.toFixed(2)}`);
        assert(greedyWorth > plainWorth,
            `Dialyn's recovery debuff must be worth more to greedy Yixuan than to a greed-0 clone: ` +
            `${greedyWorth.toFixed(2)} vs ${plainWorth.toFixed(2)}`);

        // Dialyn keeps the top slot for Evelyn over Lighter — free ultimates plus his own recovery debuff.
        const lighter = scoreOf('Lighter/Evelyn/Astra');
        const dialyn = scoreOf('Dialyn/Evelyn/Astra');
        assert(dialyn > lighter,
            `Dialyn still outclasses Lighter for Evelyn on a neutral boss: ` +
            `${dialyn.toFixed(1)} vs ${lighter.toFixed(1)}`);

        // The bonus is GATED at greed 2: a greedy-1 rotation is quick enough already, so more
        // window is gravy rather than a multiplier. Asserted behaviourally by promoting a
        // greedy-1 carry past the gate and checking the score responds — a fixture assertion on
        // the annotation alone passes with the gate deleted, which was tried and caught here.
        const greedOf = (name) => allUnits.find(u => u.name === name)?.mechanics?.scaling?.greedy ?? 0;
        // Aria: greedy 1 and no chains need, so the gate is isolated on her real data. Chains and
        // greed are rival reasons for one window [SCAL-03], so a chains-scaling carry would mask it.
        assert(greedOf('Aria') === 1, 'fixture intent: Aria sits below the gate');
        const scoreWith = (roster) => {
            const parsed = scoreForTeamString('Lighter/Aria/Astra', roster);
            return scoreTeamForBoss(parsed[0].team, boss, {});
        };
        const withGreed = (g) => allUnits.map(u => u.name !== 'Aria' ? u : ({
            ...u, mechanics: { ...u.mechanics, scaling: { ...u.mechanics.scaling, greedy: g } }
        }));
        const atZero = scoreWith(withGreed(0));
        const atOne = scoreWith(allUnits);          // her real value, below the gate
        const atThree = scoreWith(withGreed(3));
        // BELOW the gate, greed must make no difference at all — this is the half that a
        // "does greed matter" assertion misses, and deleting the gate passes that one.
        assert(Math.abs(atOne - atZero) < 1e-9,
            `greed 1 is below the gate and must score identically to greed 0: ` +
            `${atOne.toFixed(2)} vs ${atZero.toFixed(2)}`);
        // ABOVE it, greed must pay.
        assert(atThree > atOne,
            `promoting Aria past the gate must raise Lighter/Aria/Astra: ` +
            `${atOne.toFixed(1)} at greed 1, ${atThree.toFixed(1)} at greed 3`);
    });

    // TEST 26: the stunless carve-out is role-agnostic
    // Pins that `classifyTeamStructure`'s stunless exemption applies regardless of role — it
    // used to live inside the attacker branch only, so a stunless rupture/armorer carry would
    // have been charged a no-stunner tier for a window it never wanted. Latent when found (Ye
    // Shunguang is the only stunless unit and she is attack), so this synthesises the case. See
    // ../notes/lessons-learned.md#reviewing-the-code-found-a-bug-the-corpus-could-not.
    //
    // Anomaly is excluded from the carve-out: it has no no-stun tier to be exempt from.
    // Asserted on the STRUCTURE KEY via the trace, not the score, since declaring a carry
    // stunless also zeroes its baseline and gates the recovery debuff — so the score moves for
    // several reasons and only the tier is under test.
    run('TEST 26: a stunless rupture carry is not charged a no-stunner tier', () => {
        const boss = withBosses(bosses, 'Priest').find(Boolean);
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        const yixuan = find('Yixuan'), pan = find('Pan Yinhu'), lucia = find('Lucia');
        const structureOf = (team) => {
            const trace = {};
            scoreTeamForBoss(team, boss, { trace });
            return trace.structure;
        };
        // Supports that actually FIT a rupture carry, so the support-fit downgrade does not
        // fire and mask the tier — `Yixuan/Lucia/Nicole` would read UNCONVENTIONAL_VIABLE for
        // that unrelated reason.
        const plain = structureOf([yixuan, pan, lucia]);
        assert(plain === -2,
            `rupture + double support with no stunner must classify NO_STUN_RUPTURE (-2), got ${plain}`);

        const stunlessYixuan = {
            ...yixuan,
            mechanics: {
                ...yixuan.mechanics,
                utility: { ...(yixuan.mechanics?.utility || {}), stunless: true },
            },
        };
        const exempt = structureOf([stunlessYixuan, pan, lucia]);
        assert(exempt === 35,
            `a STUNLESS rupture carry does not need the window, so the same shape must classify ` +
            `CONVENTIONAL (35), got ${exempt}`);
    });

    // TEST 27: a chain BUFF is not a chain PROVISION
    // Pins scoreBaselineAffinity's chain-buff pricing: it scales with the consumer's chain
    // MAGNITUDE (getChainMagnitude) and chain CENTRALITY (`scaling.chains`, CHAIN_BUFF_CENTRALITY),
    // and nothing else: the chains NEED channel must not leak in. See [BUFF-03], [BUFF-18].
    //
    // Measured on the NEUTRAL boss on purpose: the L4 element modifier multiplies the pair total,
    // so on a real boss these deltas come out scaled and the Evelyn/Billy ordering inverts for a
    // reason that has nothing to do with chains.
    run('TEST 27: a chain buff scales with chain magnitude and centrality, not with a chains need', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        const koleda = find('Koleda'), lucia = find('Lucia');
        assert(koleda.mechanics?.buffs?.chains,
            'Koleda must still declare `buffs.chains` — this test has no subject without it');

        // Same unit with the chain buff removed, so the delta IS the chain buff.
        const noBuff = {
            ...koleda,
            mechanics: {
                ...koleda.mechanics,
                buffs: Object.fromEntries(
                    Object.entries(koleda.mechanics.buffs).filter(([k]) => k !== 'chains')),
            },
        };
        const l4rawOf = (team) => {
            const trace = {};
            const score = scoreTeamForBoss(team, boss, { trace });
            assert(score > 0, `fixture team scored ${score} — pick a legal, viable team`);
            return trace.l4raw;
        };
        const chainBuffValue = (consumer) =>
            l4rawOf([koleda, consumer, lucia]) - l4rawOf([noBuff, consumer, lucia]);

        // Yixuan declares NO chain damage and NO chains need, so he is the "every DPS" case.
        const yixuan = find('Yixuan');
        const plain = chainBuffValue(yixuan);
        assert(plain > 0,
            `a chain buff must land on a DPS with no declared chain damage at all, got ${plain.toFixed(2)}`);

        // It scales with how hard the consumer's chains hit.
        const billy = chainBuffValue(find('Starlight Billy'));   // damage.chain: 2
        const evelyn = chainBuffValue(find('Evelyn'));           // damage.chain: 3
        assert(billy > plain,
            `Starlight Billy's chains hit harder than an unannotated carry's, so the buff must be ` +
            `worth more to her: ${billy.toFixed(2)} vs ${plain.toFixed(2)}`);
        assert(evelyn > billy,
            `Evelyn's chains hit hardest, so the buff must be worth most to her: ` +
            `${evelyn.toFixed(2)} vs ${billy.toFixed(2)}`);

        // PURITY: the value is chain magnitude x centrality and nothing else. Evelyn declares
        // `scaling.chains: 3` and Yixuan declares none, so the expected ratio is the magnitude
        // ratio x CHAIN_BUFF_CENTRALITY[3] / [0]. If the buff also fed the chains NEED channel,
        // Evelyn would carry an extra ~4.2 on top. Asserted as a ratio so it does not hardcode the rate.
        const magRatio = getChainMagnitude(find('Evelyn')) / getChainMagnitude(yixuan);
        const expected = magRatio * CHAIN_BUFF_CENTRALITY[3] / CHAIN_BUFF_CENTRALITY[0];
        const valueRatio = evelyn / plain;
        assert(Math.abs(valueRatio - expected) < 0.02,
            `the buff must be priced off chain magnitude x centrality alone: value ratio ${valueRatio.toFixed(3)} ` +
            `should equal ${expected.toFixed(3)} (magnitude ${magRatio.toFixed(3)} x centrality). A mismatch ` +
            `means Evelyn's chains need is leaking into the buff.`);
    });

    // TEST 28: the vortex tier is the MEAN of the team's non-wind pool, not the MAX — and the
    // "is there a vortex carry here" gate reads a carry's OWN element, not that pool.
    //
    // The game fact: vortex events are gated by the wind agent's cyclones, a limited resource
    // the non-wind agents share. A second non-wind element does not add vortex events, it splits
    // them, so a weak element in the pool dilutes what the wind agent produces. See [VTX-01].
    //
    // Part 1 isolates the pool cleanly. The third slot is a clone of Nicole carrying nothing but
    // `utility["anomaly:<element>"]`, which contributes an element to the pool while holding
    // everything else fixed: she has no anomaly role, so no reaction of her own, and either
    // element is equally a fresh disorder partner for Promeia. The three teams differ ONLY in
    // the tier of the pooled element, and their teamwork multipliers are identical, so the whole
    // delta is vortex.
    //
    // Anti-vacuity: under the old MAX model all three pools read ice's 4.5 and the three l4raw
    // values would be equal. The test cannot pass against that model.
    run('TEST 28: vortex tier pools as a mean, and the vortex-carry gate reads the own element', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        const nicole = find('Nicole'), velina = find('Velina'), promeia = find('Promeia');

        // A pure element donor: adds one element to the team's proc pool and nothing else.
        const donor = (el) => ({
            ...nicole,
            name: `${nicole.name}-${el}`,
            mechanics: {
                ...nicole.mechanics,
                utility: { ...(nicole.mechanics?.utility || {}), [`anomaly:${el}`]: 1 },
            },
        });
        const measure = (team) => {
            const trace = {};
            const score = scoreTeamForBoss(team, boss, { trace });
            assert(score > 0, `fixture team scored ${score} — pick a legal, viable team`);
            return trace;
        };

        // Promeia is ice (4.0). Pools: {ice, electric} = 2.5, {ice, fire} = 3.0, {ice} = 4.0.
        const weak = measure([velina, promeia, donor('electric')]);
        const mid  = measure([velina, promeia, donor('fire')]);
        const pure = measure([velina, promeia, nicole]);

        assert(Math.abs(weak.teamwork - mid.teamwork) < 1e-9
            && Math.abs(mid.teamwork - pure.teamwork) < 1e-9,
            `the three fixtures must differ only in the vortex pool, but their teamwork ` +
            `multipliers differ (${weak.teamwork}, ${mid.teamwork}, ${pure.teamwork}) — ` +
            `something other than the pool is moving and the measurement is confounded`);

        assert(weak.l4raw < mid.l4raw,
            `a weaker element in the pool must dilute it: {ice, electric} scored ` +
            `${weak.l4raw.toFixed(1)} but {ice, fire} scored ${mid.l4raw.toFixed(1)}`);
        // "Any second element dilutes a pure pool" is asserted on the POOLED TIER, not on a
        // team score. Comparing a team holding a donor against one without cannot be clean: the
        // donor also brings a fresh disorder partner and an extra proc, so an l4raw comparison
        // measures dilution NET of those. It held only while VORTEX_BASE was big enough for
        // dilution to dominate, which made this assertion a hidden pin on that constant rather
        // than a test of the pooling rule. Read the tier the payout actually used instead.
        const pooledTier = (team, carry) => {
            const realLog = console.log;
            const lines = [];
            console.log = (...a) => lines.push(a.join(' '));
            try { scoreTeamForBoss(team, boss, { debug: true }); }
            finally { console.log = realLog; }
            const marker = `Vortex bonus: ${carry} `;
            const TIER = '(tier ';
            for (const line of lines) {
                const at = line.indexOf(marker);
                if (at < 0) continue;
                const t = line.indexOf(TIER, at);
                if (t < 0) continue;
                return parseFloat(line.slice(t + TIER.length));
            }
            assert(false, `no vortex payout line for ${carry} — fixture is not producing a vortex`);
        };
        const weakTier = pooledTier([velina, promeia, donor('electric')], 'Promeia');
        const midTier  = pooledTier([velina, promeia, donor('fire')], 'Promeia');
        const pureTier = pooledTier([velina, promeia, nicole], 'Promeia');
        assert(weakTier < midTier && midTier < pureTier,
            `the pooled tier must fall as weaker elements join it: {ice} read ${pureTier}, ` +
            `{ice, fire} read ${midTier}, {ice, electric} read ${weakTier}. Under a MAX model ` +
            `all three would read ice's own tier.`);
        assert(Math.abs(pureTier - midTier) > 1e-9,
            `adding ANY second element must dilute a pure pool: {ice} read ${pureTier} and ` +
            `{ice, fire} read ${midTier}. Equal values mean the tier is back to a max.`);

        // Part 2 — [VTX-02]. Nangong/Miyabi/Velina pools ether (2.0) with frost (0.8) for a mean
        // of 1.4, which CLEARS VORTEX_PRIMARY_MIN (1.0). The wasted-vortex cohesion charge must
        // still fire, because it asks whether a carry's OWN element makes vortex worth building
        // around and Miyabi's frost is 0.8. If the gate ever reads the pooled value instead, the
        // charge silently disappears and this team gains roughly 70 points.
        const nmv = measure([find('Nangong'), find('Miyabi'), velina]);
        const npv = measure([find('Nangong'), promeia, velina]);
        assert(nmv.teamwork < npv.teamwork - 0.05,
            `Nangong/Miyabi/Velina (teamwork ${nmv.teamwork.toFixed(3)}) must still take the ` +
            `wasted-vortex charge that Nangong/Promeia/Velina (${npv.teamwork.toFixed(3)}) does ` +
            `not, even though its POOLED tier of 1.4 clears VORTEX_PRIMARY_MIN. Equal multipliers ` +
            `mean the gate is reading the pool instead of the carry's own element.`);
    });

    // TEST 29: a conditional buff can declare that not firing is not a failure.
    //
    // A team-scoped conditional buff is normally charged when it lands below its maximum — the
    // squared-gap penalty. That is right for Remielle and Phoenix, whose conditional buff IS the
    // codependency: a Remielle who is the only anomaly agent has failed at the thing she is for.
    //
    // It is wrong for a generalist support who merely happens to help anomaly teams. `optional`
    // is how the data says so. Both halves are asserted, because a test that only checks the
    // opt-out cannot tell "the flag works" from "the penalty stopped firing entirely". [PRED-01]
    run('TEST 29: an `optional` conditional buff is not charged for failing to fire', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        // An attack team with no native anomaly agent, so a countTag-gated buff cannot fire.
        const base = [find('Lighter'), find('Ellen'), find('Astra')];
        const plain = scoreTeamForBoss(base, boss, {});
        assert(plain > 0, `fixture team must be viable, got ${plain}`);

        // Same team, but the support carries a conditional buff whose condition fails.
        const withConditional = (extra) => {
            const astra = base[2];
            const clone = {
                ...astra,
                mechanics: {
                    ...astra.mechanics,
                    buffs: {
                        ...astra.mechanics.buffs,
                        anomaly: { cases: [
                            { when: { countTag: 'anomaly', minCount: 1 }, value: 3 },
                            { value: 0 },
                        ], ...extra },
                    },
                },
            };
            return scoreTeamForBoss([base[0], base[1], clone], boss, {});
        };

        const charged = withConditional({});
        const exempt = withConditional({ optional: true });

        // Half one: without the flag, the unmet conditional costs real points.
        assert(charged < plain - 1,
            `a team-scoped conditional that cannot fire must still be charged: ${charged.toFixed(1)} ` +
            `against ${plain.toFixed(1)} without the buff. Equal scores mean the penalty stopped ` +
            `firing at all and the other half of this test proves nothing.`);

        // Half two: with the flag, it costs nothing — the team scores as if the buff were absent.
        assert(Math.abs(exempt - plain) < 1e-9,
            `an \`optional\` conditional that cannot fire must cost nothing: ${exempt.toFixed(1)} ` +
            `against ${plain.toFixed(1)} without the buff.`);
    });

    // TEST 30: Soukaku promotes to anomaly only when she is BACKFILLING a disorder partner.
    //
    // The game fact: Soukaku is the non-frost ice partner Miyabi disorders with, and she is only
    // played that way when nobody else is doing that job. Beside Vivian or Nangong you are not
    // running her for disorders — you are running her to buff ice and attack. She used to promote
    // beside Miyabi unconditionally, which made an A-rank support a full third carry: Nangong paid
    // her 27.1 where he pays Astra 0, and she outscored Astra behind Nangong/Miyabi by 0.3.
    //
    // The predicate asks whether the OTHER two members disorder with each other, which is what
    // keeps it out of a cycle — Soukaku's own element never enters the answer. It is asked in
    // ELEMENT terms rather than role terms, which is what gets the lumen and wind rows right.
    // [PRED-02]
    run('TEST 30: Soukaku plays anomaly only when nobody else partners Miyabi', () => {
        const boss = withBosses(bosses, 'Butcher').find(Boolean);
        assert(boss, 'Butcher fixture boss not found');

        // Does Soukaku actually react on this team? The disorder line is printed per agent, so
        // its presence IS her promotion — a far more direct read than the score.
        const soukakuReacts = (spec) => {
            const parsed = scoreForTeamString(spec, allUnits, { preview: true })[0];
            assert(parsed, `fixture must parse to a legal team: ${spec}`);
            const real = console.log;
            const lines = [];
            console.log = (...a) => lines.push(a.join(' '));
            try { scoreTeamForBoss(parsed.team, boss, { debug: true }); }
            finally { console.log = real; }
            return lines.some(l => /Implicit disorder: Soukaku/.test(l));
        };

        // BACKFILLING — she is the only disorder partner Miyabi has, so she must promote.
        for (const [spec, why] of [
            ['Miyabi/Soukaku/Yuzuha', 'Yuzuha lands no anomaly at all'],
            ['Miyabi/Remielle/Soukaku', 'Remielle is lumen and procs nothing'],
            ['Miyabi/Velina/Soukaku', 'Velina is wind, so she vortexes rather than disorders'],
        ]) {
            assert(soukakuReacts(spec),
                `${spec}: Soukaku must still play the disorder partner — ${why}. A role COUNT ` +
                `gets these wrong; the predicate has to ask in element terms.`);
        }

        // REDUNDANT — someone else already partners Miyabi, so she stays a support.
        for (const [spec, why] of [
            ['Nangong/Miyabi/Soukaku', 'Nangong promotes to anomaly and covers it'],
            ['Miyabi/Vivian/Soukaku', 'Vivian is a native anomaly agent'],
        ]) {
            assert(!soukakuReacts(spec),
                `${spec}: Soukaku must NOT be promoted — ${why}, so she is being run to buff ` +
                `ice and attack, not to generate disorders.`);
        }

        // The consequence that started this: behind Nangong and Miyabi, Astra must clearly win.
        const score = (spec) => scoreTeamForBoss(
            scoreForTeamString(spec, allUnits, { preview: true })[0].team, boss, {});
        const astra = score('Nangong/Miyabi/Astra'), souk = score('Nangong/Miyabi/Soukaku');
        assert(astra > souk + 20,
            `Astra (${astra.toFixed(1)}) must clearly beat Soukaku (${souk.toFixed(1)}) behind ` +
            `Nangong/Miyabi, where Soukaku is redundant as a disorder partner.`);

        // ...and the backfill case must not be collateral damage.
        const backfill = score('Miyabi/Soukaku/Yuzuha'), noPartner = score('Miyabi/Astra/Yuzuha');
        assert(backfill > noPartner,
            `Miyabi/Soukaku/Yuzuha (${backfill.toFixed(1)}) must beat Miyabi/Astra/Yuzuha ` +
            `(${noPartner.toFixed(1)}) — with no other ice partner, Soukaku's promotion is the ` +
            `whole point of her and must survive this change.`);
    });

    // TEST 31: a buildup buff reaches anomaly agents, and never reaches lumen.
    //
    // `buffs.buildup` buffs how fast anomaly PROCS land. Remielle is lumen: she fills no gauge
    // and procs nothing at all, so there is no rate to raise. She is anomaly-TAGGED, though,
    // which is what let a role check pay her — Velina was handing her 3.2 for a buff she cannot
    // use. Same shape as [LUM-02] on a different key.
    //
    // The other half is the ruling that buildup does NOT scale by how much damage the consumer
    // deals, unlike `atk` in the same function. Owner: buildup defines proc RATE, not damage,
    // and it helps an anomaly teammate alongside Harumasa who only cares about the NUMBER of
    // procs. As long as it lands, it works. Do not re-litigate this. [BUFF-07]
    run('TEST 31: buildup buffs reach anomaly agents but never lumen', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        const pairLines = (team, from, to) => {
            const real = console.log;
            const lines = [];
            console.log = (...a) => lines.push(a.join(' '));
            try { scoreTeamForBoss(team, boss, { debug: true }); }
            finally { console.log = real; }
            const start = lines.findIndex(l => l.includes(`${from} → ${to}:`));
            if (start < 0) return [];
            const rest = lines.slice(start + 1);
            const end = rest.findIndex(l => /pair total|→/.test(l));
            return rest.slice(0, end < 0 ? 0 : end);
        };

        // Velina supplies buildup. Aria procs; Remielle does not.
        const team = [find('Aria'), find('Remielle'), find('Velina')];
        const toAria = pairLines(team, 'Velina', 'Aria');
        const toRem = pairLines(team, 'Velina', 'Remielle');

        assert(toAria.some(l => /buildup:/.test(l)),
            `Velina's buildup must reach Aria, who procs anomalies. Lines were: ${JSON.stringify(toAria)}`);
        assert(!toRem.some(l => /buildup:/.test(l)),
            `Velina's buildup must NOT reach Remielle — she is lumen and procs nothing, so there ` +
            `is no rate to buff. Lines were: ${JSON.stringify(toRem)}`);
    });

    // TEST 32: a conjunctive synergy group pays only when the WHOLE group is present
    // `synergy.units` entries joined with "+" require every named unit on the team, and the gating
    // IS the point: a group that paid out on a partial match would be indistinguishable from two
    // single-name declarations and would lift teams nobody asked to lift.
    //
    // Lives here, on a SYNTHETIC clone, because it pins the mechanism rather than any unit's data.
    // It was written twice against live declarations — Alice's "Remielle+Velina", then SAnby's
    // "Trigger+Seed" — and broke both times when that data was removed rather than when the
    // mechanism changed. The live declarations today are the three Angels of Delusion, whose
    // MAGNITUDE is pinned in rankings TEST 94; this test deliberately knows nothing about it.
    //
    // ASSERTS THE GATING, NOT THE AMOUNT. It used to require `>= 55`, which was a hidden pin on
    // `CONJUNCTIVE_SYNERGY_BONUS` — re-deriving that constant to 45 broke this test, which is not
    // a statement about whether conjunctive groups gate correctly. Same failure shape as TEST 28's
    // old hidden pin on `VORTEX_BASE`. The claim here is "all present pays, partial pays nothing".
    run('TEST 32: conjunctive synergy requires the whole group', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const sanby = allUnits.find(u => u.id === 'sanby');
        assert(sanby, 'fixture unit SAnby not found');
        assert(!(sanby.synergy?.units || []).some(e => typeof e === 'string' && e.includes('+')),
            'fixture assumption broken: SAnby should declare no conjunctive group of her own');

        const clone = JSON.parse(JSON.stringify(sanby));
        clone.id = 'sanby-clone';
        clone.name = 'SAnbyClone';
        clone.synergy = { units: ['Trigger+Seed'], tags: [], avoid: [] };
        const roster = [...allUnits, clone];

        const l5Of = (spec) => {
            const trace = {};
            const parsed = scoreForTeamString(spec, roster);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to one team`);
            scoreTeamForBoss(parsed[0].team, boss, { trace });
            return trace.l5;
        };

        // Whole group present: the clone's group pays SOMETHING. How much is not this test's
        // business — see the header.
        const both = l5Of('Trigger/SAnbyClone/Seed');
        assert(both > 0,
            `with the whole group present the conjunctive bonus must pay: L5 was ${both}`);

        // Only ONE member present: the group pays nothing at all. This is the half that matters —
        // a group paying out on a partial match would be indistinguishable from two single-name
        // declarations, so `both > 0` alone would not tell a working gate from a broken one.
        const onlyTrigger = l5Of('Trigger/SAnbyClone/Astra');
        assert(onlyTrigger === 0,
            `Trigger without Seed must not trigger the clone's group: L5 was ${onlyTrigger}`);
    });

    // TEST 33: `hasRole` counts EFFECTIVE roles, optionally narrowed by element
    // `countTag` could not express "a second electric attacker": it counts a raw tag in a vacuum
    // and understands neither pseudo-roles nor element. Both directions are asserted — a test that
    // only checks the match cannot tell "the element filter works" from "the predicate always
    // passes". Self is counted, matching `countTag`. [PRED-03]
    run('TEST 33: hasRole counts effective roles and honours the element qualifier', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        const probe = (when) => {
            const c = JSON.parse(JSON.stringify(allUnits.find(u => u.id === 'cissia')));
            c.id = 'probe';
            c.name = 'Probe';
            c.mechanics.pseudoRole = [{ role: 'subdps', when }];
            return c;
        };
        const structureOf = (spec, unit) => {
            const parsed = scoreForTeamString(spec, [...allUnits, unit]);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to one team`);
            const trace = {};
            scoreTeamForBoss(parsed[0].team, boss, { trace });
            return trace.structure;
        };

        const EL = probe({ hasRole: 'attack:electric', minCount: 2 });
        const ANY = probe({ hasRole: 'attack', minCount: 2 });

        // Beside SAnby (attack, ELECTRIC) both forms agree — the element qualifier is satisfied.
        const elElectric = structureOf('Trigger/Probe/SAnby', EL);
        const anyElectric = structureOf('Trigger/Probe/SAnby', ANY);
        assert(elElectric === anyElectric,
            `beside an electric attacker both forms must agree: ${elElectric} vs ${anyElectric}`);

        // Beside Ellen (attack, ICE) only the unqualified form promotes. Same role, wrong element —
        // exactly the distinction countTag cannot draw.
        const elIce = structureOf('Lycaon/Probe/Ellen', EL);
        const anyIce = structureOf('Lycaon/Probe/Ellen', ANY);
        assert(anyIce !== elIce,
            `"attack" must promote beside an ICE attacker where "attack:electric" does not: ` +
            `qualified ${elIce} vs unqualified ${anyIce}`);
        assert(anyIce === anyElectric,
            `the unqualified form should not care about element: ${anyIce} vs ${anyElectric}`);

        // minCount is real: three electric attackers cannot be met by two, so the role stands down.
        const THREE = probe({ hasRole: 'attack:electric', minCount: 3 });
        const elThree = structureOf('Trigger/Probe/SAnby', THREE);
        assert(elThree !== elElectric,
            `minCount 3 cannot be met by two electric attackers: ${elThree} vs ${elElectric}`);
        assert(elThree === elIce,
            `an unmet hasRole should read the same as a non-matching one: ${elThree} vs ${elIce}`);
    });

    // TEST 34: a `join` with no non-carry option mandates a dual carry
    // Seed joins on "attack" and nothing else, so every legal Seed team holds two attack agents.
    // That displacement — the mandated second carry boxes out the stunner or the support — is what
    // the rule models, and it WAIVES the no-support charge rather than granting anything. Five
    // parts, because a test that only checks the exemption cannot tell "the rule works" from "the
    // tier stopped firing". [PIPE-03]
    run('TEST 34: a join with no non-carry option mandates a dual carry', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        const clone = (srcId, id, name, patch) => {
            const c = JSON.parse(JSON.stringify(allUnits.find(u => u.id === srcId)));
            c.id = id;
            c.name = name;
            return Object.assign(c, patch);
        };
        const structureOf = (spec, roster) => {
            const parsed = scoreForTeamString(spec, roster);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to one team`);
            const trace = {};
            scoreTeamForBoss(parsed[0].team, boss, { trace });
            return trace.structure;
        };

        // Ellen joins on stunners and supports: a conventional team exists for her, so pairing two
        // of her kind is a choice, not a mandate.
        const plain = clone('ellen', 'mandate-off', 'MandateOff', {});
        const NO_INTERACTION = structureOf('Lycaon/Ellen/MandateOff', [...allUnits, plain]);

        // (1) the same unit with its join narrowed to "attack" only is mandated, so the second
        //     carry counts as interaction.
        const mandated = clone('ellen', 'mandate-on', 'MandateOn', { join: ['attack'] });
        const MANDATED = structureOf('Lycaon/Ellen/MandateOn', [...allUnits, mandated]);
        assert(MANDATED > NO_INTERACTION,
            `a join offering no non-carry option must lift the team off the no-interaction tier: ` +
            `${MANDATED} vs ${NO_INTERACTION}`);

        // (2) the unmodified pair must NOT be lifted, or the tier has simply stopped firing.
        assert(NO_INTERACTION < 0,
            `two ordinary attack carries must still classify as no-interaction, got ${NO_INTERACTION}`);

        // (3) CROSSING carry class qualifies. An attacker that can only join ruptures is boxed out
        //     exactly as one that can only join attackers; "same role" is too narrow a reading.
        const crossed = clone('ellen', 'mandate-rup', 'MandateRup', { join: ['rupture'] });
        assert(structureOf('Lycaon/Ellen/MandateRup', [...allUnits, crossed]) === MANDATED,
            `an attacker joining only on rupture must qualify like one joining only on attack`);

        // (4) ARMORER does not qualify, even with the same all-carry join. Attack and rupture
        //     assume a solo carry; armorer and anomaly assume a DPS partner already.
        const arm = clone('claret', 'mandate-arm', 'MandateArm', { join: ['attack'] });
        const armPlain = clone('claret', 'mandate-arm2', 'MandateArm2', { join: ['stun', 'support'] });
        const armMandated = structureOf('Lycaon/Ellen/MandateArm', [...allUnits, arm]);
        const armOrdinary = structureOf('Lycaon/Ellen/MandateArm2', [...allUnits, armPlain]);
        assert(armMandated === armOrdinary,
            `an armorer's join must not buy the dual-carry exemption: ${armMandated} vs ${armOrdinary}`);

        // (5) The rule WAIVES a charge, it never GRANTS a tier. Two halves:
        //
        //   (a) the waiver itself — a supportless mandated team keeps the classified tier instead
        //       of being demoted to NO_SUPPORT.
        assert(MANDATED === 0,
            `a mandated team must land on UNCONVENTIONAL_VIABLE, not be demoted to the ` +
            `no-support tier: got ${MANDATED}`);
        //
        //   (b) the ceiling — the mandate never reaches CONVENTIONAL. Note this applies to a
        //       team that ALREADY has a support too, and must: the double-attacker branch accepts
        //       `nSup >= 1`, so if the mandate did not apply there, a Seed team WITH a support
        //       would sit on the 0.6 no-interaction tier while a supportless one sat on 0.85 —
        //       backwards. What a support does buy is the no-support check returning early.
        const supported = structureOf('Ellen/MandateOn/Astra', [...allUnits, mandated]);
        assert(supported === MANDATED,
            `a support must not change the mandated classification: ${supported} vs ${MANDATED}`);
        assert(supported < 35,
            `the mandate must never reach CONVENTIONAL: got ${supported}`);

        // Roster guard: Seed is the only live qualifier. A future unit shipping this join shape
        // should trip a test rather than quietly move thousands of corpus rows.
        const CARRY = ['attack', 'rupture', 'armorer', 'anomaly'];
        const qualifiers = allUnits.filter(u =>
            ['attack', 'rupture'].some(r => u.tags.includes(r)) &&
            Array.isArray(u.join) && u.join.length > 0 && u.join.every(j => CARRY.includes(j)));
        assert(qualifiers.length === 1 && qualifiers[0].id === 'seed',
            `Seed should be the only unit whose join mandates a dual carry, got ` +
            `[${qualifiers.map(u => u.name).join(', ')}]. If that is intended, update this test ` +
            `and re-measure — the rule moves every double-carry team the new unit appears on.`);
    });
    // TEST 35: scoring resolves onto a UnitContext and never writes to `units.json` data
    //
    // The engine used to hang `_activatedRoles`, `_resolvedDamage` and four more off the shared
    // unit objects, cleaning them off again on each of four exit paths. Nothing pinned that, and
    // there was no try/finally — a throw mid-scoring left stale roles on the roster for the NEXT
    // call to read. This test pins the replacement. [CTX-01]
    run('TEST 35: scoring resolves onto a UnitContext, leaving units.json data untouched', () => {
        const RESOLVED = ['_activatedRoles', '_resolvedDamage', '_resolvedOnfield',
                          '_effectiveAP', '_procInput', '_procDamage', '_morphedElement'];

        // (1) The roster this suite scores against is frozen (see main()). Were any path still
        //     writing to a unit, every test above would already have thrown — so state the
        //     premise rather than leaving it implicit, or this test could pass on a thawed
        //     roster and prove nothing.
        assert(Object.isFrozen(allUnits[0]) && Object.isFrozen(allUnits[0].tags),
            'the roster must be deep-frozen for this test to mean anything');

        // (2) Score a broad sample, INCLUDING a lumen team. The morph search is the one place
        //     that writes re-entrantly, across recursive calls, and it owns `_morphedElement`
        //     outside the bulk resolution — so a sample without Remielle would not reach it.
        const lumenEntries = filterIncludeOneOf(allTeamEntries, ['Remielle']);
        assert(lumenEntries.length > 0,
            'no lumen team in the corpus — the morph path is the re-entrant one and must be covered');
        const sample = [...allTeamEntries.slice(0, 40), ...lumenEntries.slice(0, 20)];
        for (const boss of bosses.slice(0, 3)) {
            for (const { team } of sample) scoreTeamForBoss(team, boss, { lenient: true });
        }
        const dirty = allUnits.filter(u => RESOLVED.some(k => Object.hasOwn(u, k)));
        assert(dirty.length === 0,
            'scoring left resolved fields on units.json data: ' +
            dirty.map(u => `${u.name} [${RESOLVED.filter(k => Object.hasOwn(u, k)).join(', ')}]`).join('; '));

        // (3) A disqualified team returns early. Each early return used to carry its own
        //     hand-written cleanup call, and that is the shape a fifth one would have got wrong.
        const illegal = [allUnits[0], allUnits[0], allUnits[0]];
        scoreTeamForBoss(illegal, bosses[0]);
        assert(!RESOLVED.some(k => Object.hasOwn(allUnits[0], k)),
            'an early return left resolved fields on a unit');

        // (4) A context is interface-identical to its unit. That is what lets the pull engine and
        //     the UI go on calling the exported helpers with RAW units: with nothing resolved, a
        //     context and its unit must answer every one of them the same way.
        for (const u of allUnits) {
            const ctx = new UnitContext(u);
            assert(ctx.unit === u, `${u.name}: ctx.unit must be the source object`);
            assert(new UnitContext(ctx).unit === u,
                `${u.name}: re-wrapping a context must take its unit, not nest`);
            for (const [label, f] of [['isDPS', isDPS], ['isStun', isStun], ['isSupport', isSupport],
                                      ['isOnField', isOnField], ['getElement', getElement],
                                      ['hasSubDPSRole', hasSubDPSRole]]) {
                assert(f(ctx) === f(u), `${u.name}: ${label} differs between context and unit`);
            }
            assert(getEffectiveRoles(ctx).join(',') === getEffectiveRoles(u).join(','),
                `${u.name}: getEffectiveRoles differs between context and unit`);
        }
    });

    // TEST 36: a self-targeted buff reaches its owner only, priced as the same teammate buff
    //
    // Severian's passive gives HIMSELF +30% DMG beside another wind unit. Spelled as a
    // `buffs.dmg` with `target: "self"`, it must pay him exactly what a teammate's `dmg: 3` would,
    // reach nobody else, and cost nothing when it does not fire. [BUFF-09]
    run('TEST 36: a self-targeted buff reaches its owner only, priced as the same teammate buff', () => {
        const byName = name => allUnits.find(u => u.name === name);
        const severian = byName('Severian'), roxy = byName('Roxy');
        const dialyn = byName('Dialyn'), sunna = byName('Sunna');
        const { buffs: _drop, ...bareMechanics } = severian.mechanics;
        const stripped = { ...severian, mechanics: bareMechanics };
        const run1 = team => { const trace = {}; const score = scoreTeamForBoss(team, NEUTRAL_BOSS, { trace }); return { score, ...trace }; };

        // (1) The data says what the test is about: nothing for teammates, one self-targeted dmg.
        assert(Object.keys(getTeammateBuffs(severian)).length === 0,
            'Severian hands his teammates no buffs');
        assert(getSelfBuffSpecs(severian).dmg !== undefined && getSelfBuffSpecs(severian).cd === undefined,
            'Severian aims a generic-damage buff (not crit damage) at himself');

        // (2) Fires beside a wind teammate, and not beside a non-wind one.
        const withRoxy = run1([roxy, severian, sunna]), withRoxyBare = run1([roxy, stripped, sunna]);
        assert(withRoxy.l4raw > withRoxyBare.l4raw,
            `beside Roxy the self term must pay: ${withRoxy.l4raw.toFixed(2)} vs ${withRoxyBare.l4raw.toFixed(2)}`);
        const withDialyn = run1([dialyn, severian, sunna]), withDialynBare = run1([dialyn, stripped, sunna]);
        assert(withDialyn.score === withDialynBare.score,
            `without a wind teammate the passive must be free, not charged: ` +
            `${withDialyn.score.toFixed(2)} vs ${withDialynBare.score.toFixed(2)}`);

        // (3) The trigger is the ELEMENT, not Roxy. Re-tag her off wind and the term goes away.
        const fireRoxy = { ...roxy, tags: roxy.tags.map(t => t === 'wind' ? 'fire' : t) };
        const fr = run1([fireRoxy, severian, sunna]), frBare = run1([fireRoxy, stripped, sunna]);
        assert(fr.l4raw === frBare.l4raw,
            `a non-wind Roxy must not switch the passive on: ${fr.l4raw.toFixed(2)} vs ${frBare.l4raw.toFixed(2)}`);

        // (4) Priced exactly as the same buff from a teammate: raising Roxy's own dmg by Severian's
        //     declared weight pays the stripped Severian what his self term pays him. A self buff that
        //     leaked to teammates would pay more; one not priced like a buff would pay differently.
        //     The weight is read from the data, so tuning it (5 since 2026-11-17) cannot break this.
        const selfWeight = severian.mechanics.buffs.dmg.cases[0].value;
        const roxyPlus3 = { ...roxy, mechanics: { ...roxy.mechanics, buffs: { ...roxy.mechanics.buffs,
            dmg: (roxy.mechanics.buffs.dmg ?? 0) + selfWeight } } };
        const viaTeammate = run1([roxyPlus3, stripped, sunna]).l4raw - withRoxyBare.l4raw;
        const viaSelf = withRoxy.l4raw - withRoxyBare.l4raw;
        assert(viaSelf > 0 && Math.abs(viaSelf - viaTeammate) < 1e-9,
            `self term ${viaSelf.toFixed(4)} must equal a teammate's dmg:${selfWeight} into Severian, ${viaTeammate.toFixed(4)}`);

        // (5) It charges nothing: cohesion and the teamwork multiplier do not see it.
        assert(withRoxy.teamwork === withRoxyBare.teamwork,
            `the self buff must not move the teamwork multiplier: ${withRoxy.teamwork} vs ${withRoxyBare.teamwork}`);

        // (6) A spec the engine cannot price is refused, never silently scored as 0.
        const bogus = { ...severian, mechanics: { ...severian.mechanics, buffs: { cd: { target: 'bogus', value: 2 } } } };
        let threw = false;
        try { scoreTeamForBoss([roxy, bogus, sunna], NEUTRAL_BOSS); } catch { threw = true; }
        assert(threw, 'an unknown buff target must throw');
    });

    // TEST 37: lenient mode tolerates ONE missing reliable defensive assist, and no more. [LEN-02]
    run('TEST 37: lenient mode forgives one missing defensive assist; strict forgives none', () => {
        const withAssists = n => ({ ...NEUTRAL_BOSS, mechanics: { assists: n } });
        const rot = u => u.mechanics?.utility?.rotations === 'limited';
        const pool = allUnits.filter(u => !u.tags.includes('preview') && !rot(u));

        // A team holding exactly two defensive assists that is otherwise unremarkable.
        let team = null;
        search: for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) {
            const t = [pool[i], pool[j], pool[k]];
            if (t.filter(u => u.tags.includes('assist:defensive')).length !== 2) continue;
            if (scoreTeamForBoss(t, withAssists(2), {}) > 0 && scoreTeamForBoss(t, withAssists(3), {}) <= 0) { team = t; break search; }
        }
        assert(team, 'precondition: no team with exactly two reliable defensive assists found');
        const label = team.map(u => u.name).join(' / ');

        const strict = n => scoreTeamForBoss(team, withAssists(n), {});
        const lenient = n => scoreTeamForBoss(team, withAssists(n), { lenient: true });

        assert(strict(2) > 0, `${label}: meeting the requirement must score`);
        assert(strict(3) <= 0, `${label}: strict must reject one assist short`);
        assert(lenient(3) > 0, `${label}: lenient must score a team one assist short (2 of 3), got ${lenient(3)}`);
        // Two short can't be posed here: a demand caps at the rotation size (3). The bare team below pins it. [DEFA-01]

        // Requirement 1 -> 0 holds the same way: a team with no assist at all is one short.
        const bare = pool.filter(u => !u.tags.includes('assist:defensive'));
        let none = null;
        search: for (let i = 0; i < bare.length; i++) for (let j = i + 1; j < bare.length; j++) for (let k = j + 1; k < bare.length; k++) {
            const t = [bare[i], bare[j], bare[k]];
            if (scoreTeamForBoss(t, withAssists(0), {}) > 0) { none = t; break search; }
        }
        assert(none, 'precondition: no scorable team without defensive assists found');
        assert(scoreTeamForBoss(none, withAssists(1), {}) <= 0, 'strict must reject a team with no assist when one is required');
        assert(scoreTeamForBoss(none, withAssists(1), { lenient: true }) > 0, 'lenient must accept no assist when one is required');
        assert(scoreTeamForBoss(none, withAssists(2), { lenient: true }) <= 0, 'lenient must reject no assist when two are required');
    });

    // TEST 38: lenient mode prices a DPS the boss resists or is anti-typed against; strict disqualifies. [LEN-03]
    run('TEST 38: lenient mode penalises, not disqualifies, an anti-typed or resisted DPS', () => {
        const by = n => allUnits.find(u => u.name === n);
        const bossWith = mechanics => ({ ...NEUTRAL_BOSS, mechanics });
        const score = (names, boss, lenient) => scoreTeamForBoss(names.map(by), boss, { lenient });

        // Anti-type: Miyabi is an anomaly DPS, and Wandering Hunter is anti-anomaly. Players clear it on weakness alone.
        const miyabi = ['Miyabi', 'Yuzuha', 'Nicole'];
        const antiAnomaly = bossWith({ shill: { anomaly: -2 } });
        assert(score(miyabi, antiAnomaly, false) <= 0, 'strict must disqualify an anti-typed DPS');
        const lenientAnti = score(miyabi, antiAnomaly, true);
        assert(lenientAnti > 0, `lenient must score an anti-typed DPS, got ${lenientAnti}`);
        assert(lenientAnti < score(miyabi, bossWith({}), true),
            `the anti-type must still cost something in lenient mode: ${lenientAnti} vs ${score(miyabi, bossWith({}), true)}`);

        // Resistance: Ye Shunguang (physical) against a physical-resistant boss.
        const ysg = ['Ye Shunguang', 'Zhao', 'Sunna'];
        const resistsPhysical = bossWith({ resistances: ['physical'] });
        assert(score(ysg, resistsPhysical, false) <= 0, 'strict must disqualify a DPS whose element is resisted');
        const lenientResist = score(ysg, resistsPhysical, true);
        assert(lenientResist > 0, `lenient must score a resisted DPS, got ${lenientResist}`);
        assert(lenientResist < score(ysg, bossWith({}), true),
            'the resistance must still cost something in lenient mode');

    });

    // TEST 39: a lenient-scored team is never labelled better than OK, whatever it scores. [LEN-04]
    run('TEST 39: lenient results are capped at the OK label; strict and lower labels are untouched', () => {
        const team = ['Dialyn', 'Yixuan', 'Lucia'].map(n => allUnits.find(u => u.name === n));
        const label = (score, opts) => getStrengthRating(score, team, opts).label;

        // Strict: unchanged, all the way up.
        assert(label(500) === 'Great' || label(500) === 'Excellent', `a high strict score keeps its label, got ${label(500)}`);
        // Lenient: anything above OK is held at OK, including scores far past Excellent.
        for (const score of [200, 300, 330, 360, 500, 5000]) {
            assert(label(score, { lenient: true }) === 'OK', `lenient score ${score} must label OK, got ${label(score, { lenient: true })}`);
        }
        // Lenient never RAISES a label: scores already at or below OK stay where they are.
        assert(label(150, { lenient: true }) === label(150), 'a Tough score must stay Tough when lenient');
        assert(label(10, { lenient: true }) === 'Bad', 'a Bad score must stay Bad when lenient');
        // Unscorable outranks everything, lenient or not.
        assert(label(0, { lenient: true, unscorable: true }) === 'Abysmal', 'unscorable must label Abysmal');
    });

    // TEST 40: the picker's direct team check agrees with the team builder it stands in for.
    run('TEST 40: canFormTeam matches buildRosterTeams for one, two and three required agents, FLEX included', () => {
        const names = ['Promeia', 'Remielle', 'Velina', 'Dialyn', 'Ye Shunguang', 'Sunna', 'Zhao', 'Yixuan', 'Pan Yinhu', 'Lucia', 'Nicole', 'Anby'];
        const pool = names.map(n => allUnits.find(u => u.name === n));
        // Candidates the pool does not contain, so the check runs for "an agent I don't own".
        const outsiders = ['Burnice', 'Soldier 11', 'Miyabi', 'Ellen'].map(n => allUnits.find(u => u.name === n));
        const universal = ['Nicole'];

        let checked = 0;
        const compare = required => {
            const withRequired = [...pool, ...required.filter(r => !pool.includes(r))];
            const truth = Object.values(buildRosterTeams(withRequired, universal))
                .some(team => required.every(r => team.some(u => u.id === r.id)));
            const got = canFormTeam(required, pool, universal);
            assert(got === truth, `${required.map(u => u.name).join(' + ')}: canFormTeam=${got}, buildRosterTeams=${truth}`);
            checked++;
        };

        for (const o of outsiders) {
            compare([o]);
            for (const a of pool) {
                compare([a, o]);
                for (const b of pool) if (a.id < b.id) compare([a, b, o]);
            }
        }
        // Owned agents too, so the rule is checked on both sides of the flag.
        for (const a of pool) for (const b of pool) if (a.id < b.id) compare([a, b]);
        assert(checked > 300, `expected a real sweep, only checked ${checked}`);
    });

    // TEST 41: element variants (owner, 2026-11-19). Sacrifice Bringer is weak to `ice:frost`. Miyabi's
    // frost is a plain on-element match in the team factor plus a flat L3 premium; a plain-ice carry
    // against `ice:frost` is a full plain match with no premium. [ELEM-01] [WEAK-01]
    run('TEST 41: variant weakness: frost on ice:frost earns the flat premium; plain ice on ice:frost is a full plain match', () => {
        const traceOn = (spec, weaknesses) => {
            const parsed = scoreForTeamString(spec, allUnits);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to one team`);
            const boss = { ...NEUTRAL_BOSS, name: `weak:${weaknesses.join(',')}`,
                mechanics: { ...NEUTRAL_BOSS.mechanics, weaknesses } };
            const trace = {};
            const score = scoreTeamForBoss(parsed[0].team, boss, { trace });
            assert(score > 0, `${spec} vs [${weaknesses}] scored ${score} — pick a legal, viable team`);
            return trace;
        };
        const k = ELEMENT_MATCH_RATE, near = (a, b) => Math.abs(a - b) < 1e-9;
        // (a) Miyabi: the same plain factor on ice:frost and ice, -k off; the L3 premium on ice:frost only.
        const may = 'Miyabi/Astra/Yuzuha';
        const variant = traceOn(may, ['ice:frost']), plain = traceOn(may, ['ice']), off = traceOn(may, ['fire']);
        assert(near(variant.element, k) && near(plain.element, k) && near(off.element, -k),
            `Miyabi factor must be k / k / -k: ${variant.element} / ${plain.element} / ${off.element}`);
        assert(near(variant.l3 - plain.l3, VARIANT_WEAKNESS_PREMIUM),
            `Miyabi L3 on ice:frost must exceed plain ice by the premium (${VARIANT_WEAKNESS_PREMIUM}), got ${variant.l3 - plain.l3}`);
        // (b) A plain-ice carry: a full plain match on ice:frost and on ice, and no premium.
        const ellen = 'Ellen/Lycaon/Soukaku';
        const pFrost = traceOn(ellen, ['ice:frost']), pIce = traceOn(ellen, ['ice']);
        assert(near(pFrost.element, k) && near(pIce.element, k), `Ellen must be a full plain match on ice:frost (${pFrost.element}) and ice (${pIce.element})`);
        // Lycaon's stunner bonus is still partial on ice:frost, so Ellen's L3 can only drop there. [WEAK-01]
        assert(pFrost.l3 <= pIce.l3, `Ellen earns no premium on ice:frost: L3 ${pFrost.l3} vs ${pIce.l3}`);
    });

    // TEST 42: ceding the field cedes the primary role
    // A CONVENTIONAL team none of whose carries is on-field has no primary and drops to
    // unconventional-viable. Stunners (Nangong's pseudo-anomaly) and support-like units (Remielle,
    // Orphie) are never the carry; a totalize >= 2 carry is a primary off-field. [PIPE-04]
    run('TEST 42: a team with no on-field carry is not CONVENTIONAL; totalize >= 2 is exempt', () => {
        const CONVENTIONAL = 35, VIABLE = 0;   // STRUCTURE.CONVENTIONAL_BONUS / UNCONVENTIONAL_VIABLE
        const clone = (srcId, id, name, patch) => {
            const c = JSON.parse(JSON.stringify(allUnits.find(u => u.id === srcId)));
            c.id = id;
            c.name = name;
            return Object.assign(c, patch);
        };
        const traceOf = (spec, roster = allUnits) => {
            const parsed = scoreForTeamString(spec, roster);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to one team`);
            const trace = {};
            const score = scoreTeamForBoss(parsed[0].team, NEUTRAL_BOSS, { trace });
            assert(score > 0, `${spec} scored ${score} — pick a legal, viable team`);
            return trace;
        };

        // (a) No on-field carry: lone Vivian/Velina beside a pseudo-anomaly stunner, Burnice
        //     without Velina (off-field), and two off-field carries together.
        for (const spec of ['Nangong/Vivian/Sunna', 'Nangong/Velina/Sunna', 'Lighter/Burnice/Lucy',
                            'Velina/Vivian/Astra', 'Velina/Vivian/Nicole']) {
            const t = traceOf(spec);
            assert(!t.onFieldPrimary, `${spec}: expected no on-field primary`);
            assert(t.structure === VIABLE, `${spec}: structure ${t.structure}, expected ${VIABLE} (demoted)`);
        }

        // (b) Velina/Vivian/Remielle on its own: Remielle is off-field AND support-like, so she
        //     must not stand in as the primary.
        const vvr = traceOf('Velina/Vivian/Remielle');
        assert(!vvr.onFieldPrimary, 'Velina/Vivian/Remielle: Remielle must not count as an on-field primary');
        assert(vvr.structure !== CONVENTIONAL, `Velina/Vivian/Remielle: structure ${vvr.structure} must not be CONVENTIONAL`);

        // (c) Unaffected: Burnice resolves on-field beside Velina; Hugo is totalize 3.
        for (const spec of ['Burnice/Velina/Lucy', 'Dialyn/Hugo/Astra', 'Lycaon/Qingyi/Hugo']) {
            const t = traceOf(spec);
            assert(t.onFieldPrimary, `${spec}: expected an on-field primary`);
            assert(t.structure === CONVENTIONAL, `${spec}: structure ${t.structure}, expected ${CONVENTIONAL}`);
        }

        // (d) The threshold, not Hugo's identity: the same kit at totalize 1 is demoted.
        const weak = clone('hugo', 'totalize-one', 'TotalizeOne', {
            mechanics: { ...allUnits.find(u => u.id === 'hugo').mechanics, damage: { totalize: 1 } } });
        const t1 = traceOf('Dialyn/TotalizeOne/Astra', [...allUnits, weak]);
        assert(!t1.onFieldPrimary && t1.structure === VIABLE,
            `totalize-1 clone: onFieldPrimary ${t1.onFieldPrimary}, structure ${t1.structure} — expected demoted`);

        // (e) Attack is not excluded. Orphie is support-like, so Koleda/Orphie/Lucy has no primary
        //     (it already classifies wildly unconventional). An off-field Ellen proves the gate
        //     itself fires on the attacker branch; plain Ellen is the control.
        const kol = traceOf('Koleda/Orphie/Lucy');
        assert(!kol.onFieldPrimary, 'Koleda/Orphie/Lucy: Orphie must not count as an on-field primary');
        assert(kol.structure !== CONVENTIONAL, `Koleda/Orphie/Lucy: structure ${kol.structure} must not be CONVENTIONAL`);
        const offEllen = clone('ellen', 'offfield-ellen', 'OffFieldEllen', {
            mechanics: { ...allUnits.find(u => u.id === 'ellen').mechanics, onfield: false, pseudoRole: ['subdps'] } });
        const ctrl = traceOf('Lycaon/Ellen/Lucy');
        const off = traceOf('Lycaon/OffFieldEllen/Lucy', [...allUnits, offEllen]);
        assert(ctrl.onFieldPrimary && ctrl.structure === CONVENTIONAL,
            `Lycaon/Ellen/Lucy control: onFieldPrimary ${ctrl.onFieldPrimary}, structure ${ctrl.structure}`);
        assert(!off.onFieldPrimary && off.structure === VIABLE,
            `off-field Ellen: onFieldPrimary ${off.onFieldPrimary}, structure ${off.structure} — expected demoted`);
    });

    // TEST 43: qualified archetype declarations, and the idle pseudo-role cap they feed.
    // `rupture:!ice` avoids every rupture carry except an ice one; a variant counts as its base
    // element and can be negated on its own. An idle DPS pseudo-role caps cohesion only on a
    // NEUTRAL carry — intended needs no cap, avoided is charged flat by archetype fit. [ARCH-06]
    // [TWM-03]
    run('TEST 43: archetype qualifiers parse and match; an idle pseudo-role is capped only on a neutral carry', () => {
        const unit = name => {
            const u = allUnits.find(x => x.name === name);
            assert(u, `fixture assumption broken: ${name} not found`);
            return u;
        };

        // (a) Grammar: the accepted forms parse, malformed ones throw.
        for (const spec of ['rupture', 'rupture:ice', 'rupture:!ice', 'anomaly:ice:frost', 'anomaly:ice:!frost']) {
            parseArchetypeSpec(spec);
        }
        for (const spec of ['', 'dps', 'rupture:', 'rupture:icee', 'rupture:!ice:frost', 'anomaly:ice:fr-ost',
                            'anomaly:ice:frost:extra', 'rupture:!']) {
            let threw = false;
            try { parseArchetypeSpec(spec); } catch { threw = true; }
            assert(threw, `"${spec}" must be rejected`);
        }

        // (b) Matching against real carries.
        const cases = [
            ['rupture:!ice', 'rupture', 'Yidhari', false],
            ['rupture:!ice', 'rupture', 'Starlight Billy', true],
            ['rupture:ice', 'rupture', 'Yidhari', true],
            ['rupture', 'rupture', 'Yidhari', true],
            ['anomaly:ice:frost', 'anomaly', 'Miyabi', true],
            ['anomaly:ice:frost', 'anomaly', 'Promeia', false],
            ['anomaly:ice:!frost', 'anomaly', 'Miyabi', false],
            ['anomaly:ice:!frost', 'anomaly', 'Promeia', true],
            ['anomaly:!ice', 'anomaly', 'Miyabi', false],   // frost is ice
            ['rupture:!ice', 'anomaly', 'Miyabi', false],   // wrong archetype never matches
        ];
        for (const [spec, arch, name, want] of cases) {
            const got = archetypeSpecMatches(spec, [arch], unit(name));
            assert(got === want, `"${spec}" on ${name} [${arch}]: got ${got}, expected ${want}`);
        }

        // (c) Every declaration in the data parses, and every named variant exists on some unit —
        //     a typo like `anomaly:ice:forst` would otherwise just never match.
        const variants = new Set(allUnits.map(u => u.mechanics?.elementalVariant).filter(Boolean));
        for (const u of allUnits) {
            for (const spec of [...(u.mechanics?.archetypes?.intended ?? []), ...(u.mechanics?.archetypes?.avoid ?? [])]) {
                const p = parseArchetypeSpec(spec);
                assert(p.variant === null || variants.has(p.variant),
                    `${u.name}: "${spec}" names variant "${p.variant}", which no unit declares`);
            }
        }

        // (d) The cap, with base utilization 1.00 in every case so only the verdict decides.
        const CAP = 0.85;
        const buffTerm = (spec, name, roster = allUnits) => {
            const parsed = scoreForTeamString(spec, roster);
            assert(parsed.length === 1, `fixture ${spec} did not resolve to one team`);
            const trace = {};
            const score = scoreTeamForBoss(parsed[0].team, NEUTRAL_BOSS, { trace });
            assert(score > 0, `${spec} scored ${score} — pick a legal, viable team`);
            const term = trace.cohesionTerms.find(t => t.unit === name && t.kind === 'buffs');
            assert(term, `${spec}: no buffs term for ${name}`);
            return term.value;
        };
        const close = (a, b) => Math.abs(a - b) < 1e-9;
        // Neutral: Nangong behind an attacker, Soukaku behind ice Yidhari via `rupture:!ice`.
        for (const [spec, name] of [['Nangong/Pyrois/Sunna', 'Nangong'], ['Yidhari/Lucia/Soukaku', 'Soukaku']]) {
            const v = buffTerm(spec, name);
            assert(close(v, CAP * CAP), `${spec}: ${name} enters at ${v.toFixed(4)}, expected the cap squared`);
        }
        // Intended: Soukaku behind Ellen is doing her job; the Miyabi-only pseudo-role is irrelevant.
        const ellen = buffTerm('Ellen/Lycaon/Soukaku', 'Soukaku');
        assert(close(ellen, 1), `Ellen/Lycaon/Soukaku: Soukaku enters at ${ellen.toFixed(4)}, expected 1 (intended, no cap)`);
        // Avoided: the same Soukaku declaring plain `rupture` takes the flat -40, not the cap too.
        const sou = unit('Soukaku');
        const avoider = JSON.parse(JSON.stringify(sou));
        Object.assign(avoider, { id: 'soukaku-avoids-rupture', name: 'SoukakuAvoider' });
        avoider.mechanics.archetypes = { intended: ['attack', 'anomaly'], avoid: ['armorer', 'rupture'] };
        const avoided = buffTerm('Yidhari/Lucia/SoukakuAvoider', 'SoukakuAvoider', [...allUnits, avoider]);
        assert(close(avoided, 1), `avoided clone enters at ${avoided.toFixed(4)}, expected 1 (no cap — charged flat)`);
    });

    // TEST 44: anomaly crit lands on covered anomaly damage — luminize included — and nowhere else.
    // `buffs["anomaly-crit:<element>"]` is a crit property of anomaly DAMAGE, not a proc-damage
    // buff: it reaches Remielle's luminize when her morph is covered, never a teammate whose
    // anomalies are another element. The proc-damage key keeps [LUM-02]. [BUFF-10]
    run('TEST 44: anomaly crit reaches covered luminize, not other elements; proc damage never reaches lumen', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        const trace = (team) => {
            const real = console.log;
            const lines = [];
            console.log = (...a) => lines.push(a.join(' '));
            try { scoreTeamForBoss(team, boss, { debug: true }); }
            finally { console.log = real; }
            return lines;
        };
        const pairLines = (lines, from, to) => {
            const start = lines.findIndex(l => l.includes(`${from} → ${to}:`));
            if (start < 0) return [];
            const rest = lines.slice(start + 1);
            const end = rest.findIndex(l => /pair total|→ \w/.test(l) && !/→luminize/.test(l));
            return rest.slice(0, end < 0 ? 0 : end);
        };
        const morphOf = (lines) => /Remielle→(\w+)/.exec(lines.find(l => l.includes('Lumen morph')) ?? '')?.[1];

        const jane = find('Jane Doe');
        assert(jane.mechanics.buffs['anomaly-crit:physical'] > 0, 'fixture assumption: Jane carries anomaly-crit:physical');

        // (a) Beside Vivian, Jane's crit reaches Remielle on a physical morph and never Vivian (ether).
        const viv = trace([jane, find('Remielle'), find('Vivian')]);
        assert(!pairLines(viv, 'Jane Doe', 'Vivian').some(l => /anomaly-crit/.test(l)),
            "Jane's physical anomaly crit must not reach Vivian, whose anomalies are ether");
        const toRem = pairLines(viv, 'Jane Doe', 'Remielle').some(l => /anomaly-crit:physical→luminize/.test(l));
        assert(toRem === (morphOf(viv) === 'physical'),
            `Jane's crit must reach Remielle's luminize exactly when she morphs physical (morph ${morphOf(viv)}, reached ${toRem})`);

        // (b) The bare key covers every element, so Phoenix's reaches Remielle on any morph.
        const phx = trace([find('Phoenix'), find('Remielle'), find('Velina')]);
        assert(pairLines(phx, 'Phoenix', 'Remielle').some(l => /anomaly-crit→luminize/.test(l)),
            `Phoenix's anomaly crit must reach Remielle's luminize (morph ${morphOf(phx)})`);

        // (c) The same weight as a PROC-DAMAGE buff still never reaches lumen. [LUM-02]
        const procJane = structuredClone(jane);
        procJane.mechanics.buffs = { 'anomaly:physical': 3 };
        delete procJane.mechanics.scaling;
        const proc = trace([procJane, find('Remielle'), find('Vivian')]);
        assert(!pairLines(proc, 'Jane Doe', 'Remielle').some(l => /anomaly/.test(l)),
            'a proc-damage buff must never reach Remielle, whatever her morph');
    });

    // TEST 45: a plain attacker doing the conventional job is paid in proportion to tier.
    // Paid only on attacker + fit stunner + fit support, to a kit with no declared needs, no
    // team-scoped conditional damage, no totalize and no carry-only join. [COMP-01]
    run('TEST 45: conventional-fit credit — gates, need load, tier ladder, Orphie as the support', () => {
        const boss = withBosses(bosses, 'Neutral').find(Boolean);
        assert(boss, 'synthetic neutral boss not found');
        const find = (n) => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        };
        const plain = (name, patch = {}) => {
            const c = structuredClone(find('Nekomata'));
            c.id = name.toLowerCase();
            c.name = name;
            c.join = ['stun', 'support'];
            c.tier = patch.tier ?? 1;
            c.mechanics = { ...c.mechanics, ...(patch.mechanics || {}) };
            return c;
        };
        // The credit `carry` collects on this team, read off the debug trace (0 when absent).
        const credit = (team, carry) => {
            const real = console.log;
            const lines = [];
            console.log = (...a) => lines.push(a.join(' '));
            let score;
            try { score = scoreTeamForBoss(team, boss, { debug: true }); }
            finally { console.log = real; }
            const names = team.map(u => u.name).join('/');
            assert(score > 0, `${names} scored ${score} — the fixture must be viable for the trace to mean anything`);
            const line = lines.find(l => l.includes(`${carry} (conventional fit):`));
            return line ? Number(line.split(':').pop()) : 0;
        };
        const [norma, sunna, lucia, astra, ellen] = ['Norma', 'Sunna', 'Lucia', 'Astra', 'Ellen'].map(find);

        // (a) Paid on stunner + intended support.
        const p = plain('PlainAtk');
        const base = credit([norma, p, sunna], 'PlainAtk');
        assert(base > 0, `PlainAtk with Norma and Sunna: expected a credit, got ${base}`);

        // (b) Orphie resolves as the support, so the attack shape holds and the carry is paid.
        const orphie = credit([norma, p, find('Orphie')], 'PlainAtk');
        assert(Math.abs(orphie - base) < 0.05, `Norma/PlainAtk/Orphie: expected ${base} with Orphie as the support, got ${orphie}`);
        const sev = allUnits.find(u => u.name === 'Severian');
        if (sev) assert(credit([norma, sev, find('Orphie')], 'Severian') > 0, 'Norma/Severian/Orphie: Severian must collect the credit');

        // (c) Each gate withholds it: an avoided support, a second attacker, no stunner.
        assert(credit([norma, p, lucia], 'PlainAtk') === 0, 'Lucia avoids attack and must not qualify the team');
        assert(credit([norma, p, ellen], 'PlainAtk') === 0, 'a second attacker breaks the conventional shape');
        assert(credit([p, sunna, astra], 'PlainAtk') === 0, 'no stunner, no credit');

        // (d) Need load: a weight-1 appetite halves it, weight 2 removes it.
        const half = credit([norma, plain('NeedOne', { mechanics: { scaling: { chains: 1 } } }), sunna], 'NeedOne');
        const none = credit([norma, plain('NeedTwo', { mechanics: { scaling: { buffs: 2 } } }), sunna], 'NeedTwo');
        assert(Math.abs(half - base / 2) < 0.05, `weight-1 need: expected ${base / 2}, got ${half}`);
        assert(none === 0, `weight-2 need: expected 0, got ${none}`);

        // (e) A team-scoped conditional in `damage`, or totalize, is a hoop.
        const cond = plain('CondDmg', { mechanics: { damage: { 'ultimate:strong': { cases: [{ when: { countTag: 'wind', minCount: 2 }, value: 2 }, { value: 0 }] } } } });
        const tot = plain('TotalAtk', { mechanics: { damage: { totalize: 1 } } });
        assert(credit([norma, cond, sunna], 'CondDmg') === 0, 'a team-scoped conditional damage entry must withhold the credit');
        assert(credit([norma, tot, sunna], 'TotalAtk') === 0, 'a totalize carry must not collect the credit');

        // (f) A carry-only join is a hoop even when a pseudo-support makes the shape conventional.
        assert(credit([find('Trigger'), find('Cissia'), find('Seed')], 'Seed') === 0,
            'Seed mandates a second carry and must not collect the credit beside a support-resolved Cissia');

        // (g) The tier ladder: smaller at T2.5, gone at T3.
        const t25 = credit([norma, plain('TierTwoFive', { tier: 2.5 }), sunna], 'TierTwoFive');
        const t3 = credit([norma, plain('TierThree', { tier: 3 }), sunna], 'TierThree');
        assert(t25 > 0 && t25 < base, `T2.5: expected a credit between 0 and the T1 value ${base}, got ${t25}`);
        assert(t3 === 0, `T3: expected 0, got ${t3}`);
    });

    // Debug lines from one scoring pass on a synthetic boss, for TESTs 46 and 47.
    const bossProbe = (names, mechanics) => {
        const team = names.map(n => {
            const u = allUnits.find(x => x.name === n);
            assert(u, `fixture unit ${n} not found`);
            return u;
        });
        const boss = { ...NEUTRAL_BOSS, mechanics: { ...NEUTRAL_BOSS.mechanics, ...mechanics } };
        const real = console.log;
        const lines = [];
        console.log = (...a) => lines.push(a.join(' '));
        let score;
        try { score = scoreTeamForBoss(team, boss, { debug: true }); }
        finally { console.log = real; }
        assert(score > 0, `${names.join('/')} scored ${score} — the fixture must be viable for the trace to mean anything`);
        return lines;
    };

    // TEST 46: a boss buildup debuff charges proccing anomaly carries for what teammates leave
    // unoffset, and leaves a kit-applied proc surplus alone. [WEAK-03]
    run('TEST 46: buildup debuff — charged to proccing anomaly carries, offset by buffs; proc surplus untouched', () => {
        const debuff = { debuffs: { buildup: 6 } };
        const charge = (names, carry) => {
            const line = bossProbe(names, debuff).find(l => l.includes(`Boss buildup debuff: ${carry} `));
            return line ? Number(line.split('→ -').pop()) : 0;
        };

        // (a) Charged on the shortfall; the carry's teammates offset it.
        assert(charge(['Miyabi', 'Yuzuha', 'Nicole'], 'Miyabi') === 48, 'Miyabi beside Yuzuha alone: shortfall 3 must cost 48');
        assert(charge(['Nangong', 'Miyabi', 'Yuzuha'], 'Miyabi') === 0, 'Nangong 3 + Yuzuha 3 must fully offset the debuff');
        // (b) Not charged: a pseudo-anomaly stunner, lumen, or an attacker.
        assert(charge(['Nangong', 'Miyabi', 'Yuzuha'], 'Nangong') === 0, 'Nangong is a pseudo-anomaly stunner, not a carry');
        assert(charge(['Promeia', 'Remielle', 'Velina'], 'Remielle') === 0, 'Remielle procs nothing and must not be charged');
        assert(charge(['Promeia', 'Remielle', 'Velina'], 'Promeia') === 48, 'Remielle and Velina must leave Promeia a shortfall of 3: expected 48');
        assert(charge(['Promeia', 'Remielle', 'Velina'], 'Velina') === 64, "Velina's own buildup buff must not offset her own charge");
        assert(!bossProbe(['Norma', 'Hugo', 'Sunna'], debuff).some(l => l.includes('Boss buildup debuff')),
            'an attack team must not be charged');

        // (c) Roxy's wind surplus is kit-applied, not buildup-driven, so the debuff leaves it whole
        // (owner, 2026-11-18).
        const windSupply = (names, mechanics) => {
            const line = bossProbe(names, mechanics).find(l => l.includes('Anomaly(wind): Sigrid'));
            return line ? Number(/\(([\d.]+) anomaly source/.exec(line)[1]) : 0;
        };
        const open = windSupply(['Roxy', 'Sigrid', 'Sunna'], {});
        assert(open > 0, `Roxy must supply wind procs to Sigrid on a neutral boss, got ${open}`);
        assert(windSupply(['Roxy', 'Sigrid', 'Sunna'], debuff) === open,
            `the buildup debuff must not cut Roxy's wind procs: expected ${open}, got ${windSupply(['Roxy', 'Sigrid', 'Sunna'], debuff)}`);

        // (d) Severian's wind condition reads tags, so Roxy still counts as his wind teammate.
        const sevExposure = mechanics => bossProbe(['Roxy', 'Severian', 'Sunna'], mechanics)
            .find(l => l.includes('Boss weak(cd): Severian'));
        assert(sevExposure({ weak: ['cd'], ...debuff }) === sevExposure({ weak: ['cd'] }),
            "the buildup debuff must not change Severian's crit exposure beside his wind teammate");
    });

    // TEST 47: a crit-damage weakness pays every damage dealer by crit exposure. [WEAK-02]
    run('TEST 47: crit-damage weakness — exposure by role, declared cd, sub-DPS share, active self cd', () => {
        const weak = { weak: ['cd'] };
        const exposure = (names, unit) => {
            const line = bossProbe(names, weak).find(l => l.includes(`Boss weak(cd): ${unit} `));
            return line ? Number(/exposure=([\d.]+)/.exec(line)[1]) : 0;
        };
        const attacker = exposure(['Norma', 'Hugo', 'Sunna'], 'Hugo');
        assert(attacker === 1, `an attacker reads 1.0, got ${attacker}`);
        assert(exposure(['Miyabi', 'Yuzuha', 'Nicole'], 'Miyabi') === 1.5 * attacker, 'Miyabi (scaling.cd 3) must read 1.5x an attacker');
        assert(exposure(['Nangong', 'Miyabi', 'Yuzuha'], 'Nangong') === 0.3, 'an anomaly agent without declared cd reads 0.3');
        assert(exposure(['Roxy', 'Claret', 'Nicole'], 'Claret') === 0, 'an armorer reads 0');
        assert(exposure(['Norma', 'Hugo', 'Sunna'], 'Norma') === 0.3, 'a sub-DPS stunner reads 0.5 x 0.6');
        assert(!bossProbe(['Norma', 'Hugo', 'Sunna'], weak).some(l => l.includes('Boss weak(cd): Sunna')),
            'a support is not a damage dealer');
        // Severian's wind-teammate bonus is generic DMG, not crit damage, so it never raises his exposure.
        assert(exposure(['Roxy', 'Severian', 'Sunna'], 'Severian') === 1, 'Severian beside a wind teammate reads 1.0 (his bonus is DMG)');
        assert(exposure(['Norma', 'Severian', 'Sunna'], 'Severian') === 1, 'Severian without a wind teammate reads 1.0');
        // A second stunner shares the field time the first covers: Roxy beside Norma is cut to
        // the falloff, while a lone stunner and a non-stunner keep full exposure.
        const lone = exposure(['Roxy', 'Severian', 'Sunna'], 'Roxy');
        const second = exposure(['Norma', 'Roxy', 'Hugo'], 'Roxy');
        assert(second > 0 && second < lone / 2, `Roxy as a second stunner must be cut well below ${lone}, got ${second}`);
        assert(exposure(['Norma', 'Roxy', 'Hugo'], 'Norma') === lone, 'the first stunner keeps full exposure');
        assert(exposure(['Norma', 'Roxy', 'Hugo'], 'Hugo') === attacker, 'the carry is not part of the stunner falloff');
    });

    // TEST 48: Koleda's chain buff reaches a sub-DPS stunner at the sub-DPS share, not as a
    // carry. Norma against a copy of herself retagged as a plain attacker. [BUFF-11]
    run('TEST 48: chain buff into a sub-DPS stunner is paid at the sub-DPS share', () => {
        const find = n => { const u = allUnits.find(x => x.name === n); assert(u, `fixture unit ${n} not found`); return u; };
        const [koleda, norma, sunna] = ['Koleda', 'Norma', 'Sunna'].map(find);
        const asCarry = structuredClone(norma);
        asCarry.id = 'norma-carry';
        asCarry.name = 'NormaCarry';
        asCarry.tags = ['attack', 'fire', 'assist:defensive'];
        asCarry.join = ['stun', 'support'];
        asCarry.mechanics = { ...asCarry.mechanics, pseudoRole: undefined };
        const chainBuff = (team, consumer) => {
            const real = console.log;
            const lines = [];
            console.log = (...a) => lines.push(a.join(' '));
            try { scoreTeamForBoss(team, NEUTRAL_BOSS, { debug: true }); }
            finally { console.log = real; }
            const start = lines.findIndex(l => l.trim() === `Koleda → ${consumer}:`);
            assert(start >= 0, `no Koleda → ${consumer} pair in the trace`);
            const end = lines.findIndex((l, i) => i > start && l.includes('pair total'));
            const line = lines.slice(start, end).find(l => l.includes('chain-buff:'));
            return line ? Number(line.split(':').pop()) : 0;
        };
        const full = chainBuff([koleda, asCarry, sunna], 'NormaCarry');
        const sub = chainBuff([koleda, norma, find('Hugo')], 'Norma');
        assert(full > 0, `a carry with Norma's chains must take Koleda's chain buff, got ${full}`);
        // Both values are read from a trace printed to 0.1, so the tolerance covers two roundings.
        assert(Math.abs(sub - full * 0.6) < 0.11, `Norma as a sub-DPS stunner must take 0.6 of ${full}, got ${sub}`);
    });

    // Shared by TESTs 49-50: debug lines from one scored team, and synthetic clones.
    const traceLines = (team, boss) => {
        const real = console.log;
        const lines = [];
        console.log = (...a) => lines.push(a.join(' '));
        try { scoreTeamForBoss(team, boss, { debug: true }); }
        finally { console.log = real; }
        return lines;
    };
    const unitNamed = n => { const u = allUnits.find(x => x.name === n); assert(u, `fixture unit ${n} not found`); return u; };
    const cloneAs = (name, suffix, mechanics) => {
        const c = structuredClone(unitNamed(name));
        c.id = `${c.id}-${suffix}`;
        c.name = `${c.name}${suffix}`;
        c.mechanics = { ...c.mechanics, ...mechanics };
        return c;
    };

    // TEST 49: Counter Assist is an armorer default plus an explicit override, and the control
    // bonus falls off per counter-assister regardless of team order. [CTR-01] [CTR-02]
    run('TEST 49: counter assist — armorer default, explicit opt-in/out, order-independent falloff', () => {
        const controlBoss = { ...NEUTRAL_BOSS, mechanics: { ...(NEUTRAL_BOSS.mechanics || {}), control: 1 } };
        const intercept = team => traceLines(team, controlBoss)
            .filter(l => l.includes('quicktime intercept'))
            .reduce((sum, l) => sum + Number(/→ \+(\d+)/.exec(l)[1]), 0);
        const [claret, roxy, nicole] = ['Claret', 'Roxy', 'Nicole'].map(unitNamed);
        const nicoleCA = cloneAs('Nicole', 'CA', { counterAssist: true });
        const claretNoCA = cloneAs('Claret', 'NoCA', { counterAssist: false });

        assert(hasCounterAssist(claret) && !hasCounterAssist(nicole), 'armorers have it by default; a support does not');
        assert(hasCounterAssist(nicoleCA) && !hasCounterAssist(claretNoCA), 'an explicit flag overrides the role default both ways');
        assert(intercept([claret, roxy, nicole]) === 17, 'one counter-assister earns the full 17');
        assert(intercept([claretNoCA, roxy, nicole]) === 0, 'an opted-out armorer earns nothing');
        const both = intercept([claret, roxy, nicoleCA]);
        assert(both === 17 + 4, `a second counter-assister earns 25%, got ${both - 17}`);
        assert(intercept([nicoleCA, roxy, claret]) === both, 'the total does not depend on team order');
    });

    // TEST 50: `scaling.maim` is paid per TEAMMATE armorer, never by the consumer's own Maim. [SCAL-05]
    run('TEST 50: scaling.maim — fed by teammate armorers only', () => {
        const fed = (team, name) => {
            const line = traceLines(team, NEUTRAL_BOSS).find(l => l.includes(`Maim-fed: ${name} `));
            return line ? Number(/\+(\d+)/.exec(line)[1]) : 0;
        };
        const [claret, roxy, hugo, norma] = ['Claret', 'Roxy', 'Hugo', 'Norma'].map(unitNamed);
        const nicoleFed = cloneAs('Nicole', 'Fed', { scaling: { maim: 1 } });
        const claretFed = cloneAs('Claret', 'Fed', { scaling: { maim: 1 } });
        const claretTwin = cloneAs('Claret', 'Twin', {});

        assert(fed([claret, roxy, nicoleFed], 'NicoleFed') === 4, 'one teammate armorer pays 4 per point of need');
        assert(fed([hugo, norma, nicoleFed], 'NicoleFed') === 0, 'no armorer teammate, nothing to feed on');
        assert(fed([claretFed, roxy, nicoleFed], 'ClaretFed') === 0, "an armorer's own Maim does not feed her");
        assert(fed([claretFed, claretTwin, roxy], 'ClaretFed') === 4, 'a second armorer feeds her');
    });

    // TEST 51: a DEF buff is a primary armorer lever, max'd per supplier with CR and Laceration. [ARM-03]
    run('TEST 51: armorer lever supply counts DEF buffs', () => {
        const supply = team => {
            const line = traceLines(team, NEUTRAL_BOSS).find(l => l.includes('Claret armorer levers'));
            return Number(/supply ([\d.]+)/.exec(line)[1]);
        };
        const [claret, norma] = ['Claret', 'Norma'].map(unitNamed);
        const asSupport = (suffix, buffs) => cloneAs('Rina', suffix, { buffs, debuffs: {} });

        assert(supply([norma, claret, asSupport('None', {})]) === 0, 'baseline: neither Norma nor a bare support supplies a lever');
        assert(supply([norma, claret, asSupport('Def', { def: 2 })]) === 2, 'DEF 2 supplies 2 at full (primary) value');
        assert(supply([norma, claret, asSupport('Both', { def: 3, cr: 2 })]) === 3, "one supplier's DEF and CR are max'd, not summed");
    });

    // TEST 52: limited units sit out the assist rotation; it needs min(R, rotation) defensive assists. [DEFA-01]
    run('TEST 52: defensive-assist rotation excludes limited units from requirement and count', () => {
        const bossWith = (assists, chainParry = false) =>
            ({ ...NEUTRAL_BOSS, mechanics: chainParry ? { assists, chainParry } : { assists } });
        const passes = (names, assists, chainParry) => {
            const team = names.map(unitNamed);
            assert(scoreTeamForBoss(team, bossWith(0), {}) > 0, `precondition: ${names.join('/')} must score with no assist demand`);
            return scoreTeamForBoss(team, bossWith(assists, chainParry), {}) > 0;
        };
        const limited = u => u.mechanics?.utility?.rotations === 'limited';
        const def = u => u.tags.includes('assist:defensive');
        const [grace, velina, remielle, robin, astra, koleda, evelyn, alice] =
            ['Grace', 'Velina', 'Remielle', 'Robin', 'Astra', 'Koleda', 'Evelyn', 'Alice'].map(unitNamed);
        assert(limited(remielle) && def(remielle) && limited(robin) && def(robin), 'precondition: Remielle and Robin are defensive and limited');
        assert(limited(astra) && !def(astra), 'precondition: Astra is evasive and limited');
        assert(!def(grace) && !limited(grace) && def(velina) && def(koleda) && def(evelyn) && def(alice), 'precondition: Grace evasive; Velina, Koleda, Evelyn, Alice defensive');

        // (a) A defensive limited unit sitting out is not counted: Grace + Velina cannot chain three.
        assert(!passes(['Grace', 'Velina', 'Remielle'], 3), 'Grace/Velina/Remielle must fail 3 assists');
        assert(!passes(['Grace', 'Velina', 'Robin'], 3), 'Grace/Velina/Robin must fail 3 assists');
        // (b) Astra's two-unit rotation of defensive assists covers three.
        assert(passes(['Koleda', 'Evelyn', 'Astra'], 3), 'Koleda/Evelyn/Astra must pass 3 assists');
        // (c) Two defensive units cover three beside Remielle; under chain parry she is back in and counts.
        assert(passes(['Alice', 'Velina', 'Remielle'], 3), 'Alice/Velina/Remielle must pass 3 assists');
        assert(passes(['Alice', 'Velina', 'Remielle'], 3, true), 'Alice/Velina/Remielle must pass 3 assists with chain parry');
        assert(!passes(['Grace', 'Velina', 'Remielle'], 3, true), 'Grace/Velina/Remielle must fail 3 chain-parry assists (2 of 3)');
        // (d) The two-unit rotation alternates, so even two assists need both units defensive.
        assert(!passes(['Grace', 'Velina', 'Astra'], 2), 'Grace/Velina/Astra must fail 2 assists');
        assert(passes(['Koleda', 'Evelyn', 'Astra'], 2), 'Koleda/Evelyn/Astra must pass 2 assists');
        // (e) A rotation of one needs that one unit defensive, whatever the boss asks.
        assert(passes(['Remielle', 'Robin', 'Velina'], 3), 'Remielle/Robin/Velina must pass 3 assists');
        assert(!passes(['Remielle', 'Robin', 'Grace'], 2), 'Remielle/Robin/Grace must fail 2 assists');
    });

    // TEST 53: `minRank`, `othersReact`, and what a `codependent` value means. [PRED-04] [CODEP-04]
    run('TEST 53: minRank and othersReact predicates; codependent value forms', () => {
        const [rem, piper, aria, velina, alice, jane] =
            ['Remielle', 'Piper', 'Aria', 'Velina', 'Alice', 'Jane Doe'].map(unitNamed);
        const at = (when, team) => evaluatePredicate(when, { team, self: rem });

        // (a) minRank: Piper (A) counts toward three anomaly bodies under `A`, not under `S`.
        const withPiper = [rem, aria, piper];
        assert(at({ countTag: 'anomaly', minCount: 3 }, withPiper), 'plain countTag counts Piper');
        assert(at({ countTag: 'anomaly', minCount: 3, minRank: 'A' }, withPiper), 'minRank A counts Piper');
        assert(!at({ countTag: 'anomaly', minCount: 3, minRank: 'S' }, withPiper), 'minRank S does not count Piper');
        assert(at({ countTag: 'anomaly', minCount: 3, minRank: 'S' }, [rem, aria, jane]), 'minRank S counts three S-ranks');

        // (b) othersReact counts wind; othersDisorder does not. Same element never reacts.
        assert(at({ othersReact: true }, [rem, velina, aria]), 'Velina (wind) + Aria react');
        assert(!at({ othersDisorder: true }, [rem, velina, aria]), 'Velina + Aria do not disorder');
        assert(!at({ othersReact: true }, [rem, alice, jane]), 'Alice + Jane (both physical) do not react');

        // (c) Value forms: absent/null/false are not codependent; 0 is.
        const withValue = v => ({ mechanics: { scaling: v === undefined ? {} : { codependent: v } } });
        for (const v of [undefined, null, false]) assert(!isCodependent(withValue(v)), `${v} is not codependent`);
        for (const v of [0, 3, { cases: [{ value: 3 }] }]) assert(isCodependent(withValue(v)), `${JSON.stringify(v)} is codependent`);

        // (d) `true` would read as level 1 (Low), so the data never uses it.
        const literalTrue = allUnits.filter(u => u.mechanics?.scaling?.codependent === true).map(u => u.name);
        assert(literalTrue.length === 0, `codependent: true reads as a Low ceiling — use 3: ${literalTrue.join(', ')}`);
    });

    // TEST 54: two armorers — no-stunner tier, one Maim pool, and the secondary paid as sub-DPS.
    // Synthetic: a lower-tier Claret clone is the secondary armorer. [ARM-04] [ARM-05] [ARM-06]
    run('TEST 54: double armorer — no-stunner tier, shared Maim, secondary at sub-DPS share', () => {
        const structureOf = team => {
            const trace = {};
            scoreTeamForBoss(team, NEUTRAL_BOSS, { trace });
            return trace.structure;
        };
        const [claret, roxy, nicole] = ['Claret', 'Roxy', 'Nicole'].map(unitNamed);
        const low = { ...cloneAs('Claret', 'Low', {}), tier: 1 };
        const stunless = cloneAs('Claret', 'Stunless', { utility: { ...(claret.mechanics?.utility || {}), stunless: true } });

        const plain = structureOf([claret, low, nicole]);
        assert(plain === -4, `two armorers + support with no stunner must classify NO_STUN_ARMORER (-4), got ${plain}`);
        const exempt = structureOf([stunless, low, nicole]);
        assert(exempt === 35, `a stunless armorer exempts the team, so it must classify CONVENTIONAL (35), got ${exempt}`);

        const lines = traceLines([claret, low, roxy], NEUTRAL_BOSS);
        const maim = name => Number(/\+([\d.]+)/.exec(lines.find(l => l.includes(`Maim: ${name} `)))[1]);
        assert(maim('Claret') === 36, `the primary armorer detonates the full pool (24 + 6 x 2 builders), got ${maim('Claret')}`);
        assert(maim('ClaretLow') === 0, `the secondary armorer adds no Maim from the shared pool, got ${maim('ClaretLow')}`);
        assert(lines.some(l => l.includes('ClaretLow secondary armorer → ×0.6')),
            'the secondary armorer takes teammate pay at the 0.6 sub-DPS share');
        assert(!lines.some(l => l.includes('Claret secondary armorer')), 'the primary armorer is paid in full');
    });

    // TEST 55: `tag` reads the recipient's NATIVE tags, so a pseudo-role never qualifies. [PRED-05]
    run('TEST 55: tag predicate — native class only, recipient-scoped', () => {
        const spec = { cases: [{ when: { tag: 'stun' }, value: 2 }, { value: 0 }] };
        const [norma, nangong, caesar, claret] = ['Norma', 'Nangong', 'Caesar', 'Claret'].map(unitNamed);
        const at = consumer => resolveConditionalValue(spec, { team: [claret, consumer], self: claret, consumer });

        assert(getEffectiveRoles(caesar).includes('stun'), 'fixture: Caesar must carry an effective stun role');
        assert(at(norma) === 2 && at(nangong) === 2, 'native stunners receive it');
        assert(at(caesar) === 0, 'a stun pseudo-role does not');
        assert(resolveConditionalValue(spec, { team: [claret], self: claret, consumer: null }) === 0,
            'with no consumer it falls through to the default');
    });

    // TEST 56: a DPS supplier's buff utilisation (gated by scaling.buffs) and the disorder-buff
    // scale on the implicit disorder bonus. [COH-05] [ANOM-02]
    run('TEST 56: DPS buff utilisation by scaling.buffs weight; disorder buffs scale implicit disorder', () => {
        const at = (spec, re) => {
            const team = scoreForTeamString(spec, allUnits, { preview: true })[0].team;
            const line = traceLines(team, NEUTRAL_BOSS).find(l => re.test(l));
            assert(line, `${spec}: no trace line matching ${re}`);
            return line;
        };
        const util = (spec, name) => Number(/util ([\d.]+)/.exec(at(spec, new RegExp(`${name} buffs: util`)))[1]);
        const scale = (spec, name) => Number(/disorder buff x([\d.]+)/.exec(at(spec, new RegExp(`Implicit disorder: ${name} `)))[1]);

        // (a) Below weight 3, a support teammate does not dilute a buff that lands on the carry.
        assert(util('Miyabi/Yanagi/Yuzuha', 'Yanagi') === 1, 'Yanagi (weight 1): her disorder buff lands fully on Miyabi');
        assert(util('Velina/Yanagi/Yuzuha', 'Yanagi') < 1, 'Yanagi: no damage dealer beside Velina can use it');
        assert(util('Kafka/Remielle/Yuzuha', 'Kafka') < 1, 'Kafka: lumen procs nothing, so Remielle cannot use a disorder buff [BUFF-12]');
        assert(util('Kafka/Remielle/Vivian', 'Kafka') === 1, 'Kafka: Vivian beside Remielle still uses it');
        // (b) At weight 3 every teammate counts: SAnby still wants an aftershock support.
        assert(util('SAnby/Trigger/Astra', 'SAnby') < util('SAnby/Trigger/Orphie', 'SAnby'),
            'SAnby (weight 3): a non-aftershock support still drags her utilisation');
        // (c) A disorder-damage buff on the team scales a disorder participant's bonus.
        assert(scale('Kafka/Vivian/Yuzuha', 'Vivian') > scale('Kafka/Vivian/Astra', 'Vivian'),
            "Yuzuha's disorder buff raises Vivian's implicit disorder over Astra's none");
        // (d) A weight-1 damage tag is a third of a recipient: Ju Fufu's aftershock beside Orphie's
        // full one reads (1 + 1/3) / 2, so SAnby sits at 0.65 + 0.35 x 2/3. [BUFF-14]
        const sanbyJf = Number(/→ ([\d.]+)/.exec(at('Ju Fufu/SAnby/Orphie', /SAnby buffs: util/))[1]);
        assert(Math.abs(sanbyJf - (0.65 + 0.35 * 2 / 3)) < 0.002,
            `SAnby beside Ju Fufu (aftershock 1) and Orphie: want util 0.883, got ${sanbyJf}`);
    });

    // TEST 57: the team element factor — the carry sets +-k; a native sub-DPS adds k/2 on-element, a
    // pseudo-DPS or borrowed (lumen) element half that; nothing when merely not weak; k/2 off when a
    // sub-DPS's element is resisted; sub-DPS together move it at most k/2; team order does not matter.
    // (owner, 2026-11-19) [ELEM-01]
    run('TEST 57: element factor — carry sets the rate, sub-DPS add or take a share; order-free', () => {
        const boss = (weaknesses, resistances = []) =>
            ({ ...NEUTRAL_BOSS, mechanics: { ...(NEUTRAL_BOSS.mechanics || {}), weaknesses, resistances } });
        const factor = (names, b) => {
            const trace = {};
            scoreTeamForBoss(names.map(unitNamed), b, { trace });
            return trace.element;
        };
        const k = ELEMENT_MATCH_RATE, near = (a, b) => Math.abs(a - b) < 1e-9;
        for (const order of [['Nangong', 'Miyabi', 'Sunna'], ['Miyabi', 'Nangong', 'Sunna']]) {
            // (a) Miyabi on, the pseudo-DPS Nangong merely not weak: the carry alone.
            assert(near(factor(order, boss(['ice'])), k), `${order.join('/')} on ice: want ${k}, got ${factor(order, boss(['ice']))}`);
            // (b) Miyabi off, the pseudo-DPS Nangong on: -k + k/4.
            assert(near(factor(order, boss(['ether'])), -0.75 * k), `${order.join('/')} on ether: want ${-0.75 * k}, got ${factor(order, boss(['ether']))}`);
            // (c) Both on: k + k/4.
            assert(near(factor(order, boss(['ice', 'ether'])), 1.25 * k), `${order.join('/')} on ice/ether: want ${1.25 * k}`);
        }
        for (const order of [['Dialyn', 'Cissia', 'Seed'], ['Dialyn', 'Seed', 'Cissia']]) {
            // (d) Seed and her sub-DPS Cissia both on: two dealers on the weakness beat one.
            assert(near(factor(order, boss(['electric', 'fire'])), 1.5 * k), `${order.join('/')} on electric: want ${1.5 * k}`);
            // (e) Both off: only Seed is charged.
            assert(near(factor(order, boss(['fire'])), -k), `${order.join('/')} on fire: want ${-k}, got ${factor(order, boss(['fire']))}`);
        }
        // (f) SAnby on, her sub-DPS Orphie's fire resisted (the Typhon shape): k - k/2.
        assert(near(factor(['Trigger', 'Orphie', 'SAnby'], boss(['electric'], ['fire'])), k / 2),
            `Trigger/Orphie/SAnby on electric, fire resisted: want ${k / 2}, got ${factor(['Trigger', 'Orphie', 'SAnby'], boss(['electric'], ['fire']))}`);
        // (g) Wind vortex: on a wind-weak boss an off-element anomaly carry beside a wind anomaly unit is
        // not charged, and earns nothing: Aria 0, Velina k/2. [ELEM-02]
        assert(near(factor(['Aria', 'Velina', 'Yuzuha'], boss(['wind'])), k / 2),
            `Aria/Velina/Yuzuha on wind: want ${k / 2}, got ${factor(['Aria', 'Velina', 'Yuzuha'], boss(['wind']))}`);
        // (h) The same carry with no wind anomaly unit is charged as usual.
        assert(near(factor(['Aria', 'Vivian', 'Yuzuha'], boss(['wind'])), -k),
            `Aria/Vivian/Yuzuha on wind: want ${-k}, got ${factor(['Aria', 'Vivian', 'Yuzuha'], boss(['wind']))}`);
        // (i) An on-element carry beside Velina keeps its credit (Yanagi on electric/wind): k + k/2.
        assert(near(factor(['Yanagi', 'Velina', 'Yuzuha'], boss(['electric', 'wind'])), 1.5 * k),
            `Yanagi/Velina/Yuzuha on electric/wind: want ${1.5 * k}, got ${factor(['Yanagi', 'Velina', 'Yuzuha'], boss(['electric', 'wind']))}`);
    });

    // TEST 58: a `rotations: "selfish"` unit takes every assist in the chain, so only ITS assist
    // type counts — the teammates' never do. [DEFA-02]
    run('TEST 58: selfish rotation — the selfish unit\'s own assist type decides the whole chain', () => {
        const kusa = bosses.find(b => b.id === 'kusa');
        assert(kusa && kusa.mechanics.assists === 3 && kusa.mechanics.chainParry === true, 'fixture: Kusarikku asks 3 assists with chain parry');
        // Synthetic: a unit re-tagged to the given assist type, and optionally re-ruled on rotations.
        const variant = (name, suffix, assist, rotations) => {
            const c = structuredClone(unitNamed(name));
            c.id = `${c.id}-${suffix}`; c.name = `${c.name}${suffix}`;
            c.tags = c.tags.filter(t => !t.startsWith('assist:')).concat(`assist:${assist}`);
            const { rotations: _drop, ...utility } = c.mechanics.utility ?? {};
            c.mechanics.utility = rotations ? { ...utility, rotations } : utility;
            return c;
        };
        const sun = unitNamed('Sunbringer');
        assert(sun.mechanics.utility?.rotations === 'selfish' && sun.tags.includes('assist:defensive'),
            'fixture: Sunbringer is a defensive-assist selfish unit');
        const roxyEv = variant('Roxy', 'Ev', 'evasive'), claretEv = variant('Claret', 'Ev', 'evasive');

        // (a) Two evasive teammates still meet a 3-assist chain-parry boss beside her.
        assert(scoreTeamForBoss([roxyEv, sun, claretEv], kusa, {}) > 0, 'Sunbringer covers all three assists, chain parry included');
        // (b) The rotation is what carries it: without `selfish` the same team is disqualified.
        const sunPlain = variant('Sunbringer', 'Plain', 'defensive');
        assert(scoreTeamForBoss([roxyEv, sunPlain, claretEv], kusa, {}) <= 0, 'without selfish, 1 of 3 defensive is disqualified');
        // (c) A selfish EVASIVE unit leaves the team with zero defensive assists, whatever the teammates bring.
        const twoAssists = { ...kusa, mechanics: { ...kusa.mechanics, assists: 2 } };
        const roxy = unitNamed('Roxy'), nicole = unitNamed('Nicole');
        const sunEvSelfish = variant('Sunbringer', 'EvSelfish', 'evasive', 'selfish');
        const sunEvPlain = variant('Sunbringer', 'EvPlain', 'evasive');
        assert(scoreTeamForBoss([roxy, sunEvPlain, nicole], twoAssists, {}) > 0, 'control: Roxy and Nicole meet 2 assists on their own');
        assert(scoreTeamForBoss([roxy, sunEvSelfish, nicole], twoAssists, {}) <= 0,
            'a selfish evasive unit takes every assist, so two defensive teammates count for nothing');
    });

    // TEST 59: an ultimate-damage buff (`buffs.ultimates`) is priced by the consumer's ultimate
    // frequency, not its size, at a share set by the part it plays, and is never read as an
    // ultimate provision. [BUFF-13] A chain-damage buff pays by percentage. [BUFF-03]
    // The suppliers are synthetic copies of Ju Fufu with pinned weights, so a roster change cannot break the rule.
    run('TEST 59: ultimate-damage buff — worth, double factor, role shares, not a provision', () => {
        const buffer = (name, buffs) => {
            const u = structuredClone(unitNamed('Ju Fufu'));
            return { ...u, id: name.toLowerCase().replace(/\W+/g, '-'), name, mechanics: { ...u.mechanics, buffs, utility: { ultimates: 1 } } };
        };
        const B1 = buffer('Test Buffer', { ultimates: 2, chains: 1 });
        const B3 = buffer('Test Buffer Chains 3', { chains: 3 });
        const resolve = n => (typeof n === 'string' ? unitNamed(n) : n);
        const pair = (members, to, key, from = B1.name) => {
            const lines = traceLines(members.map(resolve), NEUTRAL_BOSS);
            const start = lines.findIndex(l => l.trim() === `${from} → ${to}:`);
            if (start < 0) return 0;
            for (let i = start + 1; i < lines.length && !lines[i].includes('pair total'); i++) {
                const m = new RegExp(`^\\s*${key.replace(/[()]/g, '\\$&')}: ([\\d.]+)`).exec(lines[i]);
                if (m) return Number(m[1]);
            }
            return 0;
        };
        const ub = (names, to) => pair([B1, ...names], to, 'ultimate-buff');
        // Frequency, not size: Evelyn (strong 1) and Harumasa pay alike; Yixuan's double pays twice.
        const evelyn = ub(['Evelyn', 'Astra'], 'Evelyn'), yixuan = ub(['Yixuan', 'Lucia'], 'Yixuan');
        assert(evelyn > 0, 'fixture: the weight-2 ultimate buff must reach Evelyn');
        assert(Math.abs(yixuan - 2 * evelyn) < 0.11, `a double ultimate pays twice a single one: ${yixuan} vs 2 x ${evelyn}`);
        // Orphie is the weak-ultimate fixture with no double ultimate (Sigrid has been strong since 2026-11-17).
        const weak = ub(['Orphie', 'Astra'], 'Orphie'), harumasa = ub(['Harumasa', 'Rina'], 'Harumasa');
        assert(Math.abs(evelyn - harumasa) < 0.11, `the ultimate's size does not change the worth: Evelyn ${evelyn} vs Harumasa ${harumasa}`);
        assert(weak > 0 && weak < harumasa / 2, `a weak ultimate earns a little, not nothing: ${weak}`);
        // Shares: DPS 1, (pseudo-)stunner 0.85, strong-ultimate support 0.5, damage-dealing support 0.35, other 0.
        assert(Math.abs(ub(['Caesar', 'Harumasa'], 'Caesar') - 0.85 * harumasa) < 0.11, 'Caesar, a pseudo-stunner, takes 0.85');
        // No shipped support carries strong 2 since Rina's was dropped, so a synthetic copy pins the rung.
        const strongSupport = { ...structuredClone(unitNamed('Rina')), id: 'strong-support', name: 'Strong Support' };
        strongSupport.mechanics = { ...strongSupport.mechanics, damage: { ...(strongSupport.mechanics.damage || {}), 'ultimate:strong': 2 } };
        assert(Math.abs(ub(['Harumasa', strongSupport], 'Strong Support') - 0.5 * harumasa) < 0.11, 'a strong-2 support takes 0.5');
        assert(Math.abs(ub(['Yixuan', 'Lucia'], 'Lucia') - 0.35 * harumasa) < 0.11, 'Lucia (declared ATK) takes 0.35');
        assert(ub(['Evelyn', 'Astra'], 'Astra') === 0, 'Astra (no declared ATK or basic damage) takes nothing');
        // Not a provision: the ultimate need is fed by utility.ultimates alone, so stripping the buff leaves it unchanged.
        const need = supplier => {
            const lines = traceLines([supplier, unitNamed('Yixuan'), unitNamed('Lucia')], NEUTRAL_BOSS);
            const l = lines.find(x => x.includes('need(ultimates)'));
            return l ? Number(/need\(ultimates\): ([\d.]+)/.exec(l)[1]) : 0;
        };
        const bare = buffer('Test Buffer', { chains: 1 });
        assert(need(B1) > 0 && need(B1) === need(bare), 'buffs.ultimates must not feed the ultimate need channel');
        // Chain buff by percentage: weight 3 (30%) pays 1.5x and weight 4 (35%) 1.75x weight 1 (20%)
        // into the same carry. [BUFF-03]
        const B4 = buffer('Test Buffer Chains 4', { chains: 4 });
        const w1 = pair([B1, 'Evelyn', 'Astra'], 'Evelyn', 'chain-buff');
        const w3 = pair([B3, 'Evelyn', 'Astra'], 'Evelyn', 'chain-buff', B3.name);
        const w4 = pair([B4, 'Evelyn', 'Astra'], 'Evelyn', 'chain-buff', B4.name);
        assert(w1 > 0 && Math.abs(w3 - 1.5 * w1) < 0.11, `chain buff weights pay by percentage: weight 3 ${w3} vs 1.5 x weight 1 ${w1}`);
        assert(Math.abs(w4 - 1.75 * w1) < 0.11, `chain buff weights pay by percentage: weight 4 ${w4} vs 1.75 x weight 1 ${w1}`);
    });

    // TEST 60: a stunless carry beside a stunner and a support is its own structure, below the
    // double-support one; the stunner keeps full tier and rank. [PIPE-05]
    run('TEST 60: stunless carry with a stunner takes the stunless-with-stunner structure', () => {
        const structureOf = (team) => {
            const trace = {};
            scoreTeamForBoss(team, NEUTRAL_BOSS, { trace });
            return trace;
        };
        const ellen = unitNamed('Ellen');
        const stunlessEllen = { ...structuredClone(ellen), name: 'Ellen (stunless)',
            mechanics: { ...structuredClone(ellen.mechanics), utility: { ...(ellen.mechanics.utility || {}), stunless: true } } };
        const dialyn = unitNamed('Dialyn'), sunna = unitNamed('Sunna');
        const plain = structureOf([dialyn, ellen, sunna]), stunless = structureOf([dialyn, stunlessEllen, sunna]);
        assert(plain.structure === 35, `control: Dialyn/Ellen/Sunna is CONVENTIONAL (35), got ${plain.structure}`);
        assert(stunless.structure === 30, `Dialyn beside a stunless Ellen is STUNLESS_WITH_STUNNER (30), got ${stunless.structure}`);
        assert(stunless.teamwork < plain.teamwork, `the structure costs teamwork: ${stunless.teamwork} vs ${plain.teamwork}`);
        assert(stunless.l2 >= plain.l2, `the stunner's tier and rank are not cut beside a stunless carry: L2 ${stunless.l2} vs ${plain.l2}`);
    });

    // TEST 61: rupture no-fuss credit — a rupture carry with a fit stunner and support is paid on its
    // own scale; one chain and a self-fed gating need are no fuss; Yixuan's appetites rule her out;
    // the boss's rupture rating does not touch it (that is the shill factor's job); the tier taper is
    // gentle. [COMP-05] [SHILL-02]
    run('TEST 61: rupture no-fuss credit — no-fuss rules, Yixuan excluded, independent of the rupture rating', () => {
        const fit = (names, boss) => {
            const line = traceLines(names.map(unitNamed), boss).find(l => l.includes('rupture no-fuss fit'));
            return line ? Number(/: ([\d.]+)$/.exec(line.trim())[1]) : 0;
        };
        const shillRupture = { ...NEUTRAL_BOSS, mechanics: { ...(NEUTRAL_BOSS.mechanics || {}), shill: { rupture: 2 } } };
        const yid = fit(['Norma', 'Yidhari', 'Lucia'], NEUTRAL_BOSS);
        assert(yid > 0, `Yidhari (no declared needs) must earn the credit, got ${yid}`);
        // (a) Starlight Billy's chains: 1 is no fuss: the same credit as Yidhari (both T0.5).
        assert(fit(['Norma', 'Starlight Billy', 'Lucia'], NEUTRAL_BOSS) === yid, 'Starlight Billy (chains 1) must earn what Yidhari earns');
        // (b) Banyue feeds his own interrupt-resistance: full credit.
        assert(fit(['Norma', 'Banyue', 'Lucia'], NEUTRAL_BOSS) > 0, 'Banyue (self-fed interrupt-resistance) must earn the credit');
        // (c) Yixuan's ultimate and greedy appetites rule her out.
        assert(fit(['Dialyn', 'Yixuan', 'Lucia'], NEUTRAL_BOSS) === 0, 'Yixuan must earn no rupture no-fuss credit');
        // (d) No fit stunner, no credit.
        assert(fit(['Yidhari', 'Lucia', 'Astra'], NEUTRAL_BOSS) === 0, 'Yidhari with two supports and no stunner must earn nothing');
        // (e) A rupture-shill boss leaves it unchanged: the old x5 stopgap is retired.
        const onShill = fit(['Norma', 'Yidhari', 'Lucia'], shillRupture);
        assert(onShill === yid, `the credit must not change on a rupture-shill boss: ${onShill} vs ${yid}`);
        // (f) The tier taper is gentle: T2.5 Komano keeps most of what T1 Banyue earns.
        const ban = fit(['Norma', 'Banyue', 'Lucia'], NEUTRAL_BOSS);
        const kom = fit(['Norma', 'Komano', 'Lucia'], NEUTRAL_BOSS);
        assert(kom < ban && kom >= 0.8 * ban, `Komano (T2.5) must earn 80-100% of Banyue's credit, got ${kom} vs ${ban}`);
    });

    // TEST 62: a scar returns a share of the burst already dealt, so it multiplies the burst weight
    // rather than adding an instrument (Sunbringer's ember scar, ~40% at rung 3). [BURST-02]
    run('TEST 62: damage.scar multiplies the burst weight', () => {
        const sun = unitNamed('Sunbringer');
        assert(sun.mechanics.damage.scar === 3, 'fixture: Sunbringer declares scar 3');
        const without = structuredClone(sun);
        delete without.mechanics.damage.scar;
        const a = getMaxBurstWeight(new UnitContext(sun)), b = getMaxBurstWeight(new UnitContext(without));
        assert(Math.abs(a / b - 1.4) < 1e-9, `scar 3 must multiply burst weight by 1.4, got ${a.toFixed(3)} / ${b.toFixed(3)}`);
    });

    // TEST 63: two dominant carries (scaling.dominant) clash: a heavy team factor, not a disqualification.
    // One dominant carry alone is inert, and the flag is never read as a need. [SCAL-09] (SCORE-170)
    run('TEST 63: dominant clash — two dominant carries pay the factor; one alone is inert', () => {
        const strip = name => { const u = structuredClone(unitNamed(name)); delete u.mechanics.scaling.dominant; return u; };
        const score = (team, trace = {}) => scoreTeamForBoss(team, NEUTRAL_BOSS, { trace });
        // (a) Seed beside Sigrid, both dominant: the factor applies, and it is not a disqualification.
        const pair = ['Norma', 'Seed', 'Sigrid'].map(unitNamed);
        const t = {};
        const clashed = score(pair, t);
        assert(clashed > 0 && t.dominant === 0.6, `Norma/Seed/Sigrid must stay viable with the 0.6 factor, got ${clashed} x${t.dominant}`);
        // (b) Removing either flag removes the clash, and the factor is the whole difference.
        const free = score([unitNamed('Norma'), strip('Seed'), unitNamed('Sigrid')]);
        assert(Math.abs(clashed / free - 0.6) < 0.002, `the clash must cost exactly the factor: ${clashed} vs ${free}`);
        // (c) Seed beside a non-dominant attacker pays nothing.
        const t2 = {};
        const neko = score(['Nekomata', 'Seed', 'Nicole'].map(unitNamed), t2);
        assert(neko > 0 && t2.dominant === 1, `Nekomata/Seed/Nicole must not pay the clash, got x${t2.dominant}`);
        // (d) One dominant carry alone is inert: the flag is not a need anywhere in the score.
        const solo = ['Norma', 'Sigrid', 'Sunna'];
        assert(score(solo.map(unitNamed)) === score([unitNamed('Norma'), strip('Sigrid'), unitNamed('Sunna')]),
            'a lone dominant carry must score exactly as without the flag');
    });

    // TEST 64: shill rating semantics. Carry archetype: -2 disqualifies (lenient penalises), -1 lowers
    // but stays viable, 0 is neutral, and +1 < +2 both raise, by the primary carry's archetype. Role
    // (stun): +2 is a requirement a stunless carry also meets; -2 bars a fielded stunner; a pseudo-
    // stunner counts, at a level down. [SHILL-01] [SHILL-02]
    run('TEST 64: shill ratings — archetype ladder -2..+2, carry-keyed, stun requirement/ban, pseudo-stunner', () => {
        const rated = shill => ({ ...NEUTRAL_BOSS, mechanics: { ...NEUTRAL_BOSS.mechanics, shill } });
        const sc = (names, shill, opts = {}) => scoreTeamForBoss(names.map(unitNamed), rated(shill), opts);
        const sig = ['Norma', 'Sigrid', 'Sunna'];          // attack carry, real stunner
        const s = r => sc(sig, { attack: r });
        // (a) The archetype ladder.
        assert(s(-2) <= 0, `attack -2 must disqualify Sigrid, got ${s(-2)}`);
        assert(sc(sig, { attack: -2 }, { lenient: true }) > 0, 'lenient must keep a -2 carry in play');
        assert(s(-1) > 0 && s(-1) < s(0), `attack -1 must lower but not disqualify: ${s(-1)} vs ${s(0)}`);
        assert(s(0) < s(1) && s(1) < s(2), `attack +1 and +2 must rise in order: ${s(0)} < ${s(1)} < ${s(2)}`);
        // (b) Keyed on the PRIMARY carry: rating another archetype leaves the team untouched.
        assert(sc(sig, { anomaly: 2, rupture: -1 }) === s(0), 'ratings on other archetypes must not move an attack team');
        // (c) Stun +2 is a requirement: no stunner, no score; a stunless carry meets it.
        assert(sc(['Sigrid', 'Sunna', 'Astra'], { stun: 2 }) <= 0, 'stun +2 must disqualify a stunnerless team');
        assert(sc(['Ye Shunguang', 'Zhao', 'Sunna'], { stun: 2 }) > 0, 'a stunless carry must meet stun +2');
        // (d) Stun -2 bars a fielded stunner; -1 only charges it; +1 credits it.
        assert(sc(sig, { stun: -2 }) <= 0, 'stun -2 must disqualify a team that fields a stunner');
        assert(sc(sig, { stun: -1 }) < s(0) && sc(sig, { stun: 1 }) > s(0), 'stun -1 must charge and +1 credit a fielded stunner');
        // (e) A pseudo-stunner (Caesar) counts for the requirement, and is credited a level down.
        const caesar = ['Sigrid', 'Caesar', 'Sunna'];
        assert(sc(caesar, { stun: 2 }) > 0, 'a pseudo-stunner must meet stun +2');
        const base = sc(caesar, {});
        const viaPseudo2 = sc(caesar, { stun: 2 }) / base, viaPseudo1 = sc(caesar, { stun: 1 }) / base;
        const real1 = sc(sig, { stun: 1 }) / s(0);
        assert(Math.abs(viaPseudo2 - real1) < 0.002, `pseudo-stunner on +2 must earn the real +1 share: x${viaPseudo2.toFixed(4)} vs x${real1.toFixed(4)}`);
        assert(viaPseudo1 > 1 && viaPseudo1 < viaPseudo2, `pseudo-stunner on +1 must earn a part of it: x${viaPseudo1.toFixed(4)}`);
        // (f) Off-element waiver [SHILL-03]: a carry whose archetype the boss rates +2 pays 80% of its
        // off-element penalty; +1 and other archetypes' ratings waive nothing. Billy is physical.
        const elem = shill => { const t = {}; scoreTeamForBoss(['Norma', 'Starlight Billy', 'Lucia'].map(unitNamed),
            { ...NEUTRAL_BOSS, mechanics: { ...NEUTRAL_BOSS.mechanics, weaknesses: ['ice'], shill } }, { trace: t }); return t.element; };
        const plain = elem({});
        assert(Math.abs(elem({ rupture: 2 }) - plain - ELEMENT_MATCH_RATE / 5) < 1e-9,
            `rupture +2 must waive a fifth of the carry's off-element penalty: ${elem({ rupture: 2 })} vs ${plain}`);
        assert(elem({ rupture: 1 }) === plain && elem({ anomaly: 2 }) === plain, 'only the carry\'s own +2 rating waives anything');
    });

    // TEST 65: tier shift — the engine scores a unit at mechanics.tiershift; the displayed tier is
    // untouched. A shifted unit scores exactly as an unshifted copy whose tier IS the shift. [PIPE-09]
    run('TEST 65: tier shift — scored as the shifted tier, displayed tier unchanged', () => {
        for (const [name, team] of [['Phoenix', ['Phoenix', 'Remielle', 'Velina']], ['Banyue', ['Norma', 'Banyue', 'Lucia']]]) {
            const u = unitNamed(name);
            assert(u.mechanics.tiershift != null && u.mechanics.tiershift < u.tier, `fixture: ${name} declares a tier shift below its tier`);
            const asShift = structuredClone(u); asShift.tier = u.mechanics.tiershift; delete asShift.mechanics.tiershift;
            const asDisplay = structuredClone(u); delete asDisplay.mechanics.tiershift;
            const members = n => n === name ? null : unitNamed(n);
            const score = who => scoreTeamForBoss(team.map(n => members(n) ?? who), NEUTRAL_BOSS, {});
            assert(score(u) === score(asShift), `${name} must score exactly as tier ${u.mechanics.tiershift}: ${score(u)} vs ${score(asShift)}`);
            assert(score(u) > score(asDisplay), `${name}'s shift must raise the score over the displayed tier ${u.tier}: ${score(u)} vs ${score(asDisplay)}`);
            assert(u.tier !== u.mechanics.tiershift, `${name}'s displayed tier must stay ${u.tier}`);
        }
    });

    // TEST 66: the attacker need is fed only by a non-dominant attacker. Seed declares
    // `scaling.attacker`; a partner pays it unless the partner is itself dominant. Gated on the
    // flag, not on names: marking a non-dominant partner dominant switches it off. [SCAL-10]
    run('TEST 66: attacker need — paid by a non-dominant attacker, never by a dominant one', () => {
        const without = name => { const u = structuredClone(unitNamed(name)); delete u.mechanics.scaling.attacker; return u; };
        const dominant = name => { const u = structuredClone(unitNamed(name)); u.mechanics.scaling = { ...u.mechanics.scaling, dominant: true }; return u; };
        const score = team => scoreTeamForBoss(team, NEUTRAL_BOSS, {});
        assert(unitNamed('Seed').mechanics.scaling.attacker > 0, 'fixture intent: Seed declares scaling.attacker');
        const worth = (stunner, partner) => score([unitNamed(stunner), unitNamed('Seed'), partner])
            - score([unitNamed(stunner), without('Seed'), partner]);
        // (a) Non-dominant partners pay it: Cissia and Orphie (her designed partners), Nekomata, A-rank Billy.
        // Dialyn, because Trigger/Norma/Ju Fufu leave Seed + Nekomata or Billy with no legal join arrangement.
        for (const p of ['Cissia', 'Orphie', 'Nekomata', 'Billy']) {
            const v = worth('Dialyn', unitNamed(p));
            assert(v > 0, `Seed's attacker need must be paid beside ${p}, got ${v.toFixed(2)}`);
        }
        // (b) A dominant partner pays nothing.
        for (const p of ['Sigrid', 'Evelyn']) {
            const v = worth('Norma', unitNamed(p));
            assert(v === 0, `Seed's attacker need must not be paid beside dominant ${p}, got ${v}`);
        }
        // (c) It is the flag that gates it: Nekomata made dominant pays nothing.
        const domNeko = worth('Dialyn', dominant('Nekomata'));
        assert(domNeko === 0, `the gate must read scaling.dominant, not names: dominant Nekomata paid ${domNeko}`);
    });

    // TEST 67: a faction join is met by any teammate of that faction, whether or not the teammate
    // joins on faction itself (Sunna joins Aria). [TEAM-01]
    run('TEST 67: faction join — met by any same-faction teammate', () => {
        const all = allUnits;
        const misses = [];
        for (const x of all) for (const y of all) {
            if (x.id === y.id || !x.faction || x.faction !== y.faction || !x.join?.includes('faction')) continue;
            if (!joinsOn(x, y)) misses.push(`${x.name}->${y.name}`);
        }
        assert(misses.length === 0, `faction joins that never fire: ${misses.join(', ')}`);
        assert(isValidTeam(unitNamed('Aria'), unitNamed('Sunna')), 'Aria/Sunna must be a valid duo');
    });

    // TEST 68: pseudorupture. A carry archetype rated -1.5 is barred by defense: disqualified below
    // 44% bypass, priced as -1 at the floor, ramping to neutral at 66%. Shreds add, PEN adds, the
    // pools multiply; own stats reach only the unit. Spent shred and PEN earn no L4. -2 and -1 are
    // never relieved, and the carry keeps its archetype. [SHILL-06]
    run('TEST 68: pseudorupture — -1.5 loader, bypass stacking, floor/ramp/ceiling, spent shred, -2 and -1 untouched', () => {
        const rated = shill => ({ ...NEUTRAL_BOSS, mechanics: { ...NEUTRAL_BOSS.mechanics, shill } });
        const clone = (srcName, name, patch) => {
            const c = JSON.parse(JSON.stringify(unitNamed(srcName)));
            c.id = name.toLowerCase(); c.name = name;
            c.mechanics = { ...c.mechanics, ...patch };
            return c;
        };
        // (a) The loader takes -1.5 for a non-rupture carry archetype only.
        assert(getBossShillRatings(rated({ attack: -1.5 })).attack === -1.5, 'attack -1.5 must load');
        for (const bad of [{ rupture: -1.5 }, { stun: -1.5 }, { attack: -1.25 }]) {
            let threw = false;
            try { getBossShillRatings(rated(bad)); } catch { threw = true; }
            assert(threw, `the loader must reject ${JSON.stringify(bad)}`);
        }
        // (b) Stacking, at 10% per point, in whole percents.
        const carry = clone('Sigrid', 'BypassCarry', { stats: { shred: 2 } });
        const shredder = d => clone('Nicole', `Shred${d}`, { debuffs: { defense: d }, buffs: {} });
        const pener = p => clone('Rina', `Pen${p}`, { buffs: { pen: p }, stats: { pen: 9 } });
        const bp = (unit, team) => computeDefenseBypass(unit, team);
        assert(bp(carry, [carry, shredder(2.5)]) === 45, `own shred and a teammate's add: got ${bp(carry, [carry, shredder(2.5)])}`);
        assert(bp(carry, [carry, pener(3)]) === 44, `shred and PEN multiply (1 - 0.8 x 0.7): got ${bp(carry, [carry, pener(3)])}`);
        assert(bp(carry, [carry, shredder(9), shredder(4)]) === 100, 'shred caps at 100%');
        const ally = shredder(0);
        assert(bp(ally, [carry, ally]) === 0, 'a unit\'s own shred reaches only its own damage');
        assert(bp(carry, [carry, pener(0)]) === 20, 'a teammate\'s own PEN stat is not a squad buff');

        // (c) Floor, ramp and ceiling, through the score. Trigger (2.5) + a shredder of weight d.
        const sig = unitNamed('Sigrid'), trig = unitNamed('Trigger');
        const run15 = (d, shill = { attack: -1.5 }, opts = {}) => {
            const trace = {};
            const s = scoreTeamForBoss([trig, sig, shredder(d)], rated(shill), { ...opts, trace });
            return { s, trace };
        };
        assert(run15(1.5).s <= 0, 'a 40% bypass is below the floor and must disqualify');
        assert(run15(1.5, { attack: -1.5 }, { lenient: true }).s > 0, 'lenient mode must keep a barred carry in play');
        const floor = run15(1.9), mid = run15(3), full = run15(4.1), over = run15(6);
        assert(floor.s > 0 && Math.abs(floor.trace.shill - -0.14) < 1e-9, `44% sits on the floor, priced as -1: shill ${floor.trace.shill}`);
        assert(Math.abs(mid.trace.shill - -0.07) < 1e-9, `55% is half way up the ramp: shill ${mid.trace.shill}`);
        assert(full.trace.shill === 0 && over.trace.shill === 0, `66% and above are neutral, never a bonus: ${full.trace.shill}, ${over.trace.shill}`);
        assert(full.trace.pseudorupture?.bypass === 66 && full.trace.carryArchetype === 'attack',
            `the trace names the bypass and the carry stays an attacker: ${JSON.stringify(full.trace.pseudorupture)}, ${full.trace.carryArchetype}`);

        // (d) Spent shred earns no L4 for the barred carry; on a neutral boss it does.
        assert(full.trace.l4 < run15(4.1, {}).trace.l4, `L4 must drop when the shred is spent: ${full.trace.l4} vs ${run15(4.1, {}).trace.l4}`);

        // (e) -2 is a ban and -1 a plain penalty: bypass relieves neither.
        assert(run15(6, { attack: -2 }).s <= 0, 'attack -2 must disqualify whatever the bypass');
        assert(Math.abs(run15(6, { attack: -1 }).trace.shill - -0.14) < 1e-9, 'attack -1 must keep its full penalty whatever the bypass');

        // (f) Anomaly qualifies where the boss bars it by defense, and not where it bans it.
        const yanagiTeam = ['Yanagi', 'Rina', 'Anby'].map(unitNamed);
        assert(scoreTeamForBoss(yanagiTeam, rated({ anomaly: -1.5 })) > 0, 'Yanagi with Rina (65%) must qualify on an anomaly -1.5 boss');
        assert(scoreTeamForBoss(yanagiTeam, rated({ anomaly: -2 })) <= 0, 'Yanagi must stay barred on an anomaly -2 boss');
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
