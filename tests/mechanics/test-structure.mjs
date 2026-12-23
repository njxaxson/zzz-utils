// tests/mechanics/test-structure.mjs (MS). Stun window, carries, conventional fit, rotation, team pool, legality.

import { scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { buildRosterTeams, canFormTeam } from '../../app/public/lib/common/team-pool.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function structure(context) {
    const { run, allUnits, bosses, roster } = context;
    const { traceLines, unitNamed } = makeMechanicsShared(context.allUnits);

    // MS01: two greedy carries cannot both own the stun window
    // Remielle cannot fire her double ultimate while Miyabi runs enhanced -> ultimate ->
    // enhanced. `scaling.greedy` measures how much of the window a unit needs to ITSELF — about
    // execution difficulty, not damage: Miyabi's enhanced attacks run twice as long as Promeia's
    // and need disorder fuel timed into the window, while Aria's are quick. Measuring by burst
    // size instead would penalise Aria and Promeia, two of Remielle's BEST partners.
    //
    // Only greed ABOVE 1 contends — that is the property most worth guarding: the penalty must
    // reach dual-greedy teams and nothing else.
    run('MS01: two greedy carries contend for the stun window; one greedy carry does not', () => {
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

    // MS02: a greedy carry gets more out of a shortened enemy recovery
    // The other half of `scaling.greedy`, and the reverse of MS01's penalty. Most carries
    // have plenty of time to land their burst inside a normal stun window, so a recovery debuff
    // is a modest bonus. A GREEDY carry is the one that was actually running out of window, and
    // extending it lets them land damage they otherwise could not.
    //
    // The case: Yixuan (greedy 3, no chains need) beside Dialyn's recovery debuff, against a
    // clone of herself with greed stripped. Difference of differences: how much the debuff is
    // worth to her, minus how much it is worth to the clone, is the greed share and nothing else.
    // Not Evelyn: her chains need outranks her greed, and only the stronger counts [SCAL-03].
    // Not "Lighter vs Trigger": that compared two whole kits, and broke when Trigger's did. (SCORE-178)
    run('MS02: a recovery debuff is worth more to a greedy carry than to an ordinary one', () => {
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

    // MS03: the stunless carve-out is role-agnostic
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
    run('MS03: a stunless rupture carry is not charged a no-stunner tier', () => {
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

    // MS04: a `join` with no non-carry option mandates a dual carry
    // Seed joins on "attack" and nothing else, so every legal Seed team holds two attack agents.
    // That displacement — the mandated second carry boxes out the stunner or the support — is what
    // the rule models, and it WAIVES the no-support charge rather than granting anything. Five
    // parts, because a test that only checks the exemption cannot tell "the rule works" from "the
    // tier stopped firing". [PIPE-03]
    run('MS04: a join with no non-carry option mandates a dual carry', () => {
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

    // MS05: the picker's direct team check agrees with the team builder it stands in for.
    run('MS05: canFormTeam matches buildRosterTeams for one, two and three required agents, FLEX included', () => {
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

    // MS06: ceding the field cedes the primary role
    // A CONVENTIONAL team none of whose carries is on-field has no primary and drops to
    // unconventional-viable. Stunners (Nangong's pseudo-anomaly) and support-like units (Remielle,
    // Orphie) are never the carry; a totalize >= 2 carry is a primary off-field. [PIPE-04]
    run('MS06: a team with no on-field carry is not CONVENTIONAL; totalize >= 2 is exempt', () => {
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

    // MS07: a plain attacker doing the conventional job is paid in proportion to tier.
    // Paid only on attacker + fit stunner + fit support, to a kit with no declared needs, no
    // team-scoped conditional damage, no totalize and no carry-only join. [COMP-01]
    run('MS07: conventional-fit credit — gates, need load, tier ladder, Orphie as the support', () => {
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

    // MS08: a `rotations: "selfish"` unit takes every assist in the chain, so only ITS assist
    // type counts — the teammates' never do. [DEFA-02]
    run('MS08: selfish rotation — the selfish unit\'s own assist type decides the whole chain', () => {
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

    // MS09: a stunless carry beside a stunner and a support is its own structure, below the
    // double-support one; the stunner keeps full tier and rank. [PIPE-05]
    run('MS09: stunless carry with a stunner takes the stunless-with-stunner structure', () => {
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

    // MS10: rupture no-fuss credit — a rupture carry with a fit stunner and support is paid on its
    // own scale; one chain and a self-fed gating need are no fuss; Yixuan's appetites rule her out;
    // the boss's rupture rating does not touch it (that is the shill factor's job); the tier taper is
    // gentle. [COMP-05] [SHILL-02]
    run('MS10: rupture no-fuss credit — no-fuss rules, Yixuan excluded, independent of the rupture rating', () => {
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

    // MS11: two dominant carries (scaling.dominant) clash: a heavy team factor, not a disqualification.
    // One dominant carry alone is inert, and the flag is never read as a need. [SCAL-09] (SCORE-170)
    run('MS11: dominant clash — two dominant carries pay the factor; one alone is inert', () => {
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

    // MS12: the attacker need is fed only by a non-dominant attacker. Seed declares
    // `scaling.attacker`; a partner pays it unless the partner is itself dominant. Gated on the
    // flag, not on names: marking a non-dominant partner dominant switches it off. [SCAL-10]
    run('MS12: attacker need — paid by a non-dominant attacker, never by a dominant one', () => {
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

    // MS13: illegal = no unit pair has mutual join satisfaction; flex = at least one pair
    // does, with the 3rd unconstrained.
    run('MS13: Team legality — illegal teams DQ, flex teams OK', () => {
        const b = NEUTRAL_BOSS;
        const ran = scoreTeamForBoss(scoreForTeamString('Remielle/Astra/Nicole', allUnits, { preview: true })[0].team, b, {});
        assert(ran === -1, `Remielle/Astra/Nicole should be disqualified (-1), got ${ran}`);
        const nry = scoreTeamForBoss(scoreForTeamString('Nangong/Remielle/Yuzuha', allUnits, { preview: true })[0].team, b, {});
        assert(nry === -1, `Nangong/Remielle/Yuzuha should be disqualified (-1), got ${nry}`);
        const thn = scoreTeamForBoss(scoreForTeamString('Trigger/Harumasa/Nicole', allUnits)[0].team, b, {});
        assert(thn > 0, `Trigger/Harumasa/Nicole is a valid flex team, got ${thn}`);
    });
}
