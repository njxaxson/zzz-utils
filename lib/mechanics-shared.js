// Helpers used by several mechanics suites.

import { scoreTeamForBoss } from '../app/public/lib/common/team-scorer.js';
import { assert } from './scoring-test-utils.js';

export function makeMechanicsShared(allUnits) {
    // Debug lines from one scored team, and synthetic clones.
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

    return { traceLines, unitNamed, cloneAs };
}
