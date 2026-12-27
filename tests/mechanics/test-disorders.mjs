// tests/mechanics/test-disorders.mjs (MD). Disorder supply, vortex, buildup, anomaly crit.

import { effectiveDisorderSupply, effectiveDisorderWeakSupply, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, scoreMapForBoss, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function disorders(context) {
    const { run, allUnits, bosses, roster } = context;
    const { traceLines } = makeMechanicsShared(context.allUnits);

    // MD01: disorder supply is MEASURED, not a constant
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
    run('MD01: Miyabi rises with the team disorder supply', () => {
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

    // MD02: cycling and polarity supply AGGREGATE against one need
    // The two disorder sources are independent and both real, so they must add. Pinned directly
    // via a polarity provider sharing Miyabi's exact elemental variant, so element cycling is
    // impossible (same variant -> no reaction) and forced polarity is the ONLY possible source —
    // if it did not enter the aggregate this team would have no disorder supply at all. See
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured for why a coverage-step
    // formulation cannot express this (it requires supply^2, deleting the appetite term).
    //
    // Two clones differing in exactly one field, per the MU03 lesson.
    run('MD02: forced polarity feeds the disorder need with no element cycling at all', () => {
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

    // MD03: a disorder is a TEAM event — any source satisfies any consumer
    // The needs side used to satisfy a `disorders` need only from the consumer's own reaction or
    // a teammate's `utility.disorders`, so a consumer that was not itself half of the cycling
    // pair read as unmet on a team swimming in disorders. See
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured. Latent on the live roster
    // (both real `scaling.disorders` units are anomaly agents), hence the synthetic consumer.
    run('MD03: a non-anomaly disorder consumer is credited for teammates cycling without it', () => {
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

    // MD04: elemental variants disorder with their own base element
    // A variant tracks a SEPARATE anomaly gauge, so Miyabi's frost genuinely reacts with plain
    // ice (documented on Soukaku's own entry). Two detectors disagreed and the live one compared
    // BASE elements, reading frost and ice as identical and zeroing Miyabi/Soukaku and
    // Miyabi/Promeia disorders entirely — the largest single mover in
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured.
    //
    // Control differs in exactly one field: a Soukaku clone handed Miyabi's own frost variant,
    // which genuinely should NOT disorder with her.
    run('MD04: an elemental variant disorders with its base element (Miyabi/Soukaku)', () => {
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

    // MD05: the two disorder supply curves have the shapes they claim
    // Pure arithmetic, asserted directly rather than through scores — a score-level test cannot
    // reach a team supply of 7 to prove the hard cap, and these are the properties the whole
    // model rests on. The two curves are DELIBERATELY different shapes; a future reader tempted
    // to unify them should find this red.
    run('MD05: disorder supply curves — consumer diminishes forever, boss weakness hard-caps', () => {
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

    // MD06: the vortex tier is the MEAN of the team's non-wind pool, not the MAX — and the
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
    run('MD06: vortex tier pools as a mean, and the vortex-carry gate reads the own element', () => {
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

    // MD07: Soukaku promotes to anomaly only when she is BACKFILLING a disorder partner.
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
    run('MD07: Soukaku plays anomaly only when nobody else partners Miyabi', () => {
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

    // MD08: a buildup buff reaches anomaly agents, and never reaches lumen.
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
    run('MD08: buildup buffs reach anomaly agents but never lumen', () => {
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

    // MD09: anomaly crit lands on covered anomaly damage — luminize included — and nowhere else.
    // `buffs["anomaly-crit:<element>"]` is a crit property of anomaly DAMAGE, not a proc-damage
    // buff: it reaches Remielle's luminize when her morph is covered, never a teammate whose
    // anomalies are another element. The proc-damage key keeps [LUM-02]. [BUFF-10]
    run('MD09: anomaly crit reaches covered luminize, not other elements; proc damage never reaches lumen', () => {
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

    // MD10: a DPS supplier's buff utilisation (gated by scaling.buffs) and the disorder-buff
    // scale on the implicit disorder bonus. [COH-05] [ANOM-02]
    run('MD10: DPS buff utilisation by scaling.buffs weight; disorder buffs scale implicit disorder', () => {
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
        // (b2) Phoenix's crit: a support that can't use it costs half a teammate, and Vivian's disorders
        // clear the procs it lands on. Vortexes keep them, and lumen is never cut. [BUFF-10]
        assert(util('Phoenix/Remielle/Velina', 'Phoenix') === 1, 'Phoenix: Velina and Remielle both use her crit in full');
        assert(util('Phoenix/Remielle/Vivian', 'Phoenix') < 1, "Phoenix: Vivian's disorders must cut her crit's reach");
        assert(util('Phoenix/Velina/Yuzuha', 'Phoenix') > util('Phoenix/Vivian/Yuzuha', 'Phoenix'),
            "Phoenix beside Yuzuha: Velina's vortexes must use her crit better than Vivian's disorders");
        // (c) A disorder-damage buff on the team scales a disorder participant's bonus.
        assert(scale('Kafka/Vivian/Yuzuha', 'Vivian') > scale('Kafka/Vivian/Astra', 'Vivian'),
            "Yuzuha's disorder buff raises Vivian's implicit disorder over Astra's none");
        // (d) A weight-1 damage tag is a third of a recipient: Ju Fufu's aftershock beside Orphie's
        // full one reads (1 + 1/3) / 2, so SAnby sits at 0.65 + 0.35 x 2/3. [BUFF-14]
        const sanbyJf = Number(/→ ([\d.]+)/.exec(at('Ju Fufu/SAnby/Orphie', /SAnby buffs: util/))[1]);
        assert(Math.abs(sanbyJf - (0.65 + 0.35 * 2 / 3)) < 0.002,
            `SAnby beside Ju Fufu (aftershock 1) and Orphie: want util 0.883, got ${sanbyJf}`);
    });

    // MD11: Non-anomaly teams unaffected by vortex on Horizon
    run('MD11: Attack/rupture teams on Scorched Horizon — no accidental vortex bonuses', () => {
        const teams = scoreForTeamString(
            'Lighter/Evelyn/Astra,Lycaon/Zhu Yuan/Nicole', allUnits);
        for (const b of withBosses(bosses, 'Horizon')) {
            const m = scoreMapForBoss(teams, b);
            for (const [label, s] of m) {
                assert(s > 0, `${b.name}: ${label} (${s}) should not be disqualified as a non-anomaly team`);
            }
        }
    });

    // MD12: Jane's vortex buff should create a bigger gap over Piper on Horizon than on Butcher.
    run('MD12: Jane vortex buff — Jane > Piper on Scorched Horizon', () => {
        const t = "Alice/Jane/Yuzuha,Alice/Piper/Yuzuha"
        let b = withBosses(bosses, 'Horizon').find(Boolean);
        let m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        let j = m.get('Alice / Jane Doe / Yuzuha');
        let p = m.get('Alice / Piper / Yuzuha');
        assert(j > p, `Horizon: Jane (${j}) should beat Piper (${p}) due to vortex buff`);
        const hdiff = j - p;
        b = withBosses(bosses, 'Butcher').find(Boolean);
        m = scoreMapForBoss(scoreForTeamString(t, allUnits), b);
        j = m.get('Alice / Jane Doe / Yuzuha');
        p = m.get('Alice / Piper / Yuzuha');
        const fdiff = j - p;
        assert(hdiff > fdiff, `Difference between Jane and Piper should be more pronounced on Horizon than Butcher because of vortex buff`);
    });
}
