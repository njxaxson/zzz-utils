// tests/mechanics/test-ultimates.mjs (MU). Ultimates.

import { getEffectiveScaling, scoreTeamForBoss } from '../../app/public/lib/common/team-scorer.js';
import { NEUTRAL_BOSS, assert, scoreForTeamString, withBosses } from '../../lib/scoring-test-utils.js';
import { makeMechanicsShared } from '../../lib/mechanics-shared.js';

export default function ultimates(context) {
    const { run, allUnits, bosses, roster } = context;
    const { traceLines, unitNamed } = makeMechanicsShared(context.allUnits);

    // MU01: no unit gets an ultimate need it did not declare
    // Pins that ultimate value flows through exactly two places — magnitude -> provision, and
    // `scaling.ultimates` -> need — with no manufactured floor bleeding into the second. Full
    // defect history: ../engine/ultimates-two-channel.md#never-fabricate-a-need.
    run('MU01: no unit has an ultimates need it did not declare', () => {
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

    // MU02: scaling and magnitude are independent and both count
    // Pins that provision (magnitude) and need (declared scaling.ultimates) ADD, rather than the
    // old override semantics where the annotated value replaced the magnitude-derived one. See
    // ../engine/ultimates-two-channel.md#the-channels-do-not-overlap-and-that-is-the-whole-point.
    // Synthesised: no shipped unit currently pairs ultimate:strong 4 with a scaling annotation.
    run('MU02: a same-magnitude carry that also scales on ultimates is worth more to Dialyn', () => {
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

    // MU03: ultimate magnitude is graded, not binary
    // Evelyn's ultimate:strong 1 (~4200%) must score above an unannotated ultimate (~3000-3600%)
    // through the provision channel alone, guarding the 1.0 -> 1.1 rung of ULTIMATE_MAGNITUDE.
    //
    // Compared against a CLONE of Evelyn with the annotation stripped, not a real unit — Evelyn
    // vs Ellen differ by ~90 points for unrelated reasons and would pass regardless (the "MU03
    // lesson", reused by several tests below). See
    // ../notes/known-pitfalls.md#a-test-that-cannot-fail-proves-nothing.
    run('MU03: ultimate magnitude is graded — annotating ultimate:strong 1 beats not annotating', () => {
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

    // MU04: a weak ultimate earns a FRACTION of a free ultimate, and a conditional strong lifts it
    // A weak ultimate (`ultimate:weak`, no `ultimate:strong`) is still a real hit, about half a
    // normal one, so a free ultimate is worth part, not nothing and not a penalty (owner,
    // 2026-11-17). [ULT-02] Synthetic clones differing in one field, per the MU03 lesson: the
    // gain from Dialyn's free ultimates is measured against a Dialyn copy without them.
    run('MU04: weak ultimates earn part of a free ultimate, and a conditional strong ultimate lifts it', () => {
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

    // MU05: partial ultimate coverage is priced by the FRACTION of the need met
    // Ju Fufu's `utility.ultimates: 1` must earn strictly less covering a scaling.ultimates 3
    // need than a 2 need — the "least hungry pays the most" ruling and the squared-ratio fix
    // (FRACTIONAL_COVERAGE_KEYS):
    // ../notes/adjudications.md#least-hungry-pays-the-most-is-correct-for-ultimates.
    //
    // Two clones of ONE unit differing in exactly that field, per the MU03 lesson.
    run('MU05: partial ultimate coverage is priced by fraction of need met', () => {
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

    // MU06: under-met ultimate scaling is a smaller bonus, never a penalty
    // Ultimates arrive naturally and only two units provision them, so wanting more than any
    // teammate supplies must never score worse than declaring no need at all — including a need
    // beyond what anyone in the roster covers. Full ruling:
    // ../notes/adjudications.md#annotating-an-ultimate-need-above-the-maximum-provision-is-intended.
    run('MU06: under-met ultimate scaling is a smaller bonus, never a penalty', () => {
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
            'the no-annotation clone must acquire no ultimates need (see MU01)');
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

    // MU07: an ultimate-damage buff (`buffs.ultimates`) is priced by the consumer's ultimate
    // frequency, not its size, at a share set by the part it plays, and is never read as an
    // ultimate provision. [BUFF-13] A chain-damage buff pays by percentage. [BUFF-03]
    // The suppliers are synthetic copies of Ju Fufu with pinned weights, so a roster change cannot break the rule.
    run('MU07: ultimate-damage buff — worth, double factor, role shares, not a provision', () => {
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
}
