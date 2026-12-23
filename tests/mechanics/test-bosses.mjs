// tests/mechanics/test-bosses.mjs (MB). Variations, lenient mode, weaknesses, resistances, shills, defensive assists, pseudorupture.

import { ELEMENT_MATCH_RATE, VARIANT_WEAKNESS_PREMIUM, computeDefenseBypass, getBossResistances, getBossShillRatings, getShillRating, resolveBossVariation, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { getStrengthRating } from '../../app/public/lib/common/strength-rating.js';
import { filterBosses } from '../../lib/boss-filter.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function bosses(context) {
    const { run, allUnits, bosses, scoreSpec } = context;
    const { unitNamed } = makeMechanicsShared(context.allUnits);

    // MB01: resolveBossVariation — merge semantics
    run('MB01: resolveBossVariation — merge semantics', () => {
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

    // MB02: UCC rates anomaly; the og variation clears it; legacy shapes are rejected. [SHILL-01]
    run('MB02: UCC default rates anomaly; og variation clears it; legacy shill/anti rejected', () => {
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

    // MB03: filterBosses supports boss:variation syntax
    run('MB03: filterBosses boss:variation syntax resolves correctly', () => {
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

    // MB04: lenient mode tolerates ONE missing reliable defensive assist, and no more. [LEN-02]
    run('MB04: lenient mode forgives one missing defensive assist; strict forgives none', () => {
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

    // MB05: lenient mode prices a DPS the boss resists or is anti-typed against; strict disqualifies. [LEN-03]
    run('MB05: lenient mode penalises, not disqualifies, an anti-typed or resisted DPS', () => {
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

    // MB06: a lenient-scored team is never labelled better than OK, whatever it scores. [LEN-04]
    run('MB06: lenient results are capped at the OK label; strict and lower labels are untouched', () => {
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

    // MB07: element variants (owner, 2026-11-19). Sacrifice Bringer is weak to `ice:frost`. Miyabi's
    // frost is a plain on-element match in the team factor plus a flat L3 premium; a plain-ice carry
    // against `ice:frost` is a full plain match with no premium. [ELEM-01] [WEAK-01]
    run('MB07: variant weakness: frost on ice:frost earns the flat premium; plain ice on ice:frost is a full plain match', () => {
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

    // Debug lines from one scoring pass on a synthetic boss, for MB08 and 47.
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

    // MB08: a boss buildup debuff charges proccing anomaly carries for what teammates leave
    // unoffset, and leaves a kit-applied proc surplus alone. [WEAK-03]
    run('MB08: buildup debuff — charged to proccing anomaly carries, offset by buffs; proc surplus untouched', () => {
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

    // MB09: a crit-damage weakness pays every damage dealer by crit exposure. [WEAK-02]
    run('MB09: crit-damage weakness — exposure by role, declared cd, sub-DPS share, active self cd', () => {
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

    // MB10: limited units sit out the assist rotation; it needs min(R, rotation) defensive assists. [DEFA-01]
    run('MB10: defensive-assist rotation excludes limited units from requirement and count', () => {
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

    // MB11: shill rating semantics. Carry archetype: -2 disqualifies (lenient penalises), -1 lowers
    // but stays viable, 0 is neutral, and +1 < +2 both raise, by the primary carry's archetype. Role
    // (stun): +2 is a requirement a stunless carry also meets; -2 bars a fielded stunner; a pseudo-
    // stunner counts, at a level down. [SHILL-01] [SHILL-02]
    run('MB11: shill ratings — archetype ladder -2..+2, carry-keyed, stun requirement/ban, pseudo-stunner', () => {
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

    // MB12: pseudorupture. A carry archetype rated -1.5 is barred by defense: disqualified below
    // 44% bypass, priced as -1 at the floor, ramping to neutral at 66%. Shreds add, PEN adds, the
    // pools multiply; own stats reach only the unit. Spent shred and PEN earn no L4. -2 and -1 are
    // never relieved, and the carry keeps its archetype. [SHILL-06]
    run('MB12: pseudorupture — -1.5 loader, bypass stacking, floor/ramp/ceiling, spent shred, -2 and -1 untouched', () => {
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

    // MB13: Burnice on fire-res — disqualify (score <= 0)
    run('MB13: Burnice on Solo/Sweeper — disqualified (<=0)', () => {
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

    // MB14: Notorious Butcher is anomaly-shill (pure anomaly teams viable); Raging Butcher is
    // stun-shill, which DISQUALIFIES stunnerless teams outright rather than just penalising them.
    run('MB14: Raging Butcher — stun-shill disqualifies stunnerless anomaly teams', () => {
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

    // MB15: Thrall's `shill: stun` is a hard requirement because damage only lands inside
    // stun windows — but a stunless DPS (YSG) carries that multiplier permanently, so
    // YSG/Sunna/Zhao must stay viable without a stunner while a window-dependent DPS (Evelyn)
    // in the same shape stays disqualified.
    run('MB15: stunless DPS satisfies the stun shill on Thrall', () => {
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

    // MB16: a resisted subdps is disqualified; a resisted pure stunner is not
    // Pins `isDamageDealer` (isDPS || hasSubDPSRole), used only by the L1 resistance check, not
    // a widening of DPS_ROLES. See [FUND-01]. All three arms matter: a resisted subdps (Norma)
    // is disqualified outright, a resisted pure stunner (Ju Fufu, Koleda) is only penalised, and
    // a resisted subdps who plays effective support (Orphie) is exempt from the DQ entirely.
    run('MB16: resisted subdps is DQd, resisted pure stunner is only penalised', () => {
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
}
