// Top-teams board for boss walks: best team per *profile*, calibrated, with rating and best fillers.
// Profiles are defined in documentation/tooling/boss-walk.md [WALK-01].
//
//   node top-teams.mjs boss <id> [profiles=14] [variants=3] [--released]
//   node top-teams.mjs tiercheck [K=20] [--released]
//
// Default: every unit (available or not) under the preview calibration, which is what the walks use.
// --released: only available units, released calibration.
import { loadUnits, loadBosses, loadCalibration } from './lib/data.js';
import { buildTeams } from './lib/team-pipeline.js';
import { scoreTeamForBoss } from './app/public/lib/common/team-scorer.js';
import { calibrate } from './lib/calibration.js';
import { getStrengthRating } from './app/public/lib/common/strength-rating.js';

const args = process.argv.slice(2);
const released = args.includes('--released');
const [mode, arg, a2, a3] = args.filter(a => !a.startsWith('--'));

const DPS = ['attack', 'anomaly', 'rupture', 'armorer'];
const allUnits = await loadUnits();
const units = released ? allUnits.filter(u => u.available !== false) : allUnits;
const bosses = await loadBosses();
const cal = await loadCalibration({ preview: !released });
const { threeCharTeams, teamLabels } = buildTeams([...units], ['Nicole']);

// Profile = the team's damage dealers; stunners, supports and Orphie are fillers. [WALK-01]
function profileOf(team) {
    const names = team.map(u => u.name);
    if (team.every(u => u.faction === 'Angels of Delusion')) return { profile: 'FULL AoD (Aria/Nangong/Sunna)', fill: '—' };
    // Pyrois stays the main DPS beside two stunners, so this comes before the Norma + Roxy rule. [WALK-01]
    if (names.includes('Pyrois') && team.filter(u => u.tags.includes('stun')).length === 2) {
        return { profile: 'Pyrois + double stun', fill: names.filter(n => n !== 'Pyrois').join('/') };
    }
    // Norma and Roxy together carry the team, so the third unit is their filler, not the profile. [WALK-01]
    if (names.includes('Norma') && names.includes('Roxy')) {
        return { profile: 'Norma + Roxy', fill: names.filter(n => n !== 'Norma' && n !== 'Roxy').join('/') || '—' };
    }
    if (names.includes('Seed')) {
        const rest = names.filter(n => n !== 'Seed');
        const partner = names.includes('Cissia') ? 'Cissia' : names.includes('Orphie') ? 'Orphie' : null;
        return {
            profile: partner ? `Seed + ${partner}` : 'Seed + others',
            fill: rest.filter(n => n !== partner).join('/') || '—',
        };
    }
    if (names.includes('Remielle') && names.includes('Velina')) {
        const third = names.find(n => n !== 'Remielle' && n !== 'Velina');
        if (!['Phoenix', 'Aria', 'Promeia'].includes(third)) return { profile: 'Remielle + Velina + others', fill: third };
    }
    const dps = team.filter(u => u.name !== 'Orphie' && u.tags.some(t => DPS.includes(t))).map(u => u.name);
    return {
        profile: dps.join(' + ') || '(no DPS)',
        fill: names.filter(n => !dps.includes(n)).join('/') || '—',
    };
}

function scoreBoss(boss) {
    const rows = [];
    for (const label of teamLabels) {
        const team = threeCharTeams[label];
        const trace = {};
        const raw = scoreTeamForBoss(team, boss, { trace });
        if (!(raw > 0) || trace.disqualified) continue;
        const c = calibrate(raw, trace.carryArchetype, cal);
        rows.push({ team, raw, c, arch: trace.carryArchetype, ...profileOf(team) });
    }
    rows.sort((a, b) => b.c - a.c);
    rows.forEach((r, i) => r.rank = i + 1);
    return rows;
}

const rating = (c, team) => { try { return getStrengthRating(c, team).label; } catch { return ''; } };
const f = x => x.toFixed(1);

function header(boss) {
    const m = boss.mechanics ?? {};
    const list = x => (x?.length ? x.join(', ') : 'none');
    const shill = Object.entries(m.shill ?? {}).sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(', ') || 'none';
    const extras = [
        m.weak?.length && `weak to ${m.weak.join(', ')}`,
        m.debuffs && `debuffs ${Object.entries(m.debuffs).map(([k, v]) => `${k} ${v}`).join(', ')}`,
        m.control && `control ${m.control}`,
        m.chainParry && 'chain parry',
        m.freezable && 'freezable',
        m.shillIntensity && `shillIntensity ${m.shillIntensity}`,
        m['anomaly:state'] && `anomaly state ${m['anomaly:state']}`,
    ].filter(Boolean);
    return [
        `weak: ${list(m.weaknesses)} | resists: ${list(m.resistances)} | shill: ${shill}`,
        `assists: ${m.assists ?? 0} | favored: ${list(boss.favored)} | available: ${boss.available !== false}`
            + (extras.length ? ` | ${extras.join(', ')}` : ''),
    ];
}

if (mode === 'boss') {
    const boss = bosses.find(b => b.id === arg);
    if (!boss) { console.error(`Unknown boss "${arg}". Ids: ${bosses.map(b => b.id).join(', ')}`); process.exit(1); }
    const P = +a2 || 14, V = +a3 || 3;
    const rows = scoreBoss(boss);
    const byProfile = new Map();
    for (const r of rows) { if (!byProfile.has(r.profile)) byProfile.set(r.profile, []); byProfile.get(r.profile).push(r); }
    console.log(`${boss.name} — ${rows.length} viable teams, ${byProfile.size} profiles; top score ${f(rows[0].c)}`
        + ` [${released ? 'released' : 'preview'} calibration]`);
    for (const line of header(boss)) console.log(`  ${line}`);
    let i = 0;
    for (const [p, list] of byProfile) {
        if (i++ >= P) break;
        const b = list[0];
        const vs = list.slice(0, V).map(r => `${r.fill} ${f(r.c)}`).join(' | ');
        console.log(`${String(i).padStart(2)}. #${String(b.rank).padEnd(4)} ${f(b.c).padStart(6)} ${rating(b.c, b.team).padEnd(9)} ${p}  [${b.arch}]  (${list.length} variants)`);
        console.log(`        ${vs}`);
    }
} else if (mode === 'tiercheck') {
    // Units below T1.5 appearing in each boss's top K teams (walk premise: top teams are T0–T1.5).
    const K = +arg || 20;
    for (const boss of bosses) {
        const hits = new Map();
        for (const r of scoreBoss(boss).slice(0, K)) for (const u of r.team) if (u.tier > 1.5) {
            const h = hits.get(u.name) ?? { tier: u.tier, best: r.rank, n: 0 }; h.n++; hits.set(u.name, h);
        }
        const s = [...hits].map(([n, h]) => `${n} (T${h.tier}, best #${h.best}, ${h.n}x)`).join('; ');
        console.log(`${boss.id.padEnd(12)} ${s || 'clean'}`);
    }
} else {
    console.error('Usage: node top-teams.mjs boss <id> [profiles] [variants] [--released] | tiercheck [K] [--released]');
    process.exit(1);
}
