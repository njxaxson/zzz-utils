/**
 * lib/ranking-asserts.js
 *
 * Assertions that say how big a difference they mean. Widths are rank bands (rankBandEpsilon) on
 * CALIBRATED scores, which is what the results page bands. Regenerate calibration before running.
 */

import { scoreTeamForBoss } from '../app/public/lib/common/team-scorer.js';
import { rankBandEpsilon } from '../app/public/lib/common/team-builder.js';
import { calibrate } from './calibration.js';
import { assert, scoreForTeamString } from './scoring-test-utils.js';

const COLUMN = 76;

/** The `matchups.js --debug` trace of one scored team, as lines. */
function debugLines(row) {
    const real = console.log;
    const lines = [];
    console.log = (...a) => lines.push(...a.join(' ').split('\n'));
    try { scoreTeamForBoss(row.team, row.boss, { debug: true }); }
    finally { console.log = real; }
    return lines;
}

function sideBySide(a, b) {
    const left = debugLines(a), right = debugLines(b);
    const rows = [];
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
        rows.push(`      ${(left[i] ?? '').slice(0, COLUMN).padEnd(COLUMN)} | ${(right[i] ?? '').slice(0, COLUMN)}`);
    }
    return rows.join('\n');
}

const show = row => `${row.label} ${row.cal.toFixed(1)}`;
/** How many bands `a` sits above `b`; negative when below. */
const bandsBetween = (a, b) => (a.cal - b.cal) / rankBandEpsilon(Math.max(a.cal, b.cal));

export function makeRankingAsserts({ allUnits, allTeamEntries, calibration }) {
    const bestByBoss = new Map();

    const rowFor = (label, team, boss) => {
        assert(calibration, 'calibration.json not found — run node generate-calibration.mjs');
        const trace = {};
        const raw = scoreTeamForBoss(team, boss, { trace });
        const cal = raw > 0 ? calibrate(raw, trace.carryArchetype, calibration) : raw;
        return { label, team, boss, raw, cal };
    };

    /** Scores one team spec on one boss. */
    const score = (spec, boss) => {
        const parsed = scoreForTeamString(spec, allUnits)[0];
        assert(parsed, `spec must parse to a legal team: ${spec}`);
        return rowFor(parsed.label, parsed.team, boss);
    };

    const best = boss => {
        if (!bestByBoss.has(boss)) {
            let top = null;
            for (const { label, team } of allTeamEntries) {
                const row = rowFor(label, team, boss);
                if (row.raw > 0 && (!top || row.cal > top.cal)) top = row;
            }
            assert(top, `${boss.name}: no viable team at all`);
            bestByBoss.set(boss, top);
        }
        return bestByBoss.get(boss);
    };

    // A failing comparison prints the gap and both teams' breakdowns.
    const compare = (a, b, ok, claim) => {
        assert(a.boss === b.boss, `cannot compare across bosses: ${a.boss.name} and ${b.boss.name}`);
        const gap = a.raw > 0 && b.raw > 0 ? bandsBetween(a, b) : null;
        if (gap !== null && ok(gap)) return;
        const why = gap === null ? 'a team is disqualified' : `gap is ${gap.toFixed(2)} bands`;
        assert(false, `${a.boss.name}: ${show(a)} ${claim} ${show(b)}: ${why}\n${sideBySide(a, b)}`);
    };

    const clearlyAbove = (a, b, { bands = 1 } = {}) =>
        compare(a, b, gap => gap >= bands, `must be at least ${bands} band(s) over`);
    const notBehind = (a, b, { bands = 0.5 } = {}) =>
        compare(a, b, gap => gap >= -bands, `must be no more than ${bands} band(s) under`);
    const sameBand = (a, b) => compare(a, b, gap => Math.abs(gap) <= 1, 'must share a band with');
    const edges = (a, b) => compare(a, b, gap => gap > 0 && gap <= 1, 'must be stronger than, in the same band as,');

    const nearBest = (spec, boss, { bands = 1 } = {}) => {
        const row = score(spec, boss), top = best(boss);
        compare(row, top, gap => -gap <= bands, `must be within ${bands} band(s) of the best team,`);
    };

    const farBelowBest = (spec, boss, { bands }) => {
        assert(bands > 0, 'farBelowBest needs a band count');
        const row = score(spec, boss);
        if (row.raw <= 0) return;                  // disqualified is as far below as it gets
        const top = best(boss);
        compare(row, top, gap => -gap >= bands, `must be at least ${bands} bands under the best team,`);
    };

    /** Steps are best first; an array is a tie. `steps` holds team specs. */
    const ladder = (boss, steps, options) => {
        const rungs = steps.map(step => [step].flat().map(spec => score(spec, boss)));
        rungs.forEach((rung, i) => {
            for (const [j, a] of rung.entries()) for (const b of rung.slice(j + 1)) sameBand(a, b);
            for (const upper of rung) for (const lower of rungs[i + 1] ?? []) notBehind(upper, lower, options);
        });
    };

    return { score, best, clearlyAbove, notBehind, sameBand, edges, nearBest, farBelowBest, ladder };
}
