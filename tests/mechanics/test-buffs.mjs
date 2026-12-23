// tests/mechanics/test-buffs.mjs (MF). Buff pricing, chains, quick assists, element factor.

import { CHAIN_BUFF_CENTRALITY, ELEMENT_MATCH_RATE, chargeableElementArms, getBasicDamage, getBasicDamageBaseline, getChainMagnitude, getMaxBurstWeight, quickAssistCohesionWeight, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function buffs(context) {
    const { run, allUnits, bosses, roster } = context;
    const { unitNamed } = makeMechanicsShared(context.allUnits);

    // MF01: Pyrois's ultimate:strong is conditioned on provisions:"anomaly:wind", which Roxy
    // meets via her utility["anomaly:wind"] surplus. Compared against a CLONE of Roxy with that
    // entry stripped, not a real stunner (e.g. Koleda) — see the MU03 lesson for why.
    run('MF01: Roxy enables Pyrois over a clone without wind-anomaly provision (Neutral)', () => {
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

    // MF02: Lighter's two element buffs are a menu, not two separate offerings
    // Lighter buffs fire AND ice so one of them matches whatever the team runs — he is the only
    // unit with more than one element buff. See [COH-02] for the menu rule cohesion applies.
    // Layer 4 has its own version: no penalty for an arm with no target, full credit for every
    // arm that lands, one penalty only when NOTHING lands. "Two arms landing beats one" is paid
    // by L4 per landing pair, NOT by cohesion — cohesion reads 100% in both cases, since all
    // usable kit is being used. Both halves are asserted here since the final score alone can't
    // tell them apart.
    run('MF02: Lighter element buffs are a menu — dead arms are not charged, live arms are paid', () => {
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
        // (test-rankings.mjs MD04).
        const soukakuMenu = [['ice', 3]];
        const sLands = chargeableElementArms(soukakuMenu, ['Miyabi', 'Vivian'].map(unit));
        assert(sLands.length === 1 && sLands[0].rel > 0,
            'Soukaku ice into an ice carry: one arm, charged, landing');
        const sMisses = chargeableElementArms(soukakuMenu, ['Ye Shunguang', 'Zhao'].map(unit));
        assert(sMisses.length === 1 && sMisses[0].rel === 0,
            'Soukaku ice into a team that cannot use it: still charged, at zero — a real ' +
            'mismatch that must keep costing her');
    });

    // MF03: a quick assist is a small benefit that always lands
    // Every unit benefits from a quick assist; a few (Anton) declare a real need and get more
    // out of it. So offering quick assists is never a mismatch — a support must never be
    // recorded as wasting kit on the thing every carry happily uses.
    //
    // Asserted against the rule rather than through a score: computeBuffUtilization's
    // absolute-supply threshold pins these suppliers at 100% either way, so a score-level
    // assertion would pass even with the mechanism reverted.
    run('MF03: quick assists are small, always land, and pay more to a declared need', () => {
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

    // MF04: damage.basic is inherited from role, overridable, and never burst
    run('MF04: damage.basic inheritance — role baseline, max across roles, out of burst', () => {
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

    // MF05: a chain BUFF is not a chain PROVISION
    // Pins scoreBaselineAffinity's chain-buff pricing: it scales with the consumer's chain
    // MAGNITUDE (getChainMagnitude) and chain CENTRALITY (`scaling.chains`, CHAIN_BUFF_CENTRALITY),
    // and nothing else: the chains NEED channel must not leak in. See [BUFF-03], [BUFF-18].
    //
    // Measured on the NEUTRAL boss on purpose: the L4 element modifier multiplies the pair total,
    // so on a real boss these deltas come out scaled and the Evelyn/Billy ordering inverts for a
    // reason that has nothing to do with chains.
    run('MF05: a chain buff scales with chain magnitude and centrality, not with a chains need', () => {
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

    // MF06: a conjunctive synergy group pays only when the WHOLE group is present
    // `synergy.units` entries joined with "+" require every named unit on the team, and the gating
    // IS the point: a group that paid out on a partial match would be indistinguishable from two
    // single-name declarations and would lift teams nobody asked to lift.
    //
    // Lives here, on a SYNTHETIC clone, because it pins the mechanism rather than any unit's data.
    // It was written twice against live declarations — Alice's "Remielle+Velina", then SAnby's
    // "Trigger+Seed" — and broke both times when that data was removed rather than when the
    // mechanism changed. The live declarations today are the three Angels of Delusion, whose
    // MAGNITUDE is pinned in rankings RC03; this test deliberately knows nothing about it.
    //
    // ASSERTS THE GATING, NOT THE AMOUNT. It used to require `>= 55`, which was a hidden pin on
    // `CONJUNCTIVE_SYNERGY_BONUS` — re-deriving that constant to 45 broke this test, which is not
    // a statement about whether conjunctive groups gate correctly. Same failure shape as MD06's
    // old hidden pin on `VORTEX_BASE`. The claim here is "all present pays, partial pays nothing".
    run('MF06: conjunctive synergy requires the whole group', () => {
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

    // MF07: Koleda's chain buff reaches a sub-DPS stunner at the sub-DPS share, not as a
    // carry. Norma against a copy of herself retagged as a plain attacker. [BUFF-11]
    run('MF07: chain buff into a sub-DPS stunner is paid at the sub-DPS share', () => {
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

    // MF08: the team element factor — the carry sets +-k; a native sub-DPS adds k/2 on-element, a
    // pseudo-DPS or borrowed (lumen) element half that; nothing when merely not weak; k/2 off when a
    // sub-DPS's element is resisted; sub-DPS together move it at most k/2; team order does not matter.
    // (owner, 2026-11-19) [ELEM-01]
    run('MF08: element factor — carry sets the rate, sub-DPS add or take a share; order-free', () => {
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
}
