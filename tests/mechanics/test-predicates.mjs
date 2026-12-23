// tests/mechanics/test-predicates.mjs (MP). Conditionals, predicates, UnitContext, tier shift, faction join.

import { UnitContext, archetypeSpecMatches, evaluatePredicate, getEffectiveRoles, getElement, getSelfBuffSpecs, getTeammateBuffs, hasSubDPSRole, isCodependent, isDPS, isOnField, isStun, isSupport, parseArchetypeSpec, resolveConditionalValue, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { isValidTeam, joinsOn } from '../../app/public/lib/common/team-builder.js';
import { NEUTRAL_BOSS, assert, filterIncludeOneOf, scoreForTeamString, scoreMapForBoss, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function predicates(context) {
    const { run, allUnits, bosses, allTeamEntries, roster } = context;
    const { unitNamed } = makeMechanicsShared(context.allUnits);

    // MP01: Unified conditional framework — recipient-scoped + team-scoped
    // Koleda's P6 narrow buff: armorers receive Laceration, everyone else CD (recipient-scoped
    // `role` predicate). Remielle's ATK curve scales with anomaly count (team-scoped).
    run('MP01: conditional framework resolves per-recipient and per-team', () => {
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

    // MP02: Pyrois's damage["ultimate:strong"] activates only with a wind-anomaly teammate,
    // `{ when: { hasUnit: "anomaly:wind" } }` — a colon-qualified hasUnit matches by effective
    // role + element, so Roxy (wind pseudo-anomaly) triggers it but ether-anomaly Vivian does not.
    run('MP02: hasUnit "anomaly:wind" predicate (Pyrois ultimate)', () => {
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

    // MP03: an anomaly PROC source reacts even without an anomaly role
    // MUTATION TEST. Reaction partners used to be enumerated as anomaly-ROLE agents only, so a
    // `utility["anomaly:<element>"]` proc supplier without the role contributed nothing — see
    // ../notes/lessons-learned.md#disorder-supply-was-never-measured. Latent today (Alice is the
    // only holder, and her own element already supplies as an agent), hence the synthetic
    // enabler.
    run('MP03: a non-anomaly unit with utility[anomaly:<el>] completes a reaction', () => {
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

    // MP04: a conditional buff can declare that not firing is not a failure.
    //
    // A team-scoped conditional buff is normally charged when it lands below its maximum — the
    // squared-gap penalty. That is right for Remielle and Phoenix, whose conditional buff IS the
    // codependency: a Remielle who is the only anomaly agent has failed at the thing she is for.
    //
    // It is wrong for a generalist support who merely happens to help anomaly teams. `optional`
    // is how the data says so. Both halves are asserted, because a test that only checks the
    // opt-out cannot tell "the flag works" from "the penalty stopped firing entirely". [PRED-01]
    run('MP04: an `optional` conditional buff is not charged for failing to fire', () => {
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

    // MP05: `hasRole` counts EFFECTIVE roles, optionally narrowed by element
    // `countTag` could not express "a second electric attacker": it counts a raw tag in a vacuum
    // and understands neither pseudo-roles nor element. Both directions are asserted — a test that
    // only checks the match cannot tell "the element filter works" from "the predicate always
    // passes". Self is counted, matching `countTag`. [PRED-03]
    run('MP05: hasRole counts effective roles and honours the element qualifier', () => {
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

    // MP06: scoring resolves onto a UnitContext and never writes to `units.json` data
    //
    // The engine used to hang `_activatedRoles`, `_resolvedDamage` and four more off the shared
    // unit objects, cleaning them off again on each of four exit paths. Nothing pinned that, and
    // there was no try/finally — a throw mid-scoring left stale roles on the roster for the NEXT
    // call to read. This test pins the replacement. [CTX-01]
    run('MP06: scoring resolves onto a UnitContext, leaving units.json data untouched', () => {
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

    // MP07: a self-targeted buff reaches its owner only, priced as the same teammate buff
    //
    // Severian's passive gives HIMSELF +30% DMG beside another wind unit. Spelled as a
    // `buffs.dmg` with `target: "self"`, it must pay him exactly what a teammate's `dmg: 3` would,
    // reach nobody else, and cost nothing when it does not fire. [BUFF-09]
    run('MP07: a self-targeted buff reaches its owner only, priced as the same teammate buff', () => {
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

    // MP08: qualified archetype declarations, and the idle pseudo-role cap they feed.
    // `rupture:!ice` avoids every rupture carry except an ice one; a variant counts as its base
    // element and can be negated on its own. An idle DPS pseudo-role caps cohesion only on a
    // NEUTRAL carry — intended needs no cap, avoided is charged flat by archetype fit. [ARCH-06]
    // [TWM-03]
    run('MP08: archetype qualifiers parse and match; an idle pseudo-role is capped only on a neutral carry', () => {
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

    // MP09: `minRank`, `othersReact`, and what a `codependent` value means. [PRED-04] [CODEP-04]
    run('MP09: minRank and othersReact predicates; codependent value forms', () => {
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

    // MP10: `tag` reads the recipient's NATIVE tags, so a pseudo-role never qualifies. [PRED-05]
    run('MP10: tag predicate — native class only, recipient-scoped', () => {
        const spec = { cases: [{ when: { tag: 'stun' }, value: 2 }, { value: 0 }] };
        const [norma, nangong, caesar, claret] = ['Norma', 'Nangong', 'Caesar', 'Claret'].map(unitNamed);
        const at = consumer => resolveConditionalValue(spec, { team: [claret, consumer], self: claret, consumer });

        assert(getEffectiveRoles(caesar).includes('stun'), 'fixture: Caesar must carry an effective stun role');
        assert(at(norma) === 2 && at(nangong) === 2, 'native stunners receive it');
        assert(at(caesar) === 0, 'a stun pseudo-role does not');
        assert(resolveConditionalValue(spec, { team: [claret], self: claret, consumer: null }) === 0,
            'with no consumer it falls through to the default');
    });

    // MP11: tier shift — the engine scores a unit at mechanics.tiershift; the displayed tier is
    // untouched. A shifted unit scores exactly as an unshifted copy whose tier IS the shift. [PIPE-09]
    run('MP11: tier shift — scored as the shifted tier, displayed tier unchanged', () => {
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

    // MP12: a faction join is met by any teammate of that faction, whether or not the teammate
    // joins on faction itself (Sunna joins Aria). [TEAM-01]
    run('MP12: faction join — met by any same-faction teammate', () => {
        const all = allUnits;
        const misses = [];
        for (const x of all) for (const y of all) {
            if (x.id === y.id || !x.faction || x.faction !== y.faction || !x.join?.includes('faction')) continue;
            if (!joinsOn(x, y)) misses.push(`${x.name}->${y.name}`);
        }
        assert(misses.length === 0, `faction joins that never fire: ${misses.join(', ')}`);
        assert(isValidTeam(unitNamed('Aria'), unitNamed('Sunna')), 'Aria/Sunna must be a valid duo');
    });

    // MP13: Burnice's pseudoRole (`subdps` by default, promoting to primary anomaly DPS when
    // Velina is absent) means Burnice/Velina/Yuzuha (DPS/subDPS/support) should beat
    // Burnice/Vivian/Yuzuha (subDPS/subDPS/support) by claiming the primary-DPS tier multiplier,
    // while Burnice/Promeia/Yuzuha lands in the same ballpark (Burnice reverts, Promeia carries).
    run('MP13: Burnice notPresent:velina conditional subdps (Neutral)', () => {
        for (const b of withBosses(bosses, 'Neutral')) {
            const parsed = scoreForTeamString(
                'Burnice/Velina/Yuzuha,Burnice/Vivian/Yuzuha,Burnice/Promeia/Yuzuha',
                allUnits
            );
            const m = scoreMapForBoss(parsed, b);
            const bvey = m.get('Burnice / Velina / Yuzuha');
            const bvy = m.get('Burnice / Vivian / Yuzuha');
            const bpy = m.get('Burnice / Promeia / Yuzuha');
            assert(bvey > bvy * 1.25,
                `${b.name}: BVeY (${bvey?.toFixed(1)}) should meaningfully outscore BVY (${bvy?.toFixed(1)}) — Burnice's DPS promotion via notPresent:velina`);
            assert(bpy > bvey * 0.80 && bpy < bvey * 1.20,
                `${b.name}: BPY (${bpy?.toFixed(1)}) should be in the same tier as BVeY (${bvey?.toFixed(1)}) — Burnice reverts to subdps, Promeia is primary`);
        }
    });

    // MP14: Pyrois's ultimate:weak earns only a fraction of Dialyn's free ultimates; a
    // wind-anomaly teammate's conditional ultimate:strong lifts him to a full one. The margin was
    // 30 while weak earned 0; re-pinned at 15 when weak became 0.4 (owner, 2026-11-17). [ULT-02]
    run('MP14: wind anomaly un-suppresses Dialyn provision for Pyrois (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'roxy')) return;
        for (const b of withBosses(bosses, 'Neutral')) { 
            const withWind = scoreForTeamString('Dialyn/Pyrois/Roxy', allUnits, { preview: true })[0];
            const noWind = scoreForTeamString('Dialyn/Pyrois/Trigger', allUnits)[0];
            const ws = scoreTeamForBoss(withWind.team, b, {});
            const ns = scoreTeamForBoss(noWind.team, b, {});
            assert(ws > ns + 15,
                `Dialyn/Pyrois/Roxy (${ws?.toFixed(1)}) should beat Dialyn/Pyrois/Trigger (${ns?.toFixed(1)}) by a nice margin — wind unlocks Pyrois's stronger ultimates`);
        }
    });

    // MP15: Sigrid's scaling["anomaly:wind"]:1 passive must NOT inhibit her with no wind
    // source present — a wind-less team must still be strong, with a wind source only a bonus.
    run('MP15: Sigrid not penalized without wind anomaly (Neutral)', () => {
        if (!allUnits.find(u => u.id === 'sigrid')) return;
        for (const b of withBosses(bosses, 'Neutral')) {
            const noWind = scoreForTeamString('Lighter/Sigrid/Astra', allUnits, { preview: true })[0];
            const ns = scoreTeamForBoss(noWind.team, b, {});
            assert(ns > 340,
                `Lighter/Sigrid/Astra should still be strong (no wind penalty), got ${ns?.toFixed(1)}`);
            const wind = scoreForTeamString('Roxy/Sigrid/Astra', allUnits, { preview: true })[0];
            const ws = scoreTeamForBoss(wind.team, b, {});
            assert(ws > ns,
                `Roxy/Sigrid/Astra (${ws?.toFixed(1)}) should beat the wind-less line (${ns?.toFixed(1)}) — mild wind bonus`);
        }
    });
}
