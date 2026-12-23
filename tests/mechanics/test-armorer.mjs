// tests/mechanics/test-armorer.mjs (MA). Armorer.

import { UnitContext, getMaxBurstWeight, hasCounterAssist, resolveConditionalValue, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, scoreMapForBoss, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function armorer(context) {
    const { run, allUnits, bosses } = context;
    const { traceLines, unitNamed, cloneAs } = makeMechanicsShared(context.allUnits);

    // MA01: Laceration (the armorer's damage type, class analogue of rupture's Sheer) reaches
    // an armorer down two independent paths — baseline affinity (MULT.LACERATION_BUFF) and the
    // damage-lever dependency (getArmorerLeverSupply) — so each is pinned separately below; a
    // test that only checks "score went down" would pass even with MULT.LACERATION_BUFF zeroed.
    // Isolated by A/B-ing the SAME team with the buff stripped, so only the buff differs.
    run('MA01: laceration buffs are armorer-only', () => {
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

    // MA02: Boss control skills — armorer quicktime intercept (synthetic)
    // A control skill locks the player out of everything but dodge/parry/assist. Armorers
    // intercept it and reduce it to a quicktime event, so their value rises with the count.
    // Teams without an armorer must be completely unaffected.
    run('MA02: control skills reward armorers only', () => {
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

    // MA03: Counter Assist is an armorer default plus an explicit override, and the control
    // bonus falls off per counter-assister regardless of team order. [CTR-01] [CTR-02]
    run('MA03: counter assist — armorer default, explicit opt-in/out, order-independent falloff', () => {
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

    // MA04: `scaling.maim` is paid per TEAMMATE armorer, never by the consumer's own Maim. [SCAL-05]
    run('MA04: scaling.maim — fed by teammate armorers only', () => {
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

    // MA05: a DEF buff is a primary armorer lever, max'd per supplier with CR and Laceration. [ARM-03]
    run('MA05: armorer lever supply counts DEF buffs', () => {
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

    // MA06: two armorers — no-stunner tier, one Maim pool, and the secondary paid as sub-DPS.
    // Synthetic: a lower-tier Claret clone is the secondary armorer. [ARM-04] [ARM-05] [ARM-06]
    run('MA06: double armorer — no-stunner tier, shared Maim, secondary at sub-DPS share', () => {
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

    // MA07: a scar returns a share of the burst already dealt, so it multiplies the burst weight
    // rather than adding an instrument (Sunbringer's ember scar, ~40% at rung 3). [BURST-02]
    run('MA07: damage.scar multiplies the burst weight', () => {
        const sun = unitNamed('Sunbringer');
        assert(sun.mechanics.damage.scar === 3, 'fixture: Sunbringer declares scar 3');
        const without = structuredClone(sun);
        delete without.mechanics.damage.scar;
        const a = getMaxBurstWeight(new UnitContext(sun)), b = getMaxBurstWeight(new UnitContext(without));
        assert(Math.abs(a / b - 1.4) < 1e-9, `scar 3 must multiply burst weight by 1.4, got ${a.toFixed(3)} / ${b.toFixed(3)}`);
    });

    // MA08: Rina and Lucy both give buffs.atk:2, but only Rina gives buffs.def:2 (+pen:3),
    // which Claret's scaling.def:3 should reward clearly.
    run('MA08: Rina beats Lucy for Claret via DEF buff (Neutral)', () => {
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

    // MA09: armorer crit damage is normally fixed; Claret's scaling.cd:1 is the one exception,
    // converting a sliver of CD into Laceration — so Astra's cd:3 is not quite dead (at half an
    // attacker's weight) but her atk:3 is worth nothing, and Rina should still dominate her.
    run('MA09: CD buff barely helps Claret armorer (Neutral)', () => {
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

    // MA10: Claret (electric armorer) is a primary DPS, so electric-resistant Thrall must
    // disqualify the team — armorers get no support-unit resistance free pass.
    run('MA10: Electric resistance DQs Claret on Thrall', () => {
        if (!allUnits.find(u => u.id === 'claret')) return;
        for (const b of withBosses(bosses, 'Thrall')) {
            const t = 'Koleda/Claret/Rina';
            const m = scoreMapForBoss(scoreForTeamString(t, allUnits, { preview: true }), b);
            const s = m.get('Koleda / Claret / Rina');
            assert(s <= 0,
                `${b.name}: Electric-resistant boss should DQ Claret armorer team (${s?.toFixed(1)})`);
        }
    });

    // MA11: Graded armorer damage-lever dependency (Neutral)
    // Armorers have few damage levers: CR, Laceration, PEN and defense shred. A team
    // supplying none of them leaves Claret unable to reach her ceiling. Both a laceration
    // line and a pure-shred line must clear a team that hands her nothing.
    run('MA11: armorer lever dependency is graded, not binary', () => {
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

    // MA12: Defense shred stacks cumulatively for an armorer (Neutral)
    // Trigger (defense:2) + Nicole (defense:3) shred ~60% between them. Shred raises armorer
    // damage without Claret receiving a buff at all, so the double-shred line must beat the
    // same team carrying only one shredder.
    run('MA12: stacked defense shred is cumulative for Claret', () => {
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

    // MA13: ATK is not an armorer lever — no diametric pair off it (Neutral)
    // The buff × defense-shred diametric pair normally forms off ATK/CD. An armorer gets
    // nothing from ATK, so Lucy (atk:2 only) must not earn Claret a diametric floor — while
    // the same pairing still works for a conventional attacker.
    run('MA13: ATK earns an armorer no diametric credit', () => {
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
}
