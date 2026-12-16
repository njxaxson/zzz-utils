/**
 * Pull Recommendations Engine
 * Shared analysis logic for gap detection and recommendation scoring.
 * Used by both the web UI (pull-recommendations.js) and CLI debug tool (pull-debug.js).
 */

import { ELEMENTS, DPS_ROLES, STAT_KEYS } from './constants.js';
import {
    getElement,
    getElementVariant,
    getEffectiveScaling,
    getEffectiveRoles,
    evaluatePredicate,
    resolveConditionalValue,
    isConditionalSpec,
    isTeamScopedConditional,
    isCodependent,
    maxConditionalValue,
    getMaxBurstWeight,
    getTeammateBuffs,
    getSelfBuffSpecs,
    archetypeSpecMatches,
    stunMultiplierWeight,
    scoringTier
} from './team-scorer.js';
import { getTeams, isValidTeam, joinsOn } from './team-builder.js';

export { ELEMENTS };
export const DPS_ARCHETYPES = DPS_ROLES;

const NATURALLY_AVAILABLE_KEYS = new Set(['chains', 'ultimates']);
// Base stats: a teammate can buff one of these but can never supply the stat itself, so an
// unmet `scaling.ap` is not a missing partner. Sourced from constants.js so this and the
// `mechanics.stats` block cannot drift apart.
const FOUNDATIONAL_STAT_KEYS = new Set(STAT_KEYS);
// `greedy` (wants the stun window to itself) can never be supplied by a teammate, so it's
// skipped rather than producing a nameless "Needs  to reach full potential".
const CODEPENDENT_SKIP_KEYS = new Set([
    ...NATURALLY_AVAILABLE_KEYS, ...FOUNDATIONAL_STAT_KEYS, 'codependent', 'buffs', 'greedy', 'dominant'
]);

// A real team need, handled by anomalyProcSupply() below rather than skipped.
const ANOMALY_SCALING_KEY = 'anomaly';

export function tierToQuality(tier) {
    if (tier <= 0) return 95;
    if (tier <= 0.5) return 75;
    if (tier <= 1.0) return 55;
    if (tier <= 1.5) return 40;
    if (tier <= 2.5) return 25;
    return 10;
}

export function qualityLabel(q) {
    if (q >= 95) return 'Elite';
    if (q >= 75) return 'Strong';
    if (q >= 55) return 'Decent';
    if (q >= 40) return 'Borderline';
    if (q >= 25) return 'Weak';
    if (q >= 10) return 'Marginal';
    return 'None';
}

export function getBestTier(units) {
    if (units.length === 0) return null;
    return Math.min(...units.map(u => u.tier));
}

// Unconditional pseudoRole entries (plain strings) — always active regardless of team context.
function unconditionalPseudo(unit) {
    const pr = unit.mechanics?.pseudoRole;
    if (!Array.isArray(pr)) return [];
    return pr.filter(e => typeof e === 'string');
}

// True if tags include a DPS archetype, or pseudoRole unconditionally contains both `dps`
// and an archetype (e.g. Claret: defense-tagged but built as a primary attack DPS).
export function hasDPSRole(unit) {
    if (DPS_ARCHETYPES.some(a => unit.tags.includes(a))) return true;
    const p = unconditionalPseudo(unit);
    return p.includes('dps') && p.some(r => DPS_ARCHETYPES.includes(r));
}

// The archetype tag for a primary-DPS unit, or null. Tag takes precedence over pseudoRole,
// which requires an unconditional `dps` marker.
export function getPrimaryDPSArchetype(unit) {
    const tagArch = DPS_ARCHETYPES.find(a => unit.tags.includes(a));
    if (tagArch) return tagArch;
    const p = unconditionalPseudo(unit);
    if (!p.includes('dps')) return null;
    return DPS_ARCHETYPES.find(a => p.includes(a)) ?? null;
}

// Delegates to the scorer's `evaluatePredicate` rather than forking it: one vocabulary, one
// implementation, so a new predicate key cannot be understood here and not there. The no-team
// defaults that used to be spelled out inline (Yanagi → primary DPS, Burnice → subdps) are now
// the shared evaluator's documented behaviour for an absent team. [PRED-03]
//
// `team` here is a ROSTER and may or may not already contain `unit`; the shared evaluator counts
// self exactly once, so normalise instead of adding a separate self-count.
export function isSubdps(unit, team = null) {
    const pr = unit.mechanics?.pseudoRole;
    if (!Array.isArray(pr)) return false;
    const ctxTeam = team === null ? undefined : [unit, ...team.filter(u => u.id !== unit.id)];
    return pr.some(entry => {
        const role = typeof entry === 'string' ? entry : entry?.role;
        if (role !== 'subdps') return false;
        if (typeof entry === 'string' || !entry?.when) return true;
        return evaluatePredicate(entry.when, { team: ctxTeam, self: unit, consumer: null });
    });
}

// The carry archetypes a sub-DPS backs: its archetype tags, or for an untagged stunner (Roxy,
// Norma) the archetypes it joins. [GAP-05]
export function subdpsArchetypes(unit) {
    const tagged = DPS_ARCHETYPES.filter(a => unit.tags.includes(a));
    if (tagged.length > 0) return tagged;
    return (unit.join || []).filter(j => DPS_ARCHETYPES.includes(j));
}

export function isTitled(unit) {
    return unit.tags.includes('title');
}

const acquiredBy = (unit, how) => (unit.acquisition ?? []).includes(how);

// Never a pull: loss-pool and starter units, and anything at T2 or below. [PULL-09]
export function isPullCandidate(unit) {
    return !acquiredBy(unit, 'loss-pool') && !acquiredBy(unit, 'starter') && unit.tier < 2;
}

// T1.5 and free (holiday giveaway) units are pulls only to complete a pairing. [PULL-09]
const isNarrowPull = (unit) => unit.tier >= NARROW_TIER || acquiredBy(unit, 'free');

// Owned units this weak are never the basis of a suggestion. [PULL-09]
const isWorthBuildingOn = (unit) => unit.tier < 2;

// T1.5 is a pull only to complete a pairing with owned units. [PULL-09]
const NARROW_TIER = 1.5;
const PAIRING_GAP = /^(mech-synergy-|synergy-|ladder-)/;

export function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

export function getUnitElement(unit) {
    return getElement(unit) || 'unknown';
}

// Variant-aware (Miyabi's frost disorders with plain ice) — must agree with computeAnomalyReactions.
function getDisorderElement(unit) {
    return getElementVariant(unit) || 'unknown';
}

// Team legality against the owned roster: can two units share a real 3-unit team, with an owned
// unit in the third slot? The third may not belong to another archetype, and no member may
// declare the carry's archetype in `archetypes.avoid`. [PULL-07]
export function makeTeamLegality(ownedUnits, allUnits = ownedUnits) {
    const cache = new Map();
    const isCarry = makeRosterCarry(ownedUnits);
    const carryArchetype = (u) => (isCarry(u) ? getPrimaryDPSArchetype(u) : null);
    // Qualified declarations (`rupture:!ice`) are read against the carry itself. [ARCH-06]
    const avoids = (u, arch, carry) => !!arch
        && (u.mechanics?.archetypes?.avoid ?? []).some(spec => archetypeSpecMatches(spec, [arch], carry));

    // Is there a third (owned, unless another pool is given) that makes a legal team with a and
    // b and passes `accept`?
    function hasLegalThird(a, b, accept, thirds = ownedUnits) {
        const arch = carryArchetype(a) ?? carryArchetype(b);
        const carry = carryArchetype(a) ? a : b;
        if (avoids(a, arch, carry) || avoids(b, arch, carry)) return false;
        return thirds.some(t => {
            if (t.id === a.id || t.id === b.id) return false;
            const tArch = getPrimaryDPSArchetype(t);
            if (arch && tArch && tArch !== arch) return false;
            if (avoids(t, arch, carry)) return false;
            return isLegalTrio(a, b, t) && accept(t);
        });
    }

    function canShareTeam(a, b) {
        if (a.id === b.id) return false;
        const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
        if (!cache.has(key)) cache.set(key, hasLegalThird(a, b, () => true));
        return cache.get(key);
    }

    // Could these two share a team once the third is pulled too? For a slot the roster has no
    // premium unit in, the owned third is no test. [PULL-07]
    function couldShareTeam(a, b) {
        if (a.id === b.id) return false;
        const key = `any:${a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`}`;
        if (!cache.has(key)) cache.set(key, hasLegalThird(a, b, () => true, allUnits));
        return cache.get(key);
    }

    // Can x play for carry y? x joins y through the owned roster, joins y directly with a third
    // still to pull, or is flex 2+ beside a legal pair. Every detector asks this. [PULL-07]
    function serves(x, y) {
        if (joinsToward(x, y)) return true;
        if (offAnomalyStunner(x, y) || stunnerOffIntent(x, y)) return false;
        return (joinsOn(x, y) || isPullFlex(x)) && couldShareTeam(x, y);
    }

    // Is x built for y's archetype: intended, or a support whose top buff lands there (an
    // alternate)? Gates the non-directional bridge below. [PULL-07] [PULL-14]
    function intendsFor(x, y) {
        const arch = carryArchetype(y);
        if (!arch) return false;
        if ((x.mechanics?.archetypes?.intended ?? []).some(spec => archetypeSpecMatches(spec, [arch], y))) return true;
        return isSupportSlot(x) && topBuffLands(x, arch);
    }

    // Can x be used for y: x joins y and an owned third makes it legal; or an
    // owned third better than T2 makes the three legal and x or the third is built for y's
    // archetype. Trigger serves Sunbringer beside Rina, never beside Anby or Claret; Lighter
    // never beside Caesar. [PULL-07]
    function joinsToward(x, y) {
        if (x.id === y.id) return false;
        if (offAnomalyStunner(x, y) || offAnomalyStunner(y, x)) return false;
        if (stunnerOffIntent(x, y) || stunnerOffIntent(y, x)) return false;
        const key = `${x.id}>${y.id}`;
        if (!cache.has(key)) {
            cache.set(key, joinsOn(x, y)
                ? canShareTeam(x, y)
                : hasLegalThird(x, y, t => t.tier < BRIDGE_TIER && (intendsFor(x, y) || intendsFor(t, y))));
        }
        return cache.get(key);
    }

    // Only a stunner that joins on `anomaly` (Lycaon, Nangong) is for an anomaly carry. [PULL-07]
    function offAnomalyStunner(s, c) {
        return s.tags.includes('stun') && !s.join.includes('anomaly')
            && getPrimaryDPSArchetype(c) === 'anomaly';
    }

    // A stunner, support or defense unit declaring `archetypes.intended` is for those carries only,
    // whatever the third, unless flex 2+ says its kit travels: Nangong is an anomaly stunner,
    // Cecilia an attack support; Yuzuha (flex 2) still supports attack. [PULL-07]
    function stunnerOffIntent(s, c) {
        const arch = getPrimaryDPSArchetype(c);
        const intended = s.mechanics?.archetypes?.intended;
        const slot = ['stun', 'support', 'defense'].some(t => s.tags.includes(t)) && !hasDPSRole(s);
        if (!(slot && !!arch && !!intended && !intended.includes(arch) && !isPullFlex(s))) return false;
        // A support whose top buff lands there is an alternate, not off-intent. [PULL-14]
        return !(isSupportSlot(s) && topBuffLands(s, arch));
    }

    const carriesByArch = {};
    for (const arch of DPS_ARCHETYPES) {
        carriesByArch[arch] = ownedUnits.filter(u => carryArchetype(u) === arch);
    }

    // Can this unit play for at least one owned carry of `arch`?
    function canFieldWith(unit, arch) {
        return carriesByArch[arch].some(c => serves(unit, c));
    }

    return { canShareTeam, couldShareTeam, serves, joinsToward, canFieldWith, carriesByArch, isCarry };
}

// A third unit that makes a team legal must be better than T2 to be a basis for a pull. [PULL-07]
const BRIDGE_TIER = 2;

// Flex 2+ units join any pair that joins both ways, as the roster's FLEX does. [PULL-09]
const PULL_FLEX_WEIGHT = 2;
const isPullFlex = (u) => (u.flex ?? 0) >= PULL_FLEX_WEIGHT;
function isLegalTrio(a, b, t) {
    return isValidTeam(a, b, t)
        || (isPullFlex(t) && isValidTeam(a, b))
        || (isPullFlex(a) && isValidTeam(b, t))
        || (isPullFlex(b) && isValidTeam(a, t));
}

// A card answers a gap; its ladder is the strength of each recommendation: how many of your open
// gaps a unit fills, how large they are, how well a stunner or support fits your carries (Roxy over
// Norma for Sunbringer), then resolved tier (tiershift: Severian plays T0). Two or more extra gaps
// is `>>`; any other difference is `>`; otherwise an unordered rung `[A, B]`. [PULL-11]
const LADDER_GAP_STEP = 40;
const LADDER_FIT_STEP = 5;
const ladderKey = (u, gapsFilled) => {
    const e = { n: 0, size: 0, fit: 0, synergy: false, held: false, clash: false, alt: false, ...gapsFilled.get(u.id) };
    // A held codependent has not earned her tiershift; a clash costs a full tier. [PULL-11]
    return { ...e, tier: (e.held ? u.tier : scoringTier(u)) + (e.clash ? 1 : 0) };
};
// A card's view: only gaps at least half its own size count, so a 20-point Sub-DPS slot
// doesn't lift Norma over Dialyn on a 70-point stunner card. [PULL-11]
// A card's alternates (supports not built for its archetype) sit below everyone else on it. [PULL-14]
// The role a gap fills: a carry, a sub-DPS partner, a stunner or a support. [PULL-11]
function gapRole(gap) {
    return /^(dps|depth|element)-/.test(gap.id) ? 'carry' : /^(subdps-|anomaly-partner)/.test(gap.id) ? 'partner'
        : /^stunner/.test(gap.id) ? 'stunner' : /^support/.test(gap.id) ? 'support' : gap.id;
}
// Only gaps in the card's own role count: Cissia's Electric DPS gap says nothing about her as an
// attack sub-DPS. [PULL-11]
function ladderView(gapsFilled, cardScore, alternates = null, role = null) {
    const view = new Map();
    for (const [id, e] of gapsFilled) {
        const counted = (e.scores ?? []).filter((x, i) => x >= cardScore / 2 && (role === null || e.roles?.[i] === role));
        view.set(id, { ...e, n: counted.length, size: counted.reduce((a, b) => a + b, 0), alt: !!alternates?.has(id) });
    }
    return view;
}
// Half a tier for the clearly best fit on a stunner or support card (fit is a weak signal,
// PULL-027), or a DPS with synergy to a unit you own (Sigrid with Norma). A clear fit joins the
// rung at its new tier ([Dialyn, Norma, Ju Fufu] for Yixuan); a decisive one (LADDER_FIT_DECISIVE×
// the next) or a synergy lift takes a rung of its own (Roxy for Sunbringer). [PULL-11]
const LADDER_FIT_DECISIVE = 1.5;
function fitVerdict(fits) {
    const f = [...fits].sort((a, b) => b - a);
    if (f.length < 2 || f[0] - f[1] < LADDER_FIT_STEP) return null;
    return f[0] >= LADDER_FIT_DECISIVE * f[1] ? 'own' : 'merge';
}
function liftedUnits(units, gapsFilled) {
    const lifted = new Map(units.filter(u => ladderKey(u, gapsFilled).synergy).map(u => [u.id, 'own']));
    const fits = units.map(u => ladderKey(u, gapsFilled).fit);
    const verdict = fitVerdict(fits);
    if (verdict) {
        const top = Math.max(...fits);
        for (const u of units) if (ladderKey(u, gapsFilled).fit === top) lifted.set(u.id, verdict);
    }
    return lifted;
}
// Gap size only counts when clear-cut: bands open at the largest and close LADDER_GAP_STEP below.
function sizeBands(units, gapsFilled) {
    const band = new Map();
    let top = null, i = -1;
    for (const u of [...units].sort((a, b) => ladderKey(b, gapsFilled).size - ladderKey(a, gapsFilled).size)) {
        const size = ladderKey(u, gapsFilled).size;
        if (top === null || top - size >= LADDER_GAP_STEP) { top = size; i++; }
        band.set(u.id, i);
    }
    return band;
}
// Order: open gaps filled, gap size (banded), then resolved tier with the lift. [PULL-11]
function ladderSort(units, gapsFilled) {
    const lifted = liftedUnits(units, gapsFilled), band = sizeBands(units, gapsFilled);
    const k = (u) => ladderKey(u, gapsFilled);
    const eff = (u) => k(u).tier - (lifted.has(u.id) ? 0.5 : 0);
    const own = (u) => (lifted.get(u.id) === 'own' ? 1 : 0);
    return [...units].sort((a, b) => k(a).held - k(b).held || k(a).alt - k(b).alt || k(b).n - k(a).n || band.get(a.id) - band.get(b.id)
        || eff(a) - eff(b) || own(b) - own(a) || k(a).tier - k(b).tier);
}
function ladderRungs(units, gapsFilled = new Map()) {
    const rungs = [];
    const lifted = liftedUnits(units, gapsFilled), band = sizeBands(units, gapsFilled);
    for (const u of ladderSort(units, gapsFilled)) {
        const base = ladderKey(u, gapsFilled);
        const k = { ...base, band: band.get(u.id), own: lifted.get(u.id) === 'own', tier: base.tier - (lifted.has(u.id) ? 0.5 : 0) };
        const last = rungs.at(-1);
        if (last && last.held === k.held && last.alt === k.alt && last.n === k.n && last.band === k.band && last.own === k.own
            && last.tier === k.tier) last.units.push(u);
        else rungs.push({ ...k, units: [u] });
    }
    // Nothing mechanical separates anyone and all share one archetype: a void hunter or
    // grandmaster goes first. Across archetypes (Yixuan, Aria) a title decides nothing. [PULL-11]
    const archetypes = new Set(rungs[0]?.units.map(u => hasDPSRole(u) ? getPrimaryDPSArchetype(u) : null));
    if (rungs.length === 1 && archetypes.size === 1) {
        const titled = rungs[0].units.filter(isTitled), rest = rungs[0].units.filter(u => !isTitled(u));
        if (titled.length && rest.length) return [{ units: titled }, { units: rest }];
    }
    return rungs;
}
function ladderOrder(units, gapsFilled = new Map()) {
    return ladderRungs(units, gapsFilled).flatMap(r => r.units);
}
function gapLadder(units, gapsFilled = new Map()) {
    return ladderRungs(units, gapsFilled).map((r, i) => {
        const names = r.units.map(u => u.name);
        const rung = names.length > 1 ? `[${names.join(', ')}]` : names[0];
        return i === 0 ? rung : `> ${rung}`; // only `>`: users misread `>>`. [PULL-11]
    }).join(' ');
}

// Two or more element lines become one: "You have no (optimal) DPS options for Ice, Fire, and
// Physical content". "optimal" when any of them has only A-rank options. [PULL-13]
const ELEMENT_NAMES = 'Ice|Fire|Electric|Ether|Physical|Wind';
const NO_OPTIONS = new RegExp(`^You have no DPS options for (${ELEMENT_NAMES}) content$`);
const ONLY_RANK = new RegExp(`^You have only .+ (${ELEMENT_NAMES}) DPS$`);
function mergeElementLines(reasons) {
    const hits = reasons.map((r, i) => ({ r, i, none: NO_OPTIONS.exec(r.reason)?.[1], weak: ONLY_RANK.exec(r.reason)?.[1] }))
        .filter(h => h.none || h.weak);
    if (hits.length < 2) return;
    const els = [...hits.filter(h => h.none).map(h => h.none), ...hits.filter(h => h.weak).map(h => h.weak)];
    const list = els.length === 2 ? els.join(' and ') : `${els.slice(0, -1).join(', ')}, and ${els.at(-1)}`;
    const rank = (p) => ['Low', 'Medium', 'High'].indexOf(p);
    const priority = hits.map(h => h.r.priority).reduce((b, p) => (rank(p) > rank(b) ? p : b));
    const merged = { reason: `You have no ${hits.some(h => h.weak) ? 'optimal ' : ''}DPS options for ${list} content`, priority };
    const first = hits[0].i;
    for (const h of [...hits].reverse()) reasons.splice(h.i, 1);
    reasons.splice(first, 0, merged);
}

// Defensive is the better assist: a defensive carry can stand in for an evasive one, not the
// reverse. [GAP-09]
const ASSIST_RANK = { 'assist:evasive': 1, 'assist:defensive': 2 };
function assistRank(unit) {
    return Math.max(0, ...unit.tags.map(t => ASSIST_RANK[t] ?? 0));
}

// Can this unit lead a team? An owned unit with a conditional sub-DPS role is read against the
// legal teams this roster can field, not in a vacuum: Burnice carries beside an owned Velina.
// Anyone else takes the no-team default. [GAP-07]
//
// `forAssist` asks on behalf of a candidate: a promotion only stands in for a candidate whose
// assist is no better than the promoted unit's. [GAP-09]
function makeRosterCarry(ownedUnits) {
    const owned = new Set(ownedUnits.map(u => u.id));
    const conditional = u => (u.mechanics?.pseudoRole ?? [])
        .some(e => typeof e === 'object' && e?.role === 'subdps' && e.when);
    let teams = null;
    const cache = new Map(); // unitId → { base, promoted }
    return (u, forAssist = 0) => {
        if (!cache.has(u.id)) {
            const base = !isSubdps(u);
            let promoted = false;
            if (owned.has(u.id) && conditional(u)) {
                teams ??= Object.values(getTeams(ownedUnits)).filter(t => t.length === 3);
                const own = teams.filter(t => t.some(m => m.id === u.id));
                if (own.length > 0) promoted = !base && own.some(t => !isSubdps(u, t));
            }
            cache.set(u.id, { base, promoted });
        }
        const { base, promoted } = cache.get(u.id);
        return base || (promoted && assistRank(u) >= forAssist);
    };
}

function isLumenElement(unit) {
    return getUnitElement(unit) === 'lumen';
}

// An anomaly agent that reacts with a teammate of another element: disorder, or vortex when wind.
// Any role — two on-field carries react too. Lumen has no anomaly gauge. [GAP-02]
function isReactionPartner(unit) {
    return unit.tags.includes('anomaly') && !isLumenElement(unit);
}

function w(value) {
    if (value === true) return 1;
    if (typeof value === 'number') return value;
    return 0;
}

// Damage types one unit can produce for another — excludes kit descriptors like ultimate:strong.
// Damage classes, matched by classifier base so a subclass such as `abloom:free` is included.
// See [CLS-01] in team-scorer.js.
const MECHANIC_DAMAGE_TYPES = new Set(['aftershock', 'abloom', 'chain', 'chains', 'polarity', 'totalize']);
const mechanicDamageClass = (key) => {
    const i = key.indexOf(':');
    const base = i < 0 || key.slice(0, i) === 'ultimate' ? key : key.slice(0, i);
    return MECHANIC_DAMAGE_TYPES.has(base) ? base : null;
};

// Lightweight L4-style pairwise fit: how well supplier's buffs/debuffs/utility serve consumer.
// Exported for test-recommendations.mjs; not part of the page-facing API.
const ANOMALY_KIT_SWITCH_FIT = 20; // fit-scale twin of team-scorer.js ANOMALY_KIT_SWITCH [SCAL-08]

export function mechanicsFitScore(supplier, consumer) {
    let score = 0;
    const cTags = consumer.tags;
    const cMech = consumer.mechanics || {};
    const cScaling = getEffectiveScaling(consumer);
    const cDamage = cMech.damage || {};
    const cElement = getUnitElement(consumer);
    const sElement = getUnitElement(supplier);

    const primaryArch = getPrimaryDPSArchetype(consumer);
    const isAtkDPS = primaryArch === 'attack' || cTags.includes('attack');
    const isAnoDPS = primaryArch === 'anomaly' || cTags.includes('anomaly');
    const isRupDPS = primaryArch === 'rupture' || cTags.includes('rupture');
    const isArmDPS = primaryArch === 'armorer' || cTags.includes('armorer');
    const isDPS = isAtkDPS || isAnoDPS || isRupDPS || isArmDPS;
    if (!isDPS) return 0;

    // Conditional buffs resolve to what THIS consumer would receive (mechanics-fit-score.md).
    const fitCtx = { team: [supplier, consumer], self: supplier, consumer };
    const sBuf = {};
    for (const [key, spec] of Object.entries(getTeammateBuffs(supplier))) {
        sBuf[key] = resolveConditionalValue(spec, fitCtx);
    }
    const sDebuf = {};
    for (const [key, spec] of Object.entries(supplier.mechanics?.debuffs || {})) {
        sDebuf[key] = resolveConditionalValue(spec, fitCtx);
    }
    const sUtil = supplier.mechanics?.utility || {};

    const atkW = w(sBuf.atk);
    if (atkW > 0 && isDPS) {
        score += atkW * (isRupDPS ? 0.33 : isArmDPS ? 0.5 : 1) * 2;
    }
    // DEF buff → DPS units that explicitly scale with DEF (e.g. Claret)
    const defW = w(sBuf.def);
    if (defW > 0 && w(cScaling.def) > 0) {
        score += defW * 2;
    }
    if (w(sBuf.anomaly) > 0 && isAnoDPS) score += w(sBuf.anomaly) * 3;
    // Kit switch: a non-anomaly DPS's `anomaly:<el>` need is met by any source of that element
    // (Roxy's wind procs for Sigrid), paid flat as in the scorer. [SCAL-08]
    if (!isAnoDPS) {
        for (const [key, val] of Object.entries(cScaling)) {
            if (!key.startsWith('anomaly:') || w(val) <= 0) continue;
            const el = key.slice('anomaly:'.length);
            const sources = w(supplier.mechanics?.utility?.[key]) > 0
                || (!isLumenElement(supplier) && getEffectiveRoles(supplier).includes('anomaly') && getElement(supplier) === el);
            if (sources) score += w(val) * ANOMALY_KIT_SWITCH_FIT;
        }
    }
    // Anomaly crit lands on a covered element's anomaly damage; lumen can morph to any. [BUFF-10]
    for (const [key, val] of Object.entries(sBuf)) {
        if (key !== 'anomaly-crit' && !key.startsWith('anomaly-crit:')) continue;
        const element = key === 'anomaly-crit' ? null : key.slice('anomaly-crit:'.length);
        if (isAnoDPS && (element === null || cElement === element || cElement === 'lumen')) score += w(val) * 3;
    }
    if (w(sBuf.sheer) > 0 && isRupDPS) score += w(sBuf.sheer) * 5;
    // Laceration is to armorers what sheer is to rupture (Claret, Koleda, Roxy supply it).
    if (w(sBuf.laceration) > 0 && isArmDPS) score += w(sBuf.laceration) * 5;
    // Armorers value CR highly; CD is worthless for them unless explicit cd scaling is declared.
    const cScalingCd = w(cScaling.cd);
    const critFit = {
        cr: isAnoDPS ? 0.3 : isArmDPS ? 3 : 2,
        cd: isArmDPS ? (cScalingCd > 0 ? Math.min(1, cScalingCd / 2) : 0) : isAnoDPS ? 0.3 : 2,
    };
    for (const key of ['cr', 'cd']) score += w(sBuf[key]) * critFit[key];
    // The consumer's own self-targeted buff, when this supplier is what switches it on. [PULL-04]
    const ownCtx = { team: [supplier, consumer], self: consumer, consumer };
    // A self `dmg` is scored here though a supplier's is not: only the teammate who switches it on earns it. [PULL-04]
    const selfFit = { ...critFit, dmg: isDPS ? 2 : 0 };
    for (const [key, spec] of Object.entries(getSelfBuffSpecs(consumer))) {
        score += resolveConditionalValue(spec, ownCtx) * (selfFit[key] ?? 0);
    }
    // Armorer premium on PEN/defense shred, mirroring the scorer's resolveBaselineWeight.
    if (w(sBuf.pen) > 0 && isDPS && !isRupDPS) score += w(sBuf.pen) * (isArmDPS ? 4 : 2);
    // `dmg` is deliberately not scored — see mechanics-fit-score.md.
    if (w(sDebuf.defense) > 0 && isDPS && !isRupDPS) score += w(sDebuf.defense) * (isArmDPS ? 6 : 3);
    if (w(sDebuf.recovery) > 0 && isDPS) {
        // Mirrors the scorer's recovery branch; greed is left out because it needs a team. [PULL-03]
        const effectiveBurst = getMaxBurstWeight(consumer) + w(cScaling.chains)
            + w(cDamage.totalize) * 2 + w(cScaling.recovery);
        score += w(sDebuf.recovery) * effectiveBurst;
    }
    const isStunless = cMech.utility?.stunless === true;
    if (!isStunless && (isAtkDPS || isRupDPS || isArmDPS)) {
        const sDaze = supplier.tags.includes('stun') ? 1 : w(sUtil.daze) * 0.5;
        const sStunMult = stunMultiplierWeight(sBuf['stun-multiplier']);
        score += (sDaze + sStunMult) * 2;
    }
    if (cElement && cElement !== 'unknown') {
        if (w(sBuf[cElement]) > 0) score += w(sBuf[cElement]) * 4;
        if (w(sDebuf[cElement]) > 0) score += w(sDebuf[cElement]) * 4;
    }

    const NEED_KEYS = [
        'disorders', 'chains', 'ultimates', 'veils',
        'quick-assists', 'interrupt-resistance', 'vortex'
    ];
    for (const key of NEED_KEYS) {
        const scalingW = w(cScaling[key]);
        if (scalingW === 0) continue;
        // An ultimate-damage buff is not an ultimate provision. [BUFF-13]
        const buffW = key === 'ultimates' ? 0 : w(sBuf[key]);
        const supplyW = Math.max(buffW, w(sDebuf[key]), w(sUtil[key]));
        if (supplyW > 0) {
            const fulfillment = Math.min(1, supplyW / scalingW);
            score += supplyW * scalingW * fulfillment * 3;
        }
    }

    const sDamage = supplier.mechanics?.damage || {};
    for (const [dmgType, dmgVal] of Object.entries(cDamage)) {
        const dw = w(dmgVal);
        if (dw === 0) continue;
        let buffW = w(sBuf[dmgType]);
        const dmgClass = mechanicDamageClass(dmgType);
        // A buff on the general class satisfies any subclass of it. [CLS-01]
        if (dmgClass && dmgClass !== dmgType) buffW = Math.max(buffW, w(sBuf[dmgClass]));
        if (dmgType === 'polarity') buffW = Math.max(buffW, w(sBuf.disorders));
        if (buffW > 0) score += buffW * dw * 2;
        const supplyDmg = w(sDamage[dmgType]);
        if (supplyDmg > 0 && dmgClass) score += supplyDmg * dw * 2;
    }

    // An ultimate-damage buff (`buffs.ultimates`, Ju Fufu) lands on the consumer's ultimate damage,
    // as the scorer prices it. Not an ultimate provision (NEED_KEYS above). [BUFF-13]
    // Priced by frequency like the scorer: a double ultimate twice, a weak-only one half.
    const hasUlt = Object.keys(cDamage).some(k => k.startsWith('ultimate') && w(cDamage[k]) > 0);
    const ultWorth = !hasUlt ? 0
        : (w(cDamage['ultimate:strong']) === 0 && w(cDamage['ultimate:weak']) > 0 ? 0.5 : 1)
          * (w(cDamage['ultimate:double']) > 0 ? 2 : 1);
    if (w(sBuf.ultimates) > 0) score += w(sBuf.ultimates) * ultWorth * 3;

    // No reactions context here, so gate vortex on consumer being anomaly as a proxy.
    if (w(sBuf.vortex) > 0 && isAnoDPS) {
        score += w(sBuf.vortex) * 2;
    }

    if (isAnoDPS && w(cScaling.disorders) > 0) {
        const sRoles = getEffectiveRoles(supplier);
        const sIsAno = supplier.tags.includes('anomaly') || sRoles.includes('anomaly');
        // Wind reacts by vortex and lumen fills no gauge: neither makes a disorder. [PULL-16]
        if (sIsAno && sElement !== cElement && sElement !== 'wind' && sElement !== 'lumen') {
            score += w(cScaling.disorders) * 4;
        }
        if (w(sUtil.disorders) > 0) {
            score += w(sUtil.disorders) * w(cScaling.disorders) * 3;
        }
    }

    // Conditional-buff anti-synergy: heavy discount for a supplier occupying a slot that
    // should go to a teammate who actually activates the consumer's need. See
    // mechanics-fit-score.md.
    if (score > 0) {
        const condBuffTags = new Set();
        for (const spec of Object.values(getTeammateBuffs(consumer))) {
            if (!isConditionalSpec(spec)) continue;
            for (const c of spec.cases) {
                if (c.when?.countTag) condBuffTags.add(c.when.countTag);
            }
        }
        for (const tag of condBuffTags) {
            if (!supplier.tags.includes(tag)) {
                score = Math.round(score * 0.2);
                break;
            }
        }
    }

    return score;
}

// Weighted supply for a `scaling.anomaly` need, mirroring team-scorer.js's anomaly-quantity
// rule rather than searching for a `buffs.buildup` that means something else. [CODEP-02]
const ANOMALY_PROC_SUPPLY_WEIGHT = 0.5;   // matches ANOMALY_PROC_SUPPLY in team-scorer.js

function anomalyProcSupply(unit) {
    let supply = 0;
    if (!isLumenElement(unit) && getEffectiveRoles(unit).includes('anomaly')) supply += 1;
    for (const [key, val] of Object.entries(unit.mechanics?.utility || {})) {
        if (key.startsWith('anomaly:')) supply += ANOMALY_PROC_SUPPLY_WEIGHT * w(val);
    }
    return supply;
}

/**
 * Checks whether a codependent candidate's specialist scaling needs can be met by the roster.
 * @returns {{ hasUnmetDependency, cannotFormTeam, notes: [{ text, providers }] }}
 */
export function checkTeamDependencies(candidate, ownedUnits, allUnits) {
    const empty = { hasUnmetDependency: false, cannotFormTeam: false, notes: [] };

    if (!isCodependent(candidate)) return empty;

    if (!hasDPSRole(candidate) && !isSubdps(candidate)) return empty;

    const scaling = getEffectiveScaling(candidate);
    const notes = [];
    let hasUnmetDependency = false;
    let cannotActivateBuffs = false;

    const selfBuffs = getTeammateBuffs(candidate);
    const selfUtil = candidate.mechanics?.utility || {};

    // Step 1: specialist scaling provider check
    for (const [key, level] of Object.entries(scaling)) {
        if (CODEPENDENT_SKIP_KEYS.has(key)) continue;
        const scalingW = w(level);
        if (scalingW === 0) continue;

        // Self-provided needs (e.g. Banyue's own interrupt-resistance) have no team dependency.
        const selfSupply = Math.max(w(selfBuffs[key]), w(selfUtil[key]));
        if (selfSupply >= scalingW) continue;

        // `anomaly` sums additively across bodies rather than one unit clearing a threshold.
        const isAnomalyQuantity = key === ANOMALY_SCALING_KEY;
        const supplies = isAnomalyQuantity
            ? (u => anomalyProcSupply(u) > 0)
            : (u => {
                const buf = getTeammateBuffs(u);
                const debuf = u.mechanics?.debuffs || {};
                const util = u.mechanics?.utility || {};
                return Math.max(w(buf[key]), w(debuf[key]), w(util[key])) >= scalingW;
            });

        const met = isAnomalyQuantity
            ? ownedUnits.reduce((sum, u) => sum + anomalyProcSupply(u), 0) >= scalingW
            : ownedUnits.some(supplies);

        if (!met) {
            hasUnmetDependency = true;
            const providers = allUnits
                .filter(u => {
                    if (u.id === candidate.id) return false;
                    if (!u.limited || u.rank !== 'S') return false;
                    return supplies(u);
                })
                .sort((a, b) => a.tier - b.tier)
                .map(u => ({ id: u.id, name: u.name }));
            // Cap names — an anomaly-quantity need can match a dozen agents.
            notes.push({
                text: `Needs ${providers.slice(0, 3).map(p => p.name).join(' or ')} to reach full potential`,
                providers,
                scalingNeed: true // nothing owned supplies it at all [PULL-10]
            });
        }
    }

    // Step 1b: conditional buff feasibility (codependency-gating.md check 2). At or below
    // half max activation the unit can't function; partial still flags for a 1-level drop.
    const candBuffs = getTeammateBuffs(candidate);
    for (const [buffKey, spec] of Object.entries(candBuffs)) {
        if (isTeamScopedConditional(spec)) {
            const maxLevel = maxConditionalValue(spec);
            if (maxLevel <= 0) continue;
            const neededTag = spec.cases.map(c => c.when?.countTag).find(Boolean);
            // hasUnit/notPresent/hasRole conditionals: no tag-based feasibility. This READS the
            // predicate rather than evaluating it, so it cannot use evaluatePredicate. [PRED-03]
            if (!neededTag) continue;
            const selfCount = candidate.tags.includes(neededTag) ? 1 : 0;
            const rosterCount = selfCount + ownedUnits.filter(u => u.tags.includes(neededTag)).length;
            // Best achievable value: resolve the spec against a pseudo-team of that many tagged units.
            const pseudoTeam = Array.from({ length: rosterCount }, () => ({ tags: [neededTag] }));
            const bestAchievable = resolveConditionalValue(spec, { team: pseudoTeam, self: candidate, consumer: null });
            const providers = allUnits
                .filter(u => u.id !== candidate.id && u.limited && u.rank === 'S'
                    && u.tags.includes(neededTag))
                .sort((a, b) => a.tier - b.tier)
                .map(u => ({ id: u.id, name: u.name }));
            if (bestAchievable * 2 <= maxLevel) {
                // At or below half max — unit can't function as designed
                hasUnmetDependency = true;
                cannotActivateBuffs = true;
                const verb = bestAchievable <= 0 ? 'activate' : 'meaningfully activate';
                notes.push({
                    text: `Needs ${neededTag} teammates to ${verb} ${buffKey} buff — pull ${providers.slice(0, 3).map(p => p.name).join(' or ')} first`,
                    providers
                });
            } else if (bestAchievable < maxLevel) {
                hasUnmetDependency = true;
                notes.push({
                    text: `Needs more ${neededTag} teammates to fully activate ${buffKey} buff — pull ${providers.slice(0, 3).map(p => p.name).join(' or ')}`,
                    providers
                });
            }
        }
    }

    // Step 2: disorder feasibility (for units with scaling.disorders)
    const disorderScaling = w(scaling.disorders);
    if (disorderScaling > 0 && !CODEPENDENT_SKIP_KEYS.has('disorders')) {
        const candidateEl = getDisorderElement(candidate);
        const hasDisorderPartner = ownedUnits.some(u => {
            const uEl = getDisorderElement(u);
            if (uEl === candidateEl || getUnitElement(u) === 'wind' || uEl === 'unknown') return false;
            const isAno = u.tags.includes('anomaly');
            const pseudoRoles = u.mechanics?.pseudoRole;
            const isPseudoAno = Array.isArray(pseudoRoles) &&
                pseudoRoles.some(e => (typeof e === 'string' ? e : e?.role) === 'anomaly');
            return isAno || isPseudoAno;
        });

        if (!hasDisorderPartner) {
            hasUnmetDependency = true;
            const partners = allUnits
                .filter(u => {
                    if (u.id === candidate.id) return false;
                    if (!u.limited || u.rank !== 'S') return false;
                    const uEl = getDisorderElement(u);
                    if (uEl === candidateEl || getUnitElement(u) === 'wind' || uEl === 'unknown') return false;
                    const isAno = u.tags.includes('anomaly');
                    const pr = u.mechanics?.pseudoRole;
                    const isPseudoAno = Array.isArray(pr) &&
                        pr.some(e => (typeof e === 'string' ? e : e?.role) === 'anomaly');
                    return isAno || isPseudoAno;
                })
                .sort((a, b) => a.tier - b.tier)
                .map(u => ({ id: u.id, name: u.name }));
            notes.push({
                text: `Needs ${partners.slice(0, 3).map(p => p.name).join(' or ')} for disorder generation`,
                providers: partners
            });
        }
    }

    // Step 3: team formation feasibility via getTeams()
    let cannotFormTeam = false;
    const validTeams = legalTeamsWith(candidate, ownedUnits);

    if (validTeams.length === 0) {
        cannotFormTeam = true;
        hasUnmetDependency = true;
        notes.push({
            text: 'Cannot form a valid team with your current roster',
            providers: []
        });
    } else if (disorderScaling > 0 && !CODEPENDENT_SKIP_KEYS.has('disorders')) {
        // Verify at least one valid team includes a disorder partner
        const candidateEl = getDisorderElement(candidate);
        const hasTeamWithDisorder = validTeams.some(team =>
            team.some(u => {
                if (u.id === candidate.id) return false;
                const uEl = getDisorderElement(u);
                if (uEl === candidateEl || getUnitElement(u) === 'wind' || uEl === 'unknown') return false;
                const isAno = u.tags.includes('anomaly');
                const pr = u.mechanics?.pseudoRole;
                const isPseudoAno = Array.isArray(pr) &&
                    pr.some(e => (typeof e === 'string' ? e : e?.role) === 'anomaly');
                return isAno || isPseudoAno;
            })
        );
        if (!hasTeamWithDisorder && !notes.some(n => n.text.includes('disorder'))) {
            hasUnmetDependency = true;
            notes.push({
                text: 'No valid team can generate disorders with your current roster',
                providers: []
            });
        }
    }

    // Step 4: a damage-class buff the unit gives teammates needs a teammate who deals that
    // damage, on some legal team. Partial only. [CODEP-06]
    if (validTeams.length > 0) {
        for (const [buffKey, spec] of Object.entries(candBuffs)) {
            const dmgClass = mechanicDamageClass(buffKey);
            if (!dmgClass || maxConditionalValue(spec) <= 0) continue;
            const deals = u => Object.entries(u.mechanics?.damage || {})
                .some(([k, v]) => w(v) > 0 && mechanicDamageClass(k) === dmgClass);
            if (validTeams.some(team => team.some(u => u.id !== candidate.id && deals(u)))) continue;
            hasUnmetDependency = true;
            const providers = allUnits
                .filter(u => u.id !== candidate.id && u.limited && u.rank === 'S' && deals(u))
                .sort((a, b) => a.tier - b.tier)
                .map(u => ({ id: u.id, name: u.name }));
            notes.push({
                text: `Needs ${providers.slice(0, 3).map(p => p.name).join(' or ')} for its ${buffKey} buff to land`,
                providers
            });
        }
    }

    return { hasUnmetDependency, cannotFormTeam, cannotActivateBuffs, notes };
}

// Every legal three-person team the roster can field with this candidate.
function legalTeamsWith(candidate, ownedUnits) {
    const teamPool = [candidate, ...ownedUnits.filter(u => u.id !== candidate.id)];
    return Object.values(getTeams(teamPool)).filter(
        team => team.length === 3 && team.some(u => u.id === candidate.id)
    );
}

// A `codependent` level is a priority ceiling. [CODEP-04]
const CEILING_PRIORITY = [null, 'Low', 'Medium', 'High'];
const CEILING_MAX = 3;

// Every predicate clause in a `when`, `allOf` flattened.
function predicateClauses(when) {
    if (!when) return [];
    return when.allOf ? when.allOf.flatMap(predicateClauses) : [when];
}

/**
 * The priority ceiling `scaling.codependent` puts on this candidate. A scalar is its own level; a
 * `{ cases }` spec is resolved over every legal team and the best team counts. A spec with a
 * `countTag` clause describes a team the pull completes, so it also carries what the team card
 * needs. [CODEP-04] [PULL-01]
 * @returns {{ level, declared, tag, minCount, have, need, partner, second, better, blocked }}
 *          or null if the unit is not codependent.
 */
// A carry whose declared codependent team names both teammates (Phoenix: a wind and a lumen
// anomaly) leaves no stunner or support slot, so it drives no stunner or support gap. [CODEP-06]
export function fillsOwnTeam(unit) {
    if (!isCodependent(unit)) return false;
    const spec = unit.mechanics.scaling.codependent;
    if (!isConditionalSpec(spec)) return false;
    const top = [...spec.cases].sort((a, b) => w(b.value) - w(a.value))[0];
    const clauses = top?.when ? predicateClauses(top.when) : [];
    const mates = clauses.reduce((n, c) => n + (c.hasUnit !== undefined ? 1 : 0)
        + (c.countTag !== undefined ? Math.max(0, (c.minCount ?? 1) - 1) : 0), 0);
    return mates >= 2;
}

// Does `mate` fill a slot of `carry`'s declared team (its top codependent case)? [CODEP-06]
export function fitsDeclaredTeam(carry, mate) {
    const spec = carry.mechanics?.scaling?.codependent;
    if (!isConditionalSpec(spec)) return false;
    const top = [...spec.cases].sort((a, b) => w(b.value) - w(a.value))[0];
    return (top?.when ? predicateClauses(top.when) : [])
        .some(c => evaluatePredicate(c, { team: [carry, mate], self: carry, consumer: null }));
}

// When every anomaly carry declares its whole team, a partner must be one it names:
// Phoenix's is Velina, not Nangong, Vivian or Burnice. [CODEP-06]
function declaredTeamFilter(carries) {
    if (carries.length === 0 || !carries.every(fillsOwnTeam)) return () => true;
    return (u) => carries.some(c => fitsDeclaredTeam(c, u));
}

// The owned carries a stunner or support is for: those worth building on (else any), minus
// those whose declared team fills both slots. null when every such carry fills its own team,
// [] when the roster has no carry at all. [PULL-09] [CODEP-06]
function carriesNeedingSlots(legality) {
    const every = DPS_ARCHETYPES.flatMap(a => legality.carriesByArch[a]);
    const worthy = every.filter(isWorthBuildingOn);
    const pool = worthy.length > 0 ? worthy : every;
    const open = pool.filter(u => !fillsOwnTeam(u));
    return pool.length > 0 && open.length === 0 ? null : open;
}

export function codependenceCeiling(candidate, ownedUnits, allUnits = []) {
    if (!isCodependent(candidate)) return null;
    const spec = candidate.mechanics.scaling.codependent;
    if (!isConditionalSpec(spec)) {
        return { level: Math.min(CEILING_MAX, w(spec)), declared: false, tag: null, better: [], blocked: false };
    }

    const levelOf = team => resolveConditionalValue(spec, { team, self: candidate, consumer: null });
    const reacts = team => evaluatePredicate({ othersReact: true }, { team, self: candidate });
    const max = Math.min(CEILING_MAX, maxConditionalValue(spec));

    // The team the card describes: the lowest non-zero case's `countTag` clause.
    const counted = [...spec.cases].reverse().filter(c => w(c.value) > 0)
        .flatMap(c => predicateClauses(c.when)).find(c => c.countTag !== undefined);
    const tag = counted?.countTag ?? null;
    const minCount = counted?.minCount ?? 1;
    const have = tag ? ownedUnits.filter(u => u.id !== candidate.id && u.tags.includes(tag)).length : 0;
    const need = Math.max(1, minCount - 1);

    const teams = legalTeamsWith(candidate, ownedUnits);
    const level = teams.length > 0 ? Math.min(CEILING_MAX, Math.max(...teams.map(levelOf))) : 0;
    const result = { level, declared: true, tag, minCount, have, need, partner: null, second: null, better: [], blocked: false };
    if (level === 0) return result;

    // Among the best teams, one that reacts, then the lowest tier sum; ties keep roster order.
    const order = new Map([...ownedUnits].sort((a, b) => a.tier - b.tier).map((u, i) => [u.id, i]));
    const othersOf = team => team.filter(u => u.id !== candidate.id).sort((a, b) => order.get(a.id) - order.get(b.id));
    const best = teams.filter(t => levelOf(t) === level);
    const key = t => { const [a, b] = othersOf(t); return [reacts(t) ? 0 : 1, a.tier + b.tier, order.get(a.id), order.get(b.id)]; };
    const byKey = (x, y) => { const kx = key(x), ky = key(y); for (let i = 0; i < kx.length; i++) if (kx[i] !== ky[i]) return kx[i] - ky[i]; return 0; };
    [result.partner, result.second] = othersOf([...best].sort(byKey)[0]);

    result.blocked = spec.cases.some(c => predicateClauses(c.when).some(p => p.othersReact !== undefined))
        && !best.some(reacts);

    // Units one swap away from the top case, for the "reaches full potential with" note.
    if (level < max) {
        const owned = new Set(ownedUnits.map(u => u.id));
        result.better = allUnits
            .filter(u => u.id !== candidate.id && !owned.has(u.id) && best.some(t =>
                t.some((m, i) => m.id !== candidate.id && levelOf(t.map((x, j) => j === i ? u : x)) >= max)))
            .sort((a, b) => a.tier - b.tier)
            .map(u => ({ id: u.id, name: u.name }));
    }
    return result;
}

function sortCandidates(units, ownedDPSUnits = []) {
    const fitScores = new Map();
    for (const candidate of units) {
        let totalFit = 0;
        for (const dps of ownedDPSUnits) {
            totalFit += mechanicsFitScore(candidate, dps);
        }
        fitScores.set(candidate.id, totalFit);
    }

    // Tier, then fit. A title earns no place in the order. [PULL-09]
    return [...units].sort((a, b) => {
        if (a.tier !== b.tier) return a.tier - b.tier;
        const aFit = fitScores.get(a.id) || 0;
        const bFit = fitScores.get(b.id) || 0;
        return bFit - aFit;
    });
}

const SUPPORT_GOOD_FIT = 15;

/**
 * Run the full pull recommendation analysis.
 * @returns {{ assessment, recommendations, coverage, allGaps, compositeScore, calibration }}
 */
export function analyze(allUnits, unitStates, ownedUnits, { maxRecommendations = 5, opportunityIds = [] } = {}) {
    const ownedDPS = { attack: [], anomaly: [], rupture: [], armorer: [] };
    const ownedSubdps = { anomaly: [], attack: [], rupture: [], armorer: [] };
    const ownedSupports = [];
    const ownedStunners = [];
    const ownedByElement = {};
    for (const el of ELEMENTS) ownedByElement[el] = [];

    for (const unit of ownedUnits) {
        const primaryArch = getPrimaryDPSArchetype(unit);
        if (primaryArch) {
            ownedDPS[primaryArch].push(unit);
            const el = getUnitElement(unit);
            if (el !== 'unknown' && !ownedByElement[el].some(u => u.id === unit.id)) {
                ownedByElement[el].push(unit);
            }
        }
        if (isSubdps(unit, ownedUnits)) {
            for (const arch of subdpsArchetypes(unit)) ownedSubdps[arch].push(unit);
        }
        if ((unit.tags.includes('support') || unit.tags.includes('defense')) && !primaryArch) {
            ownedSupports.push(unit);
        }
        if (unit.tags.includes('stun')) {
            ownedStunners.push(unit);
        }
    }

    const allOwnedDPS = [
        ...new Set([...ownedDPS.attack, ...ownedDPS.anomaly, ...ownedDPS.rupture, ...ownedDPS.armorer])
    ];

    const legality = makeTeamLegality(ownedUnits, allUnits);
    const dpsQuality = {};
    for (const arch of DPS_ARCHETYPES) {
        const primaryUnits = ownedDPS[arch].filter(legality.isCarry);
        const best = getBestTier(primaryUnits);
        dpsQuality[arch] = best !== null ? tierToQuality(best) : 0;
    }
    const supportBest = getBestTier(ownedSupports);
    const supportQuality = supportBest !== null ? tierToQuality(supportBest) : 0;
    const stunnerBest = getBestTier(ownedStunners);
    const stunnerQuality = stunnerBest !== null ? tierToQuality(stunnerBest) : 0;
    const elementQuality = {};
    for (const el of ELEMENTS) {
        const primaryElUnits = ownedByElement[el].filter(legality.isCarry);
        const best = getBestTier(primaryElUnits);
        elementQuality[el] = best !== null ? tierToQuality(best) : 0;
    }

    const qualities = [
        dpsQuality.attack, dpsQuality.anomaly, dpsQuality.rupture, dpsQuality.armorer,
        supportQuality, stunnerQuality
    ];
    const compositeScore = qualities.reduce((sum, q) => sum + q, 0) / qualities.length;
    const calibration = compositeScore > 80 ? 0.70 + (95 - Math.min(compositeScore, 95)) * 0.005 :
                        compositeScore > 55 ? 0.85 + (80 - compositeScore) * 0.003 :
                        1.0;

    const gaps = [];
    const unownedLimitedS = allUnits.filter(u =>
        u.rank === 'S' && u.limited && !unitStates[u.id]?.owned && isPullCandidate(u)
    );

    const unitByName = {};
    for (const u of allUnits) unitByName[u.name] = u;
    const ownedByName = {};
    for (const u of ownedUnits) ownedByName[u.name] = u;

    const sortWithDPS = (units) => sortCandidates(units, allOwnedDPS);
    const opportunitySet = new Set(opportunityIds);
    const unitGapScoreOverrides = new Map(); // individual unit scores for mech-synergy and depth gaps

    // Coverage gaps judge each candidate against the carries that could stand in for it: a
    // promoted carry counts only for candidates whose assist is no better than its own. The
    // defensive view keeps the plain gap ids; an evasive candidate judged differently gets
    // `<id>:evasive`. [GAP-09]
    const coverageView = (forAssist) => {
        const isCarry = u => legality.isCarry(u, forAssist);
        const best = units => { const t = getBestTier(units.filter(isCarry)); return t !== null ? tierToQuality(t) : 0; };
        return {
            isCarry,
            dpsQuality: Object.fromEntries(DPS_ARCHETYPES.map(a => [a, best(ownedDPS[a])])),
            elementQuality: Object.fromEntries(ELEMENTS.map(el => [el, best(ownedByElement[el])])),
            key: ownedUnits.filter(isCarry).map(u => u.id).join()
        };
    };
    const coverageViews = [
        { view: coverageView(2), takes: u => assistRank(u) >= 2 },
        { view: coverageView(1), takes: u => assistRank(u) < 2 },
    ];
    const viewsDiffer = coverageViews[0].view.key !== coverageViews[1].view.key;
    function detectCoverage(detect) {
        if (!viewsDiffer) return detect(gaps, coverageViews[1].view, unitGapScoreOverrides);
        const byId = new Map();
        for (const { view, takes } of coverageViews) {
            const out = [], overrides = new Map();
            detect(out, view, overrides);
            for (const gap of out) {
                gap.units = gap.units.filter(takes);
                if (gap.units.length === 0) continue;
                const twin = byId.get(gap.id);
                let id = gap.id;
                if (twin && twin.score === gap.score && twin.reason === gap.reason) twin.units.push(...gap.units);
                else {
                    if (twin) id = gap.id = `${gap.id}:evasive`;
                    byId.set(id, gap);
                    gaps.push(gap);
                }
                for (const u of gap.units) {
                    const o = overrides.get(`${u.id}:${gap.id.replace(/:evasive$/, '')}`);
                    if (o !== undefined) unitGapScoreOverrides.set(`${u.id}:${id}`, o);
                }
            }
        }
    }

    // Story units (Pyrois) close a gap in time; their gaps say so. [GAP-10]
    const storyUnits = allUnits.filter(u => acquiredBy(u, 'story') && !unitStates[u.id]?.owned && hasDPSRole(u));
    detectCoverage((out, v, ov) => detectDPSGaps(out, v.dpsQuality, ownedDPS, unownedLimitedS, sortWithDPS, v, storyUnits));
    detectSupportGaps(gaps, ownedUnits, ownedDPS, dpsQuality, unownedLimitedS, legality);
    detectStunnerGap(gaps, stunnerQuality, ownedStunners, dpsQuality, unownedLimitedS, sortWithDPS, legality);
    detectSubdpsGap(gaps, dpsQuality, ownedSubdps, unownedLimitedS, sortWithDPS, ownedUnits);
    detectAnomalyPartnerGap(gaps, ownedUnits, ownedDPS, ownedSubdps, unownedLimitedS, dpsQuality, legality);
    detectTeamCompletionGap(gaps, ownedUnits, unownedLimitedS, allUnits, legality);
    detectTriggerSAnbyOrphieGap(gaps, ownedUnits, allUnits);
    detectCoverage((out, v, ov) => detectElementGaps(out, v.elementQuality, ownedByElement, unownedLimitedS, sortWithDPS, v, storyUnits));
    detectSynergies(gaps, ownedUnits, unownedLimitedS, unitByName, ownedByName, dpsQuality, elementQuality);
    detectMechanicalSynergies(gaps, ownedUnits, unownedLimitedS, dpsQuality, elementQuality, unitGapScoreOverrides, legality);
    detectCoverage((out, v, ov) => detectDepthGap(out, ownedDPS, v.dpsQuality, unownedLimitedS, sortWithDPS, v, ov, opportunitySet));
    detectBannerT0s(gaps, unownedLimitedS, opportunityIds);
    // Remove (not just deprioritize) codependent units that can't form a team or activate
    // their buffs, or whose ceiling is 0 — see codependency-gating.md. Only the affected unit
    // is dropped; the rest of its gap card survives.
    const excludedIds = new Set();
    const ceilings = new Map(); // unitId → codependenceCeiling(), for codependent units
    const dependencies = new Map(); // unitId → providers of an unmet team dependency
    const fullyUnmet = new Set();   // a scaling need nothing owned supplies (Ye Shunguang's Sunna) [PULL-10]
    for (const candidate of unownedLimitedS) {
        if (!isCodependent(candidate)) continue;
        const dep = checkTeamDependencies(candidate, ownedUnits, allUnits);
        if (dep.cannotFormTeam || dep.cannotActivateBuffs) excludedIds.add(candidate.id);
        if (dep.hasUnmetDependency) dependencies.set(candidate.id, dep.notes.flatMap(n => n.providers));
        if (dep.notes.some(n => n.scalingNeed)) fullyUnmet.add(candidate.id);
        const ceiling = codependenceCeiling(candidate, ownedUnits, allUnits);
        ceilings.set(candidate.id, ceiling);
        if (ceiling.level === 0) excludedIds.add(candidate.id);
        else if (ceiling.tag) detectLadderTeam(gaps, candidate, ceiling);
    }
    if (excludedIds.size > 0) {
        for (const gap of gaps) {
            if (gap.units) gap.units = gap.units.filter(u => !excludedIds.has(u.id));
        }
    }
    // A free unit stays in an ordinary gap only as the best legal fit there for a carry worth
    // building on: Robin for Claret. [PULL-09]
    const worthyOwnedCarries = DPS_ARCHETYPES.flatMap(a => legality.carriesByArch[a]).filter(isWorthBuildingOn);
    const bestFitInGap = (u, gap) => worthyOwnedCarries.some(c => {
        if (!legality.serves(u, c)) return false;
        const fit = mechanicsFitScore(u, c);
        return fit >= SUPPORT_GOOD_FIT / 3 && gap.units.every(o => o.id === u.id
            || !legality.serves(o, c) || mechanicsFitScore(o, c) <= fit);
    });
    for (const gap of gaps) {
        if (!gap.units || PAIRING_GAP.test(gap.id)) continue;
        // Completing an owned codependent's team is a strong mechanical reason: Zhao for Ye
        // Shunguang without Sunna. Still never T1.5. [PULL-09]
        gap.units = gap.units.filter(u => !isNarrowPull(u)
            || (u.tier < NARROW_TIER && acquiredBy(u, 'free') && (isCompletionGap(gap) || bestFitInGap(u, gap)))
            || gap.id === TSO_GAP_ID); // Orphie completes it at T1.5 [CODEP-08]
    }
    for (let i = gaps.length - 1; i >= 0; i--) {
        if (gaps[i].units && gaps[i].units.length === 0) gaps.splice(i, 1);
    }

    // A candidate held back only by a partner it lacks (an unmet dependency, or a ceiling that
    // leaves it Low) is never rated above the best of those partners, and is not recommended
    // when none of them is: Phoenix on Remielle + Vivian rides on Velina. No partners are
    // offered for a unit you do not own. [PULL-10]
    const missingPartners = new Map();
    for (const [id, ceiling] of ceilings) {
        if (excludedIds.has(id)) continue;
        const lowCeiling = ceiling?.declared && CEILING_PRIORITY[ceiling.level] === 'Low';
        // A declared spec replaces the deduced dependency, here as in unitPenalty. [CODEP-04]
        const named = ceiling?.declared ? (lowCeiling ? ceiling.better : []) : (dependencies.get(id) ?? []);
        const partners = [...new Set(named.map(b => b.id))].filter(pid => unownedLimitedS.some(u => u.id === pid));
        // A deduced need with no partner owned: none of her team exists yet. [PULL-10]
        if (partners.length > 0) missingPartners.set(id, { partners, noneOwned: !ceiling?.declared && fullyUnmet.has(id) });
    }
    // How many open gaps each candidate fills: pairings and the banner card are not gaps. [PULL-11]
    const gapsFilled = new Map();
    for (const gap of gaps) {
        if (PAIRING_GAP.test(gap.id) || gap.id.startsWith('mech-synergy-') || gap.id === BANNER_T0_GAP_ID) continue;
        for (const u of gap.units ?? []) {
            const e = gapsFilled.get(u.id) ?? { n: 0, size: 0, scores: [], roles: [] };
            gapsFilled.set(u.id, { n: e.n + 1, size: e.size + gap.score, scores: [...e.scores, gap.score], roles: [...e.roles, gapRole(gap)] });
        }
    }
    // Held back by a missing partner (Phoenix without Velina): listed tier, below the unhindered.
    // An anomaly carry sharing an element with an anomaly unit you own (Aria beside Vivian) makes
    // no disorders with it: a full tier lower (Alice over Aria beside Vivian). [PULL-11]
    const ownedAnomaly = ownedUnits.filter(o => o.tags.includes('anomaly') && isWorthBuildingOn(o));
    for (const [id, e] of gapsFilled) {
        const u = allUnits.find(x => x.id === id);
        if (!u) continue;
        e.held = missingPartners.has(id);
        // Cleared by an owned partner of another element (Velina lets Aria skip Vivian); lumen morphs, so Remielle doesn't clear it.
        e.clash = u.tags.includes('anomaly') && hasDPSRole(u) && ownedAnomaly.some(o => getElement(o) === getElement(u))
            && !ownedAnomaly.some(o => getElement(o) !== getElement(u) && !isLumenElement(o));
    }
    // A DPS with synergy to a unit you own (a mech-synergy pairing). [PULL-11]
    for (const gap of gaps) {
        if (!gap.id.startsWith('mech-synergy-')) continue;
        for (const u of gap.units ?? []) {
            const e = gapsFilled.get(u.id);
            if (e && hasDPSRole(u)) e.synergy = true;
        }
    }
    // A stunner or support's fit to the carries you own; a DPS's coverage is its own. [PULL-11]
    for (const [id, e] of gapsFilled) {
        const u = allUnits.find(x => x.id === id);
        if (!u || (hasDPSRole(u) && !isSupportSlot(u))) continue;
        e.fit = Math.max(0, ...worthyOwnedCarries.filter(c => c.id !== u.id).filter(c => legality.serves(u, c)).map(c => mechanicsFitScore(u, c)));
    }
    // The banner card is opportunity, not a gap: its units don't compete, so it has no ladder. [PULL-11]
    for (const gap of gaps) if (gap.units?.length > 1 && gap.id !== BANNER_T0_GAP_ID) gap.ladder = gapLadder(gap.units, ladderView(gapsFilled, gap.score, gap.alternates, gapRole(gap)));

    for (const gap of gaps) {
        gap.rawScore = gap.score;
        gap.score = Math.max(
            Math.round(gap.score * calibration),
            compositeScore > 70 ? Math.round(gap.rawScore * 0.35) : 0
        );
    }

    gaps.sort((a, b) => b.score - a.score);

    // Relative priority for a loaded roster (see cards-and-priority.md#priority). Stored on
    // gap.priority so external consumers reuse this logic rather than re-deriving it.
    const maxCalScore = gaps.length > 0 ? gaps[0].score : 0;
    const useRelativePriority = compositeScore > 75 && maxCalScore > 0 && maxCalScore < 70;

    function assignPriority(calScore, rawScore) {
        if (!useRelativePriority) {
            return calScore >= 70 ? 'High' : calScore >= 40 ? 'Medium' : 'Low';
        }
        if (rawScore < 15) return 'Low';
        if (calScore >= maxCalScore * 0.75) return 'High';
        if (calScore >= maxCalScore * 0.45) return 'Medium';
        return 'Low';
    }

    for (const gap of gaps) {
        gap.priority = assignPriority(gap.score, gap.rawScore);
    }

    // Invert gaps into unit-centric cards: each candidate's highest-scoring (primary) gap
    // decides its one display card, and the rest surface as "Also:" reasons. See
    // cards-and-priority.md#the-inversion.
    const GAP_PRIORITY_RANK = { 'High': 2, 'Medium': 1, 'Low': 0 };
    const PRIORITY_VALS = { High: 2, Medium: 1, Low: 0 };

    const unitProfiles = new Map(); // unitId → { unit, contributions: [{gap, unitScore}] }
    for (const gap of gaps) {
        for (const unit of gap.units) {
            if (!unitProfiles.has(unit.id)) {
                unitProfiles.set(unit.id, { unit, contributions: [] });
            }
            const rawOverride = unitGapScoreOverrides.get(`${unit.id}:${gap.id}`);
            const unitScore = rawOverride !== undefined
                ? Math.max(
                    Math.round(rawOverride * calibration),
                    compositeScore > 70 ? Math.round(rawOverride * 0.35) : 0
                  )
                : gap.score;
            unitProfiles.get(unit.id).contributions.push({ gap, unitScore });
        }
    }
    // Sort each unit's contributions highest-first → contributions[0] is the primary gap
    for (const profile of unitProfiles.values()) {
        profile.contributions.sort((a, b) => b.unitScore - a.unitScore);
    }

    // Cards are gaps, not units: a unit is listed on every categorical gap it fills (Claret
    // under Armorer and Electric), because the gaps are what the player covers. A gap whose
    // units all sit on a broader gap folds into it as a reason (Stunner Depth into Premium
    // Stunner, a banner T0 into its archetype). A pairing gap is a reason, and a card only for
    // the units no other card lists. [PULL-13]
    const isPairing = (g) => PAIRING_GAP.test(g.id) || g.id.startsWith('mech-synergy-');
    const categorical = gaps.filter(g => !isPairing(g));
    // Folding stays within one kind of gap: a stunner never folds into a partner card. [PULL-13]
    const family = (g) => /^stunner/.test(g.id) ? 'stunner' : /^support/.test(g.id) ? 'support'
        : /^(dps|depth)-/.test(g.id) ? `arch-${g.id.split('-')[1]}` // Attack Depth into Attack DPS, never into Electric
        : /^(subdps-|anomaly-partner)/.test(g.id) ? 'partner' : g.id;
    const holder = new Map(); // gapId → the gap it folds into
    for (const g of categorical) {
        const ids = new Set(g.units.map(u => u.id));
        if (isCompletionGap(g)) continue; // its own pull, never a subset of coverage [CODEP-07]
        if (g.id === BANNER_T0_GAP_ID) continue; // every banner T0 stays on it [PULL-06]
        const wider = categorical.filter(h => h !== g && g.units.every(u => h.units.some(x => x.id === u.id))
            && family(h) === family(g)
            && (h.units.length > ids.size || h.score > g.score
                || (h.score === g.score && gaps.indexOf(h) < gaps.indexOf(g))));
        if (wider.length > 0) holder.set(g.id, wider.sort((x, y) => y.score - x.score)[0]);
    }
    const ownerOf = (g) => { let h = g; while (holder.has(h.id)) h = holder.get(h.id); return h; };
    const cardsByGapId = new Map(); // gapId → { gap, profiles: [], cardScore }
    const profileFor = (unitId, gap) => {
        const p = unitProfiles.get(unitId);
        // The unit's best standing among this gap and the gaps folded into it.
        const here = p.contributions.find(c => c.gap === gap || ownerOf(c.gap) === gap && !isPairing(c.gap))
            ?? { gap, unitScore: gap.score };
        return { unit: p.unit, contributions: [here, ...p.contributions.filter(c => c !== here)] };
    };
    const listed = new Set();
    for (const g of categorical) {
        if (holder.has(g.id)) continue;
        cardsByGapId.set(g.id, { gap: g, profiles: g.units.map(u => profileFor(u.id, g)) });
        g.units.forEach(u => listed.add(u.id));
    }
    for (const g of gaps.filter(isPairing)) {
        const own = g.units.filter(u => !listed.has(u.id));
        if (own.length === 0) continue;
        cardsByGapId.set(g.id, { gap: g, profiles: own.map(u => profileFor(u.id, g)) });
        own.forEach(u => listed.add(u.id));
    }
    for (const card of cardsByGapId.values()) {
        card.profiles.sort((x, y) => y.contributions[0].unitScore - x.contributions[0].unitScore);
    }
    // A folded gap stays its own card when the wider card would not show its units in its first
    // five: Trigger as the electric stunner. [PULL-13]
    for (const g of categorical.filter(g => holder.has(g.id))) {
        const owner = cardsByGapId.get(ownerOf(g).id);
        const top = new Set((owner?.profiles ?? []).slice(0, 5).map(p => p.unit.id));
        if (g.units.every(u => top.has(u.id))) continue;
        holder.delete(g.id);
        cardsByGapId.set(g.id, { gap: g, profiles: g.units.map(u => profileFor(u.id, g))
            .sort((x, y) => y.contributions[0].unitScore - x.contributions[0].unitScore) });
    }
    for (const card of cardsByGapId.values()) {
        const folded = categorical.filter(g => holder.has(g.id) && ownerOf(g) === card.gap).map(g => g.score);
        card.cardScore = Math.max(card.profiles[0].contributions[0].unitScore, ...folded);
    }

    // Refresh reasons to the units that ended up in each card, not the full detection group.
    for (const card of cardsByGapId.values()) {
        if (card.gap.id.startsWith('mech-synergy-') && card.gap.bestPairName) {
            const cardUnits = card.profiles.map(p => p.unit);
            card.gap.reason = buildMechSynergyReason(cardUnits, card.gap.bestPairName);
        }
    }

    const sortedCards = [...cardsByGapId.values()].sort((a, b) => b.cardScore - a.cardScore);

    // Composite priority: ≥3 Medium contributions → High; ≥3 Low → Medium
    function getCompositePriority(profile) {
        let highCount = 0, medCount = 0, lowCount = 0;
        for (const { gap } of profile.contributions) {
            // A synergy pairing is not a gap: Claret's synergies don't lift Armorer Depth. [PULL-13]
            if (gap.id.startsWith('mech-synergy-')) continue;
            if (gap.priority === 'High') highCount++;
            else if (gap.priority === 'Medium') medCount++;
            else lowCount++;
        }
        let pri = profile.contributions[0].gap.priority;
        if (medCount >= 3 && pri !== 'High') pri = 'High';
        else if (lowCount >= 3 && pri === 'Low') pri = 'Medium';
        return pri;
    }

    // Codependency/ladder penalty is computed per unit, not per card, then the card is split
    // below. [PULL-02]
    const PRIORITY_ORDER = ['High', 'Medium', 'Low', null];
    function dropPriority(current, levels) {
        const idx = PRIORITY_ORDER.indexOf(current);
        return PRIORITY_ORDER[Math.min(idx + levels, PRIORITY_ORDER.length - 1)];
    }
    function capPriority(current, ceiling) {
        // A ceiling never raises a priority — a great partner does not manufacture a need.
        return PRIORITY_ORDER.indexOf(ceiling) > PRIORITY_ORDER.indexOf(current) ? ceiling : current;
    }

    function critReaches(a, b) {
        const el = getElement(a);
        return [a, b].some(u => Object.entries(u.mechanics?.buffs || {})
            .some(([k, v]) => w(v) > 0 && (k === 'anomaly-crit' || k === `anomaly-crit:${el}`)));
    }

    function ceilingNotes(c, unit) {
        const notes = [];
        if (c.level === 0) {
            if (c.tag) notes.push({
                text: `Needs ${c.need} other agents of her kind on your roster — you have ${c.have}`,
                providers: []
            });
        } else {
            // Display only: an anomaly-crit buff on their element (Jane's) can still make a reaction,
            // so the engine doesn't claim there is none. The ceiling itself is unchanged. [CODEP-07]
            if (c.blocked && !critReaches(c.partner, c.second)) {
                // No providers, deliberately: formatDependencyReason substitutes a "more
                // valuable pull with X" sentence whenever providers are present, which
                // cannot express an element clash.
                notes.push({
                    text: `Your ${c.partner.name} and ${c.second.name} share an element — nothing for them to react with`,
                    providers: []
                });
            }
            if (c.better.length > 0) {
                const names = c.better.slice(0, 2).map(p => p.name).join(' or ');
                notes.push({
                    text: c.tag
                        ? `${unit.name} can work with these ${c.tag} agents, but your best teams would include ${names}`
                        : `${unit.name} has better potential with ${names}`,
                    providers: c.better,
                    upgrade: true // a step up, not a requirement, unless it leaves the unit Low [PULL-10]
                });
            }
        }
        return notes.length > 0 ? notes : null;
    }

    const penaltyCache = new Map();
    function unitPenalty(unit, basePriority) {
        const key = `${unit.id}:${basePriority}`;
        if (penaltyCache.has(key)) return penaltyCache.get(key);

        let result = { priority: basePriority, notes: null };
        const ceiling = ceilings.get(unit.id) ?? codependenceCeiling(unit, ownedUnits, allUnits);
        if (ceiling?.declared) {
            // A declared spec replaces the deduced drop rather than stacking with it. [CODEP-04]
            result = { priority: capPriority(basePriority, CEILING_PRIORITY[ceiling.level]), notes: ceilingNotes(ceiling, unit) };
        } else {
            const dep = checkTeamDependencies(unit, ownedUnits, allUnits);
            if (dep.hasUnmetDependency || dep.cannotFormTeam) {
                const severe = dep.cannotFormTeam || dep.cannotActivateBuffs;
                result = { priority: dropPriority(basePriority, severe ? 2 : 1), notes: dep.notes };
            }
            if (ceiling) result = { ...result, priority: capPriority(result.priority, CEILING_PRIORITY[ceiling.level]) };
        }
        penaltyCache.set(key, result);
        return result;
    }

    // Banner T0s floor at High; a support or stunner no owned carry can field floors a level
    // lower. Applied before the codependency/ladder penalty so that still discounts. [PULL-06]
    function bannerFloor(unit) {
        if (!isBannerT0(unit, opportunitySet)) return null;
        if (hasDPSRole(unit)) return 'High';
        return DPS_ARCHETYPES.some(a => legality.canFieldWith(unit, a)) ? 'High' : 'Medium';
    }
    function raiseTo(current, floor) {
        return floor && PRIORITY_VALS[floor] > PRIORITY_VALS[current] ? floor : current;
    }
    // A unit with a team card is raised to its ceiling here, and capped at it by the penalty. [PULL-01]
    const partnerCap = new Map(); // unitId → best verdict among its missing partners, or null [PULL-10]
    function unitVerdict(unit, basePriority) {
        const c = ceilings.get(unit.id);
        const floored = raiseTo(raiseTo(basePriority, bannerFloor(unit)), c?.tag ? CEILING_PRIORITY[c.level] : null);
        const judged = unitPenalty(unit, floored);
        if (!partnerCap.has(unit.id) || judged.priority === null) return judged;
        const cap = partnerCap.get(unit.id);
        return { ...judged, priority: cap === null ? null : capPriority(judged.priority, cap) };
    }

    // Card priority = highest composite priority among its first five units
    function cardPriorityOf(card) {
        return card.profiles.slice(0, 5)
            .map(p => getCompositePriority(p))
            .reduce((best, p) => PRIORITY_VALS[p] > PRIORITY_VALS[best] ? p : best, 'Low');
    }

    // Each unit judged on its own, from the same steps the cards use, for every card — not just
    // the ones that make the list. The budget below turns these into relative verdicts. [PULL-05]
    const absoluteVerdicts = new Map();
    const judgeAll = () => {
        absoluteVerdicts.clear();
        for (const card of sortedCards) {
            const cardPriority = cardPriorityOf(card);
            card.profiles.forEach((profile, i) => {
                const base = i < 5 ? cardPriority : getCompositePriority(profile);
                const { priority } = unitVerdict(profile.unit, base);
                const had = absoluteVerdicts.get(profile.unit.id);
                if (priority && (!had || PRIORITY_VALS[priority] > PRIORITY_VALS[had])) absoluteVerdicts.set(profile.unit.id, priority);
            });
        }
    };
    judgeAll();
    // Partners are judged on their own merits first, then cap their codependents. [PULL-10]
    if (missingPartners.size > 0) {
        for (const [id, { partners, noneOwned }] of missingPartners) {
            const best = partners.map(p => absoluteVerdicts.get(p)).filter(Boolean)
                .reduce((b, p) => (b === null || PRIORITY_VALS[p] > PRIORITY_VALS[b] ? p : b), null);
            // Ye Shunguang with neither Sunna nor Zhao owned is not a pull, unless she is on a
            // banner: that opportunity can drive later pulls. [PULL-10]
            partnerCap.set(id, noneOwned && !opportunitySet.has(id) ? null : best);
        }
        judgeAll();
    }

    const teamCoverage = buildTeamCoverage(dpsQuality, ownedStunners, ownedSupports, legality);
    const narrowArch = findNarrowArchetype(dpsQuality, teamCoverage);
    const fieldedArchs = DPS_ARCHETYPES.filter(a => dpsQuality[a] > 0);
    const ownedById = new Map(ownedUnits.map(u => [u.id, u]));

    // The archetypes whose teams a unit improves, from the gaps it answers. A support or stunner
    // must actually fit an owned carry of that archetype — joining is not activating. [PULL-08]
    function roleServes(unit) {
        const arch = getPrimaryDPSArchetype(unit);
        if (arch) return [arch];
        return fieldedArchs.filter(a => legality.carriesByArch[a].some(c =>
            legality.serves(unit, c) && mechanicsFitScore(unit, c) >= SUPPORT_GOOD_FIT));
    }
    function gapServes(gap, unit) {
        const m = gap.id.match(/^(?:dps|depth|support)-(\w+)(?::evasive)?$/);
        if (m && DPS_ARCHETYPES.includes(m[1])) return [m[1]];
        if (gap.id === 'stunner' || gap.id === 'stunner-depth') {
            const own = roleServes(unit);
            return gap.serves ? own.filter(a => gap.serves.includes(a)) : own;
        }
        if (gap.id === 'subdps-anomaly' || gap.id === 'anomaly-partner') return ['anomaly'];
        if (gap.id.startsWith('ladder-')) return [ceilings.get(unit.id)?.tag].filter(a => DPS_ARCHETYPES.includes(a));
        if (gap.id.startsWith('mech-synergy-')) {
            const partner = ownedById.get(gap.id.slice('mech-synergy-'.length));
            const partnerArch = partner && legality.isCarry(partner) ? getPrimaryDPSArchetype(partner) : null;
            if (partnerArch) return [partnerArch];
        }
        return roleServes(unit);
    }
    const unitServes = new Map();
    for (const profile of unitProfiles.values()) {
        const set = new Set();
        for (const { gap } of profile.contributions) for (const a of gapServes(gap, profile.unit)) set.add(a);
        unitServes.set(profile.unit.id, set);
    }

    const ownedSynergyIds = new Set(gaps.filter(g => g.id.startsWith('mech-synergy-')).flatMap(g => (g.units ?? []).map(u => u.id)));
    const recommendations = [];
    for (const card of sortedCards) {
        // Synergy is a reason line on a gap card, never a card of its own. [PULL-13]
        if (card.gap.id.startsWith('mech-synergy-')) continue;
        // The first five recommended units by the card's ladder. A rung tied across the fifth slot
        // continues only for units with synergy to one you own: Lighter beside Trigger for Soldier 11,
        // not for a lone Severian. A dropped unit takes no slot. [PULL-11]
        const recommendedProfiles = card.profiles.filter(p => absoluteVerdicts.has(p.unit.id));
        const cardProfiles = card.gap.id === BANNER_T0_GAP_ID ? recommendedProfiles.slice(0, 5) : (() => {
            const byId = new Map(recommendedProfiles.map(p => [p.unit.id, p]));
            const shown = [];
            for (const rung of ladderRungs(recommendedProfiles.map(p => p.unit), ladderView(gapsFilled, card.gap.score, card.gap.alternates, gapRole(card.gap)))) {
                if (shown.length >= 5) break;
                const room = 5 - shown.length;
                rung.units.forEach((u, i) => { if (i < room || ownedSynergyIds.has(u.id)) shown.push(byId.get(u.id)); });
            }
            return shown;
        })();
        Object.defineProperty(card, '_shown', { value: new Set(cardProfiles.map(p => p.unit.id)), configurable: true });
        if (cardProfiles.length === 0) continue;
        const cardUnits = cardProfiles.map(p => p.unit);

        const cardPriority = cardPriorityOf(card);
        const cardPriorityRank = GAP_PRIORITY_RANK[cardPriority] ?? 0;

        const displayTitle = card.gap.title;
        let displayReason = card.gap.reason;

        // mechSynergyByUnit collapses multiple pairs per unit into one sentence; structuralReasons dedupes by gap ID.
        const mechSynergyByUnit = new Map(); // unitName → { pairs: Set, priority }
        const structuralReasons  = new Map(); // gapId    → { reason, priority }

        for (const profile of cardProfiles) {
            for (const { gap: secGap, unitScore } of profile.contributions.slice(1)) {
                const gRank = GAP_PRIORITY_RANK[secGap.priority] ?? 0;
                if (gRank < cardPriorityRank - 1) continue;
                if (unitScore < 20) continue;

                if (secGap.id.startsWith('mech-synergy-') && secGap.bestPairName) {
                    const key = profile.unit.name;
                    if (!mechSynergyByUnit.has(key)) {
                        mechSynergyByUnit.set(key, { pairs: new Set(), priority: secGap.priority });
                    }
                    mechSynergyByUnit.get(key).pairs.add(secGap.bestPairName);
                } else if (!structuralReasons.has(secGap.id)) {
                    // A card speaks for its own category: another category's reason belongs on that
                    // category's card. Folded gaps, pairings and the banner card (which says why each
                    // banner pull matters) keep theirs. [PULL-13]
                    // An element line helps an archetype card you already play: with a fire anomaly
                    // carry, "no Ice DPS" says why Miyabi over Alice. With none, it is noise.
                    const cardArch = /^(dps|depth)-(\w+)$/.exec(card.gap.id)?.[2];
                    const elementHelps = secGap.id.startsWith('element-') && !!cardArch
                        && (legality.carriesByArch[cardArch] ?? []).some(c => isWorthBuildingOn(c) && !isBeneathMention(c));
                    const ownCategory = ownerOf(secGap) === card.gap || isPairing(secGap)
                        || card.gap.id === BANNER_T0_GAP_ID || elementHelps;
                    if (!ownCategory) continue;
                    const text = secGap.plainReason ?? secGap.reason;
                    // One line per sentence: never the card's own reason, never twice.
                    if (text === displayReason || [...structuralReasons.values()].some(e => e.reason === text)) continue;
                    structuralReasons.set(secGap.id, { reason: text, priority: secGap.priority });
                }
            }
        }

        // A team line ("Remielle completes a triple-anomaly team with your Miyabi and Yanagi") says
        // more than her synergy line with the same owned units; keep only the team line. [PULL-13]
        const teamLines = [card.gap, ...cardProfiles.flatMap(p => p.contributions.map(c => c.gap))]
            .filter(g => g.id.startsWith('ladder-') && g.covers && (g === card.gap || structuralReasons.has(g.id)));
        for (const g of teamLines) {
            const e = mechSynergyByUnit.get(g.units[0].name);
            if (e && [...e.pairs].every(p => g.covers.includes(p))) mechSynergyByUnit.delete(g.units[0].name);
        }
        // On a completion card, a synergy line with the carry it completes repeats the card. [CODEP-07]
        if (isCompletionGap(card.gap) || card.gap.id === TSO_GAP_ID) {
            for (const [name, e] of mechSynergyByUnit) {
                for (const p of [...e.pairs]) if (card.gap.covers.includes(p)) e.pairs.delete(p);
                if (e.pairs.size === 0) mechSynergyByUnit.delete(name);
            }
        }

        // Format mech-synergy entries: one sentence per unit, listing all pairs
        const additionalReasons = card.gap.note ? [{ reason: card.gap.note, priority: 'High' }] : [];
        // One line per owned partner set: "Cecilia, Sunna and Astra have mechanical synergy with your Severian".
        const byPairs = new Map(); // owned partners → { names, priority }
        for (const [unitName, { pairs, priority }] of mechSynergyByUnit) {
            const key = [...pairs].join(', ');
            if (!byPairs.has(key)) byPairs.set(key, { pairs: [...pairs], names: [], priority });
            const e = byPairs.get(key);
            e.names.push(unitName);
            if ((GAP_PRIORITY_RANK[priority] ?? 0) > (GAP_PRIORITY_RANK[e.priority] ?? 0)) e.priority = priority;
        }
        const andList = (xs) => xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
        // Strongest first; a clear-cut fit difference is said, not left to the ladder. [PULL-11]
        const fitTo = (name, pairs) => {
            const u = allUnits.find(x => x.name === name);
            return Math.max(0, ...pairs.map(p => ownedUnits.find(o => o.name === p)).filter(Boolean)
                .map(o => mechanicsFitScore(u, o)));
        };
        for (const { pairs, names, priority } of byPairs.values()) {
            // Groups follow the card's ladder: names on its top rung, then the rest in ladder order. [PULL-11]
            const rungs = ladderRungs(cardProfiles.map(p => p.unit), ladderView(gapsFilled, card.gap.score, card.gap.alternates, gapRole(card.gap)));
            const rungOf = new Map(rungs.flatMap((r, i) => r.units.map(u => [u.name, i])));
            const pos = new Map(rungs.flatMap(r => r.units).map((u, i) => [u.name, i]));
            const sorted = [...names].sort((x, y) => (pos.get(x) ?? 99) - (pos.get(y) ?? 99));
            const firstRung = Math.min(...sorted.map(n => rungOf.get(n) ?? 99));
            const lead = sorted.filter(n => (rungOf.get(n) ?? 99) === firstRung);
            const rest = sorted.filter(n => !lead.includes(n));
            const groups = [{ names: lead }, ...(rest.length ? [{ names: rest }] : [])];
            const verb = (xs) => (xs.length === 1 ? 'has' : 'have');
            const reason = groups.length === 1
                ? `${andList(groups[0].names)} ${verb(groups[0].names)} mechanical synergy with your ${andList(pairs)}`
                : `${andList(groups[0].names)} ${verb(groups[0].names)} the strongest mechanical synergy with your ${andList(pairs)}, then ${groups.slice(1).map(g => andList(g.names)).join(', then ')}`;
            additionalReasons.push({ reason, priority });
        }
        for (const entry of structuralReasons.values()) {
            additionalReasons.push(entry);
        }
        additionalReasons
            .sort((a, b) => (GAP_PRIORITY_RANK[b.priority] ?? 0) - (GAP_PRIORITY_RANK[a.priority] ?? 0));
        additionalReasons.splice(3); // cap at 3 entries per card

        // One card per gap. A penalized unit stays on it with its own verdict and its note; the
        // card ranks as its best unit. Ye Shunguang shares the attack card. [PULL-02]
        const kept = [];
        const notes = [];
        for (const profile of cardProfiles) {
            const judged = unitVerdict(profile.unit, cardPriority);
            const unitNotes = judged.notes;
            // A unit with a verdict anywhere stays listed on every gap it fills, Low at worst. [PULL-13]
            const priority = judged.priority ?? (absoluteVerdicts.has(profile.unit.id) ? 'Low' : null);
            if (priority === null) continue;   // dropped out of the list entirely
            kept.push({ profile, priority });
            for (const n of unitNotes ?? []) notes.push({ ...n, unit: { id: profile.unit.id, name: profile.unit.name } });
        }
        if (kept.length === 0) continue;
        mergeElementLines(additionalReasons);
        // Suggested in ladder order, so the two never disagree. [PULL-11]
        const isBannerCard = card.gap.id === BANNER_T0_GAP_ID;
        const units = isBannerCard ? kept.map(k => k.profile.unit) : ladderOrder(kept.map(k => k.profile.unit), ladderView(gapsFilled, card.gap.score, card.gap.alternates, gapRole(card.gap)));
        const rec = {
            priority: [kept.map(k => k.priority).reduce((b, p) => (PRIORITY_VALS[p] > PRIORITY_VALS[b] ? p : b)), card.gap.maxPriority ?? 'High']
                .reduce((a, b) => (PRIORITY_VALS[a] <= PRIORITY_VALS[b] ? a : b)), // [CODEP-08]
            title: displayTitle,
            reason: displayReason,
            additionalReasons,
            score: kept[0].profile.contributions[0].unitScore,
            rawScore: card.gap.rawScore ?? card.gap.score,
            units
        };
        if (notes.length) rec.teamDependencyNotes = notes;
        if (units.length > 1 && !isBannerCard) rec.ladder = gapLadder(units, ladderView(gapsFilled, card.gap.score, card.gap.alternates, gapRole(card.gap))); // [PULL-11]
        // A unit below the top rung because an owned carry already covers its element says so:
        // "Yidhari provides sufficient Ice coverage, so other attack agents are recommended before Sigrid". [PULL-11]
        const archOfCard = /^(?:dps|depth)-(\w+)$/.exec(card.gap.id)?.[1];
        if (archOfCard && rec.ladder) {
            const held = new Map(); // owned cover → units held back
            const rungs = ladderRungs(units, ladderView(gapsFilled, card.gap.score, card.gap.alternates, gapRole(card.gap)));
            const rungOf = new Map(rungs.flatMap((r, i) => r.units.map(u => [u.id, i])));
            units.forEach((u) => {
                const above = units.filter(a => rungOf.get(a.id) < rungOf.get(u.id));
                // Only when tier doesn't explain it, and the element really is covered (no open gap).
                if (!above.some(a => scoringTier(a) >= scoringTier(u))) return;
                const el = getElement(u);
                if (gaps.some(g => g.id === `element-${el}`)) return;
                const cover = ownedUnits.find(o => o.id !== u.id && hasDPSRole(o) && isWorthBuildingOn(o) && getElement(o) === el);
                if (!cover || !el) return;
                if (!held.has(cover)) held.set(cover, { El: el[0].toUpperCase() + el.slice(1), names: [] });
                held.get(cover).names.push(u.name);
            });
            for (const [cover, { El, names }] of held) {
                const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
                // Anomaly and crit coverage only partly stand in for each other: "some", not "sufficient".
                const crossFamily = (getPrimaryDPSArchetype(cover) === 'anomaly') !== (archOfCard === 'anomaly');
                additionalReasons.push({ reason: `${cover.name} provides ${crossFamily ? 'some' : 'sufficient'} ${El} coverage, so other ${archOfCard} agents are recommended before ${list}`, priority: rec.priority });
            }
            // An anomaly carry sharing an owned anomaly unit's element sits below a lower tier and says why:
            // "Aria shares Vivian's Ether element, so they trigger no disorders together — Alice is recommended before her". [PULL-11]
            const heldNames = new Set([...held.values()].flatMap(h => h.names));
            for (const u of units) {
                if (!gapsFilled.get(u.id)?.clash || heldNames.has(u.name)) continue;
                const passed = units.filter(a => rungOf.get(a.id) < rungOf.get(u.id) && scoringTier(a) > scoringTier(u));
                if (!passed.length) continue;
                const el = getElement(u);
                const mates = ownedUnits.filter(o => o.tags.includes('anomaly') && isWorthBuildingOn(o) && getElement(o) === el).map(o => o.name);
                const join = (xs) => xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
                const El = el[0].toUpperCase() + el.slice(1);
                additionalReasons.push({ reason: `${u.name} shares ${join(mates)}'s ${El} element, so they trigger no disorders together — ${join(passed.map(a => a.name))} ${passed.length === 1 ? 'is' : 'are'} recommended before ${u.name}`, priority: rec.priority });
            }
        }
        // Alternates say why they sit lower; a conditional support names the teammate it needs. [PULL-14]
        const supportArch = /^support-(\w+)$/.exec(card.gap.id)?.[1];
        if (supportArch) {
            const join = (xs) => xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
            const alts = units.filter(u => card.gap.alternates?.has(u.id)).map(u => u.name);
            const built = units.filter(u => !card.gap.alternates?.has(u.id)).map(u => u.name);
            if (alts.length && built.length) additionalReasons.push({ reason: `${join(alts)} ${alts.length === 1 ? 'works' : 'work'} on ${supportArch} teams, but ${join(built)} ${built.length === 1 ? 'is' : 'are'} built for them`, priority: rec.priority });
            // One line per set of teammates: "Sunna and Cecilia support anomaly teams alongside your Nangong".
            const byMates = new Map();
            for (const { unit, with: mates } of card.gap.conditional ?? []) {
                if (!units.some(u => u.id === unit.id) || mates.length === 0) continue;
                const key = join(mates.map(m => m.name));
                byMates.set(key, [...(byMates.get(key) ?? []), unit]);
            }
            for (const [mates, us] of byMates) {
                const named = units.filter(u => us.includes(u)).map(u => u.name);
                additionalReasons.push({ reason: `${join(named)} ${named.length === 1 ? 'supports' : 'support'} ${supportArch} teams alongside your ${mates}`, priority: rec.priority });
            }
        }
        Object.defineProperty(rec, '_card', { value: card, enumerable: false });
        recommendations.push(rec);
    }

    // Priority budget: rank every entry the way a player would choose pulls, then let only the
    // first few keep High or Medium. Demotes, never promotes. [PULL-08]
    const picked = new Set();
    // An archetype you already field with a carry worth building on is depth, not fresh coverage:
    // Kafka adds nothing new beside Miyabi. [PULL-08]
    const fielded = new Set(DPS_ARCHETYPES.filter(a => legality.carriesByArch[a].some(isWorthBuildingOn)));
    const freshOf = (serves) => [...serves].filter(a => !picked.has(a) && a !== narrowArch && !fielded.has(a));
    const isPullable = (u) => opportunitySet.has(u.id);
    const servesOf = (u) => [...(unitServes.get(u.id) ?? [])];
    const compareKeys = (a, b) => {
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i];
        return 0;
    };
    // An entry is a set of alternatives you'd pull one of, so it ranks as its best unit.
    // A stunner or support slot nobody has filled yet is fresh coverage, like an archetype. [PULL-13]
    const slotOf = (rec) => /^stunner/.test(rec._card.gap.id) ? ['slot:stunner']
        : /^support-/.test(rec._card.gap.id) ? ['slot:support'] : [];
    const unitRankKey = (u, rec) => {
        const serves = [...servesOf(u), ...slotOf(rec)];
        const fresh = freshOf(serves);
        const narrowOnly = !!narrowArch && serves.length > 0 && serves.every(a => a === narrowArch);
        const bannerT0 = isBannerT0(u, opportunitySet) && absoluteVerdicts.get(u.id) === 'High';
        // A banner lifts a unit only when it brings fresh coverage. [PULL-08]
        return [bannerT0 ? 1 : 0, narrowOnly ? 0 : 1, fresh.length > 0 ? 1 : 0, fresh.length > 0 && isPullable(u) ? 1 : 0,
            fresh.length, rec.score, -u.tier];
    };
    // A card ranks by the units an earlier pick has not already placed: a duplicate listing is
    // there to show the gap, not to win a second budget slot. [PULL-13]
    const rankKey = (rec) => {
        // A banner T0 with an entry of her own is ranked there, not by every card that lists her.
        const bannerCard = cardsByGapId.get(BANNER_T0_GAP_ID);
        const ownEntry = (u) => rec._card.gap.id !== BANNER_T0_GAP_ID && !!bannerCard?.gap.units.some(x => x.id === u.id);
        const fresh = rec.units.filter(u => !unitVerdicts.has(u.id) && !ownEntry(u));
        const pool = fresh.length > 0 ? fresh : rec.units;
        // Completing an owned codependent's team outranks everything. [CODEP-07]
        const completes = isCompletionGap(rec._card.gap) ? 1 : 0;
        return [completes, fresh.length > 0 ? 1 : 0, ...pool.map(u => unitRankKey(u, rec)).sort(compareKeys)[0]];
    };

    // How a unit compares with its entry's lead: same fresh coverage, same availability. [PULL-08]
    const unitStanding = (u) => {
        const fresh = freshOf(unitServes.get(u.id) ?? []);
        return { fresh: fresh.sort().join(','), pullable: isPullable(u), count: fresh.length };
    };
    const sameStanding = (a, b) => a.fresh === b.fresh && a.pullable === b.pullable && a.count === b.count;

    const ordered = [];
    const remaining = [...recommendations];
    const budgetUsed = { High: 0, Medium: 0 };
    const unitVerdicts = new Map();
    const capAt = (priority, ceiling) => PRIORITY_ORDER.indexOf(priority) < PRIORITY_ORDER.indexOf(ceiling) ? ceiling : priority;
    while (remaining.length > 0) {
        let bestIdx = 0;
        for (let i = 1; i < remaining.length; i++) {
            if (compareKeys(rankKey(remaining[i]), rankKey(remaining[bestIdx])) < 0) bestIdx = i;
        }
        const rec = remaining.splice(bestIdx, 1)[0];

        // Alternatives that match the lead keep the entry's priority; the rest sit one level lower.
        const standings = new Map(rec.units.map(u => [u.id, unitStanding(u)]));
        const lead = [...rec.units].sort((a, b) => compareKeys(unitRankKey(a, rec), unitRankKey(b, rec)))[0];
        rec.serves = [...servesOf(lead), ...slotOf(rec)];
        const leadStanding = standings.get(lead.id);
        const matchesLead = (u) => sameStanding(standings.get(u.id), leadStanding);
        rec.units = [...rec.units.filter(matchesLead), ...rec.units.filter(u => !matchesLead(u))];

        const before = rec.priority;
        if (before === 'High' && budgetUsed.High < PRIORITY_BUDGET.High) {
            budgetUsed.High++;
        } else if ((before === 'High' || before === 'Medium') && budgetUsed.Medium < PRIORITY_BUDGET.Medium) {
            rec.priority = 'Medium';
            budgetUsed.Medium++;
        } else {
            rec.priority = 'Low';
        }
        if (rec.priority !== before) rec.budgetedFrom = before;

        const verdictFor = (u) => {
            const own = absoluteVerdicts.get(u.id) ?? rec.priority;
            const entryLevel = matchesLead(u) ? rec.priority : dropPriority(rec.priority, 1) ?? 'Low';
            return capAt(own, entryLevel);
        };
        for (const u of rec.units) {
            if (!unitVerdicts.has(u.id)) unitVerdicts.set(u.id, verdictFor(u));
        }
        // Shown in ladder order; the banner card in banner order. [PULL-11]
        rec.units = rec._card.gap.id === BANNER_T0_GAP_ID ? rec._card.gap.units.filter(u => rec.units.includes(u)) : ladderOrder(rec.units, ladderView(gapsFilled, rec._card.gap.score, rec._card.gap.alternates, gapRole(rec._card.gap)));
        // Profiles the card does not show follow its first entry.
        if (!rec._card._budgeted) {
            Object.defineProperty(rec._card, '_budgeted', { value: true });
            for (const profile of rec._card.profiles.filter(p => !rec._card._shown?.has(p.unit.id))) {
                const u = profile.unit;
                if (!absoluteVerdicts.has(u.id) || unitVerdicts.has(u.id)) continue;
                standings.set(u.id, unitStanding(u));
                unitVerdicts.set(u.id, verdictFor(u));
            }
        }

        rec.serves.forEach(a => picked.add(a));
        ordered.push(rec);
    }

    const filteredRecommendations = ordered
        .map((rec, i) => ({ rec, i }))
        .sort((a, b) => ((PRIORITY_VALS[b.rec.priority] ?? 0) - (PRIORITY_VALS[a.rec.priority] ?? 0)) || (a.i - b.i))
        .map(x => x.rec)
        .slice(0, maxRecommendations);

    const limitedSCount = ownedUnits.filter(u => u.rank === 'S' && u.limited).length;
    const highPriorityGapCount = gaps.filter(g => g.priority === 'High').length;
    const assessment = buildAssessment(
        dpsQuality, supportQuality, stunnerQuality, elementQuality,
        compositeScore, limitedSCount,
        { ownedDPS, ownedSupports, ownedStunners },
        highPriorityGapCount, gaps, teamCoverage
    );

    return {
        assessment,
        recommendations: filteredRecommendations,
        unitVerdicts,
        absoluteVerdicts,
        coverage: {
            dpsQuality, supportQuality, stunnerQuality, elementQuality,
            ownedDPS, ownedSubdps, ownedSupports, ownedStunners, ownedByElement,
            teamCoverage
        },
        allGaps: gaps,
        compositeScore,
        calibration
    };
}

function detectDPSGaps(gaps, dpsQuality, ownedDPS, unownedLimitedS, sortCandidatesFn, legality, storyUnits = []) {
    for (const arch of DPS_ARCHETYPES) {
        const quality = dpsQuality[arch];
        if (quality >= 75) continue;

        let score = quality === 0 ? 100 :
                    quality <= 25 ? 80 :
                    quality <= 40 ? 50 : 30;

        const hasAnySRank = ownedDPS[arch].some(u => u.rank === 'S');
        if (!hasAnySRank && score < 50) score = 50;

        const hasSubdpsOnly = quality === 0 && ownedDPS[arch].some(u => !legality.isCarry(u));
        const primaryCount = ownedDPS[arch].filter(legality.isCarry).length;
        const noneWorthNaming = ownedDPS[arch].filter(legality.isCarry).every(isBeneathMention);
        const reason = storyPrefix(storyUnits.filter(u => getPrimaryDPSArchetype(u) === arch), hasSubdpsOnly
            ? `You have ${arch} sub-DPS agents but no primary ${arch} DPS to lead your teams`
            : quality === 0
            ? `You have no ${arch} DPS at all`
            : noneWorthNaming
            ? `You have only ${rankWords(ownedDPS[arch].filter(legality.isCarry))} ${arch} DPS`
            : quality <= 25
            ? `Your ${arch} DPS coverage is very weak — a premium ${arch} DPS would be a major upgrade`
            : !hasAnySRank
            ? `Your ${arch} coverage relies entirely on A-rank options — a premium DPS would be a significant upgrade`
            : quality <= 40
            ? `${weakCarryPhrase(ownedDPS[arch].filter(legality.isCarry), arch) ?? `Your ${arch} DPS coverage is thin`} — a premium DPS would be a major improvement`
            : primaryCount <= 1
            ? `Your ${arch} options are limited to a single primary DPS — more options would give team-building flexibility`
            : `You have decent ${arch} coverage, but a premium option would strengthen your roster`);

        const candidates = sortCandidatesFn(
            unownedLimitedS.filter(u => getPrimaryDPSArchetype(u) === arch && !isSubdps(u))
        );

        if (candidates.length > 0) {
            gaps.push({ id: `dps-${arch}`, title: `${capitalize(arch)} DPS`, reason: String(reason), plainReason: reason.plain, score, units: candidates });
        }
    }
}

// Which archetypes a buff lands on at full value. ATK lands at 0.33 on rupture and 0.5 on
// armorer, as in the scorer; element damage lands everywhere. [PULL-14]
const BUFF_ONLY_ON = {
    buildup: ['anomaly'], disorders: ['anomaly'], anomaly: ['anomaly'], 'anomaly-crit': ['anomaly'], ap: ['anomaly'], am: ['anomaly'],
    sheer: ['rupture'], hp: ['rupture'], laceration: ['armorer'], def: ['armorer'], aftershock: ['attack'],
    atk: ['attack', 'anomaly'],
};
function buffLandsFully(key, arch) {
    const base = key.split(':')[0];
    if (ELEMENTS.includes(base)) return true;
    return (BUFF_ONLY_ON[base] ?? DPS_ARCHETYPES).includes(arch);
}
const buffWeight = (v) => typeof v === 'number' ? v : Math.max(0, ...(v?.cases ?? []).map(c => c.value ?? 0));
// At least one of the unit's highest-weight buffs lands at full value on the archetype. [PULL-14]
function topBuffLands(unit, arch) {
    const buffs = Object.entries(unit.mechanics?.buffs ?? {}).map(([k, v]) => [k, buffWeight(v)]).filter(([, w]) => w > 0);
    const top = Math.max(0, ...buffs.map(([, w]) => w));
    return top > 0 && buffs.some(([k, w]) => w === top && buffLandsFully(k, arch));
}

// A unit that can fill a team's support slot: a support or defense unit, or an unconditional
// pseudo-role support (Remielle, not Cissia's two-electric case). A pseudo-stunner (Caesar) is not. [PULL-14]
function isSupportSlot(unit) {
    const roles = unit.mechanics?.pseudoRole ?? [];
    if (roles.some(e => e === 'stun' || e?.role === 'stun')) return false;
    const pseudoSupport = roles.some(e => e === 'support' || (e?.role === 'support' && !e.when));
    if (hasDPSRole(unit)) return pseudoSupport;
    return pseudoSupport || unit.tags.includes('support') || unit.tags.includes('defense');
}

// A support's standing for one carry: dedicated (`intended`), alternate (neither intended nor
// avoided, its top buff lands), or none. Either way it must serve the carry. [PULL-14]
function supportStanding(unit, carry, arch, legality) {
    if (unit.id === carry.id) return null;
    const a = unit.mechanics?.archetypes ?? {};
    const hit = (list) => (list ?? []).some(spec => archetypeSpecMatches(spec, [arch], carry));
    if (hit(a.avoid) || !legality.serves(unit, carry)) return null;
    if (hit(a.intended)) return 'dedicated';
    return topBuffLands(unit, arch) ? 'alternate' : null;
}

// Coverage levels [PULL-14]: full (limited, dedicated, T0.5 or better), partial (any other
// S-rank), stopgap (an A-rank), none. T3 and below cover nothing.
const COVERAGE = { none: 0, stopgap: 1, partial: 2, full: 3 };
function coverageLevel(unit, standing) {
    if (!standing || unit.tier >= 3) return COVERAGE.none;
    if (unit.rank !== 'S') return COVERAGE.stopgap;
    return standing === 'dedicated' && unit.limited && unit.tier <= 0.5 ? COVERAGE.full : COVERAGE.partial;
}
// Partial or stopgap coverage lowers the card by less than one priority level. [PULL-14]
const SUPPORT_GAP_SCORE = { [COVERAGE.none]: 80, [COVERAGE.stopgap]: 72, [COVERAGE.partial]: 64 };

// One support gap per archetype you play, sized by its best owned coverage. Candidates beat it:
// dedicated first, alternates on a lower rung. [PULL-14]
function detectSupportGaps(gaps, ownedUnits, ownedDPS, dpsQuality, unownedLimitedS, legality) {
    for (const arch of DPS_ARCHETYPES) {
        if (dpsQuality[arch] <= 0) continue;
        const carries = ownedDPS[arch].filter(u => legality.isCarry(u) && isWorthBuildingOn(u) && !fillsOwnTeam(u));
        if (carries.length === 0) continue;
        const rate = (u) => {
            const standings = carries.map(c => supportStanding(u, c, arch, legality)).filter(Boolean);
            const standing = standings.includes('dedicated') ? 'dedicated' : standings[0] ?? null;
            return { u, standing, level: coverageLevel(u, standing) };
        };
        const byLevel = (a, b) => b.level - a.level || (a.standing === 'dedicated' ? -1 : 0) - (b.standing === 'dedicated' ? -1 : 0) || a.u.tier - b.u.tier;
        const best = ownedUnits.filter(isSupportSlot).map(rate).filter(x => x.level > 0).sort(byLevel)[0];
        const level = best?.level ?? COVERAGE.none;
        if (level === COVERAGE.full) continue;
        const offered = unownedLimitedS.filter(isSupportSlot).map(rate).filter(x => x.level > level);
        if (offered.length === 0) continue;
        // An owned S-rank built for this archetype with no legal team yet (Sunna beside a lone
        // Miyabi) covers nothing, but the card says why rather than "only A-rank". [PULL-14]
        const dormant = ownedUnits.filter(u => isSupportSlot(u) && u.rank === 'S'
            && (u.mechanics?.archetypes?.intended ?? []).includes(arch) && rate(u).level === 0
            && carries.some(c => legality.couldShareTeam(u, c))).sort((a, b) => a.tier - b.tier)[0];
        const reason = dormant && level < coverageLevel(dormant, 'dedicated')
            ? `${dormant.name} can work on ${arch} teams, but only once you acquire the right partners`
            : level === COVERAGE.none
            ? `You have no ${arch} support — a dedicated ${arch} support multiplies your ${arch} DPS significantly`
            : level === COVERAGE.stopgap
            ? ((best.u.acquisition ?? []).includes('initial')
                ? `You have only A-rank ${arch} supports — a limited ${arch} support would be a major upgrade`
                : `Your best ${arch} support is ${best.u.name}, an A-rank stopgap — a limited ${arch} support would be a major upgrade`)
            : best.standing === 'alternate'
            ? `Your best ${arch} support is ${best.u.name}, who works on ${arch} teams but isn't built for them — a dedicated ${arch} support would be an upgrade`
            : !best.u.limited
            ? `Your best ${arch} support is ${best.u.name}, a standard S-rank — a limited ${arch} support would be an upgrade`
            : `Your best ${arch} support is ${best.u.name} (T${best.u.tier}) — a top-tier ${arch} support would be an upgrade`;
        // A support whose join doesn't name the archetype needs a teammate to switch on: name the
        // owned ones (never an initial unit). [PULL-14]
        const enablers = (u) => ownedUnits.filter(t => t.id !== u.id && t.tier < 3 && !(t.acquisition ?? []).includes('initial')
            && joinsOn(u, t) && carries.some(c => (c.id === t.id ? legality.canShareTeam(u, c) : isLegalTrio(u, c, t))));
        gaps.push({
            id: `support-${arch}`,
            title: `${capitalize(arch)} Support`,
            reason,
            score: SUPPORT_GAP_SCORE[level],
            coverage: level,
            units: offered.sort(byLevel).map(x => x.u),
            alternates: new Set(offered.filter(x => x.standing === 'alternate').map(x => x.u.id)),
            conditional: offered.filter(x => !(x.u.join ?? []).includes(arch) && !isPullFlex(x.u))
                .map(x => ({ unit: x.u, with: enablers(x.u) })),
        });
    }
}

function detectStunnerGap(gaps, stunnerQuality, ownedStunners, dpsQuality, unownedLimitedS, sortCandidatesFn, legality) {
    const ownedLimitedStunners = ownedStunners.filter(u => u.rank === 'S' && u.limited);
    const limitedStunnerCount = ownedLimitedStunners.length;

    // A candidate must be able to stun for a carry you own: one worth building on if there is
    // one [PULL-09], otherwise any. With no carry at all, anyone can. [PULL-07]
    const ownedCarries = carriesNeedingSlots(legality);
    if (ownedCarries === null) return;
    const stunsForRoster = (u) => ownedCarries.length === 0 || ownedCarries.some(c => legality.serves(u, c) && stunnerFitsCarry(u, c));

    // A limited stunner only covers the team types it can legally join. [PULL-07]
    const PLAYED_QUALITY = 40;
    // Team types whose carries leave a stunner slot; Phoenix's team has none. [CODEP-06]
    const fieldsFor = (u, a) => legality.carriesByArch[a].some(c => !fillsOwnTeam(c) && legality.serves(u, c) && stunnerFitsCarry(u, c));
    const played = DPS_ARCHETYPES.filter(a => dpsQuality[a] >= PLAYED_QUALITY
        && legality.carriesByArch[a].some(c => !fillsOwnTeam(c)));
    const uncovered = played.filter(a => !ownedLimitedStunners.some(s => fieldsFor(s, a)));

    if (limitedStunnerCount > 0 && uncovered.length > 0) {
        const fallback = ownedStunners.filter(s => uncovered.some(a => fieldsFor(s, a)));
        const fallbackBest = getBestTier(fallback);
        const fallbackQuality = fallbackBest !== null ? tierToQuality(fallbackBest) : 0;
        const score = fallbackQuality <= 10 ? 70 :
                      fallbackQuality <= 25 ? 55 :
                      fallbackQuality <= 40 ? 45 : 35;
        const names = ownedLimitedStunners.map(u => u.name);
        const nameList = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
        const archList = uncovered.length === 1 ? uncovered[0] : `${uncovered.slice(0, -1).join(', ')} or ${uncovered.at(-1)}`;
        // "Can't join" only when no legal team exists with what you own; Nangong beside Sunna can
        // join an attack team, she just doesn't cover it. [PULL-07]
        const joinsAtAll = uncovered.some(a => ownedLimitedStunners.some(st =>
            legality.carriesByArch[a].some(c => legality.canShareTeam(st, c))));
        const verb = joinsAtAll ? `${names.length === 1 ? "isn't" : "aren't"} enough coverage for` : "can't join";
        const reason = `Your limited stunner${names.length === 1 ? '' : 's'} ${nameList} ${verb} your ${archList} teams — a premium stunner for those would greatly strengthen them`;
        const candidates = sortCandidatesFn(unownedLimitedS.filter(u =>
            u.tags.includes('stun') && uncovered.some(a => fieldsFor(u, a))
        ));
        if (candidates.length > 0) {
            gaps.push({ id: 'stunner', title: 'Premium Stunner', reason, score, units: candidates, serves: uncovered });
        }
        return;
    }

    if (limitedStunnerCount === 0) {
        // With no carry worth building on, the stunner waits for the DPS it will serve. [GAP-11]
        const noCarry = !DPS_ARCHETYPES.some(a => legality.carriesByArch[a].some(isWorthBuildingOn));
        const score = noCarry ? NO_CARRY_STUNNER_SCORE :
                      stunnerQuality <= 10 ? 70 :
                      stunnerQuality <= 25 ? 55 :
                      stunnerQuality <= 40 ? 45 : 35;

        const reason = noCarry
            ? "You have no premium stunner yet — the DPS you pull next will want one, but pull the DPS first"
            : stunnerQuality <= 10
            ? `Your ${ownedCarries.length && ownedCarries.every(c => getPrimaryDPSArchetype(c) === 'anomaly') ? 'anomaly' : 'crit'} DPS units want optimal stunners to maximize their damage potential`
            : stunnerQuality <= 25
            ? `Your best stunner is ${describeUnit(bestOf(ownedStunners))} — an upgrade would greatly strengthen your teams`
            : stunnerQuality <= 40
            ? 'Your stunner options are limited — a premium stunner would improve team flexibility'
            : 'You have standard stunner options but no limited S-rank — a premium stunner would add flexibility for tougher content';

        const candidates = sortCandidatesFn(unownedLimitedS.filter(u => u.tags.includes('stun') && stunsForRoster(u)));
        if (candidates.length > 0) {
            gaps.push({ id: 'stunner', title: 'Premium Stunner', reason, score, units: candidates });
        }
    } else {
        // Depth is per team type: one played with at most one premium stunner (limited, T0.5 or
        // better) that fields it. Dialyn alone for attack and rupture opens it beside Trigger and
        // Nangong. [GAP-12]
        const premium = ownedLimitedStunners.filter(u => u.tier <= PREMIUM_STUNNER_TIER);
        const pool = unownedLimitedS.filter(u => u.tags.includes('stun'));
        // Only team types a candidate could deepen: Nangong's anomaly teams have no second. [GAP-12]
        const thin = played.filter(a => premium.filter(s => fieldsFor(s, a)).length <= 1 && pool.some(u => fieldsFor(u, a)));
        if (thin.length === 0) return;
        const strong = thin.filter(a => dpsQuality[a] >= 75).length;
        const score = strong >= 2 ? 60 : strong === 1 ? 50 : 40;
        const list = (xs) => xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
        const sole = new Map(); // premium stunner → the thin team types she alone fields
        const bare = [];
        for (const a of thin) {
            const s = premium.find(p => fieldsFor(p, a));
            if (s) sole.set(s, [...(sole.get(s) ?? []), a]); else bare.push(a);
        }
        const parts = [...sole].map(([s, archs]) => `${s.name} is your only premium stunner for your ${list(archs)} teams`);
        if (bare.length) parts.push(`your ${list(bare)} teams have no premium stunner`);
        const said = parts.join('; ');
        const reason = `${said[0].toUpperCase()}${said.slice(1)} — another premium stunner would give flexibility across team compositions`;
        const candidates = sortCandidatesFn(pool.filter(u => thin.some(a => fieldsFor(u, a))));
        if (candidates.length > 0) {
            gaps.push({ id: 'stunner-depth', title: 'Stunner Depth', reason, score, units: candidates, serves: thin });
        }
    }
}
const PREMIUM_STUNNER_TIER = 0.5;

// Below every DPS gap: a carry comes before the stunner that serves it. [GAP-11]
const NO_CARRY_STUNNER_SCORE = 35;

// A stunless carry (Ye Shunguang) is recommended only the stunners its synergy names. [PULL-15]
function stunnerFitsCarry(s, c) {
    if (c.mechanics?.utility?.stunless !== true) return true;
    return (c.synergy?.units ?? []).includes(s.name) || (s.synergy?.units ?? []).includes(c.name);
}

// A filled slot is still a gap when the best unowned candidate is this many tiers ahead. [GAP-06]
const UPGRADE_TIERS = 1.5;
const OUTCLASSED_SCORE = 25;
function isOutclassed(ownedTier, candidateTier) {
    return ownedTier !== null && candidateTier !== null && ownedTier - candidateTier >= UPGRADE_TIERS;
}

function detectSubdpsGap(gaps, dpsQuality, ownedSubdps, unownedLimitedS, sortCandidatesFn, ownedUnits) {
    const anomBest = getBestTier(ownedSubdps.anomaly.filter(u => isReactionPartner(u)));
    const anomSubdpsQuality = anomBest !== null ? tierToQuality(anomBest) : 0;
    if (dpsQuality.anomaly >= 50) {
        const anomalyCarries = ownedUnits.filter(u => getPrimaryDPSArchetype(u) === 'anomaly'
            && !isSubdps(u, ownedUnits) && !isLumenElement(u));
        const declared = declaredTeamFilter(anomalyCarries);
        const candidates = sortCandidatesFn(
            unownedLimitedS.filter(u => isSubdps(u, ownedUnits) && isReactionPartner(u) && declared(u))
        );
        const weak = anomSubdpsQuality < 40;
        const outclassed = isOutclassed(anomBest, getBestTier(candidates));
        if ((weak || outclassed) && candidates.length > 0) {
            // Two on-field carries of different elements already react; the sub-DPS is the upgrade. [GAP-02]
            const carries = ownedUnits.filter(u => isReactionPartner(u) && !isSubdps(u, ownedUnits));
            const carriesReact = carries.some(a => carries.some(b => getDisorderElement(a) !== getDisorderElement(b)));
            const reason = !weak
                ? `Your best anomaly sub-DPS is far behind what is available — ${candidates[0].name} is a clear step up`
                : carriesReact && anomSubdpsQuality === 0
                ? 'Your anomaly carries can react with each other, but an off-field sub-DPS partner is the stronger setup'
                : anomSubdpsQuality === 0
                ? 'Anomaly teams perform best with two anomaly agents — you need a sub-DPS partner'
                : 'Anomaly teams perform best with two anomaly agents — your current sub-DPS is too weak to reliably fill this role';
            gaps.push({
                id: 'subdps-anomaly',
                title: 'Anomaly Sub-DPS',
                reason,
                score: !weak ? OUTCLASSED_SCORE : anomSubdpsQuality === 0 ? 45 : 35,
                units: candidates
            });
        }
    }

    const atkBest = getBestTier(ownedSubdps.attack);
    const atkSubdpsQuality = atkBest !== null ? tierToQuality(atkBest) : 0;
    if (dpsQuality.attack >= 75 && atkSubdpsQuality < 50) {
        const candidates = sortCandidatesFn(
            unownedLimitedS.filter(u => subdpsArchetypes(u).includes('attack') && isSubdps(u, ownedUnits))
        );
        if (candidates.length > 0) {
            gaps.push({
                id: 'subdps-attack',
                title: 'Attack Sub-DPS',
                reason: 'You have strong attack DPS but no attack sub-DPS partner — niche, but adds flexibility',
                score: 20,
                units: candidates
            });
        }
    }
}

// An owned carry whose declared codependent team is one pull from complete: Velina for an owned
// Phoenix + Remielle. The pull that turns an owned unit on outranks any coverage gap. [CODEP-07]
// Pseudo-role sub-DPS and nothing else (Vivian, Velina); Remielle also supports.
function isPureSubdps(unit) {
    const roles = unit.mechanics?.pseudoRole;
    return Array.isArray(roles) && roles.length > 0 && roles.every(e => (typeof e === 'string' ? e : e?.role) === 'subdps');
}

const isCompletionGap = (g) => g.id.startsWith('team-completion');

// The one hand-written team: Trigger, SAnby and Orphie. SAnby is a starter and Orphie T1.5, so no
// rule derives it; owning two of the three offers the third, SAnby included, at Medium at most. [CODEP-08]
const TSO_GAP_ID = 'trigger-sanby-orphie';
const TSO_TEAM = ['trigger', 'sanby', 'orphie'];
function detectTriggerSAnbyOrphieGap(gaps, ownedUnits, allUnits) {
    const owned = TSO_TEAM.filter(id => ownedUnits.some(u => u.id === id));
    if (owned.length !== 2) return;
    const missing = allUnits.find(u => TSO_TEAM.includes(u.id) && !owned.includes(u.id));
    if (!missing) return;
    const names = owned.map(id => ownedUnits.find(u => u.id === id).name);
    gaps.push({
        id: TSO_GAP_ID,
        title: `Completes your ${names.join(' + ')} team`,
        reason: `${missing.name} completes your ${names.join(' + ')} team`,
        note: "This team isn't essential, but SAnby and Orphie get the most out of each other with the full team",
        score: 55,
        maxPriority: 'Medium',
        covers: names,
        units: [missing]
    });
}

export function detectTeamCompletionGap(gaps, ownedUnits, unownedLimitedS, allUnits = ownedUnits, legality = makeTeamLegality(ownedUnits, allUnits)) {
    // One legality rule [PULL-07]; never a T1.5, so the sentence names only who the card lists. [PULL-09]
    const canComplete = (u, carry) => u.tier < NARROW_TIER && legality.serves(u, carry);
    const topValue = (unit, team) => {
        const spec = unit.mechanics.scaling.codependent;
        return Math.max(...spec.cases.filter(c => !c.when
            || evaluatePredicate(c.when, { team, self: unit, consumer: null })).map(c => w(c.value)));
    };
    const completes = new Map(); // candidate id → { unit, carries: Map(carryName → mateName) }
    const liftOf = new Map(); // carry name → levels a completing pull adds
    for (const carry of ownedUnits) {
        if (!isCodependent(carry) || !isWorthBuildingOn(carry) || !hasDPSRole(carry)) continue;
        // A plain-number codependent (Ye Shunguang) names no cases: her partners are whoever
        // supplies the need no owned unit does (Sunna or Zhao). One pull completes her. [CODEP-07]
        if (!isConditionalSpec(carry.mechanics.scaling.codependent)) {
            const others = ownedUnits.filter(u => u.id !== carry.id);
            const dep = checkTeamDependencies(carry, others, allUnits);
            if (!dep.hasUnmetDependency) continue;
            const providers = new Set(dep.notes.flatMap(n => n.providers.map(p => p.id)));
            for (const u of unownedLimitedS.filter(u => providers.has(u.id) && canComplete(u, carry))) {
                const mate = others.find(a => isValidTeam(carry, a, u));
                if (!mate) continue;
                if (!completes.has(u.id)) completes.set(u.id, { unit: u, carries: new Map() });
                completes.get(u.id).carries.set(carry.name, null); // her partner, not a mate, completes her
                liftOf.set(carry.name, w(carry.mechanics.scaling.codependent));
            }
            continue;
        }
        const top = Math.max(...carry.mechanics.scaling.codependent.cases.map(c => w(c.value)));
        const mates = ownedUnits.filter(u => u.id !== carry.id);
        let current = 0;
        for (const a of mates) for (const b of mates) {
            if (a.id < b.id && isValidTeam(carry, a, b)) current = Math.max(current, topValue(carry, [carry, a, b]));
        }
        if (current >= top) continue;
        for (const u of unownedLimitedS.filter(u => canComplete(u, carry))) {
            // Two pure sub-DPS make no recommendable team: Velina/Remielle/Vivian. [CODEP-07]
            const mate = mates.find(a => !(isPureSubdps(a) && isPureSubdps(u)) && isValidTeam(carry, a, u) && topValue(carry, [carry, a, u]) === top);
            if (!mate) continue;
            if (!completes.has(u.id)) completes.set(u.id, { unit: u, carries: new Map() });
            completes.get(u.id).carries.set(carry.name, mate.name);
            liftOf.set(carry.name, top - current);
        }
    }
    if (completes.size === 0) return;
    // One card per team: carries joined by a shared completing pull. Ye Shunguang's partner
    // never shares a card with Phoenix's. [CODEP-07]
    const groupOf = new Map();
    const find = (n) => { while (groupOf.get(n) !== n) n = groupOf.get(n); return n; };
    for (const e of completes.values()) {
        const names = [...e.carries.keys()];
        for (const n of names) if (!groupOf.has(n)) groupOf.set(n, n);
        for (const n of names.slice(1)) groupOf.set(find(n), find(names[0]));
    }
    const groups = new Map(); // root carry → entries
    for (const e of completes.values()) {
        const root = find([...e.carries.keys()][0]);
        if (!groups.has(root)) groups.set(root, []);
        groups.get(root).push(e);
    }
    // Past two candidates the ladder lists them; the sentence names what they share. [CODEP-07]
    const roleOf = (u) => (hasDPSRole(u) && getPrimaryDPSArchetype(u) ? `${getPrimaryDPSArchetype(u)} DPS`
        : u.tags.includes('stun') ? 'stunner' : u.tags.includes('support') ? 'support' : null);
    const list = (xs) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
    for (const entries of groups.values()) {
        const carryNames = [...new Set(entries.flatMap(e => [...e.carries.keys()]))];
        const first = entries[0];
        const [carryName, mateName] = [...first.carries.entries()][0];
        const team = !mateName ? carryName : first.carries.has(mateName) ? `${carryName} + ${mateName}` : `${carryName} and ${mateName}`;
        const names = entries.map(e => e.unit.name);
        const roles = [...new Set(entries.map(e => roleOf(e.unit)))];
        const who = names.length <= 2 ? names.join(' or ')
            : roles.length <= 2 && !roles.includes(null) ? `${/^[aeiou]/.test(roles[0]) ? 'An' : 'A'} ${roles.join(' or ')}` : 'One more pull';
        // "Far below" only for a carry two or more levels short; one level short is "below". [CODEP-07]
        const far = carryNames.filter(n => liftOf.get(n) >= 2);
        const short = far.length > 0 ? far : carryNames;
        const lift = Math.max(...carryNames.map(n => liftOf.get(n)));
        gaps.push({
            id: `team-completion:${carryNames.join('+')}`,
            title: `Completes your ${carryNames.join(' + ')} team`,
            reason: `${who} completes your ${team} team — ${list(short)} ${short.length === 1 ? 'is' : 'are'} ${far.length > 0 ? 'far ' : ''}below full strength until then`,
            score: lift >= 2 ? 90 : 70,
            covers: carryNames,
            units: entries.map(e => e.unit)
        });
    }
}

function detectAnomalyPartnerGap(gaps, ownedUnits, ownedDPS, ownedSubdps, unownedLimitedS, dpsQuality, legality) {
    const primaryAnomalyOwned = ownedDPS.anomaly.filter(legality.isCarry);
    if (primaryAnomalyOwned.length === 0) return;

    // Lumen units have no anomaly gauge — they neither need nor supply reactions. [GAP-02]
    const nonLumenPrimary = primaryAnomalyOwned.filter(u => !isLumenElement(u));

    const ownedPseudoAnomaly = ownedUnits.filter(u => {
        if (!legality.isCarry(u)) return false;
        const pr = u.mechanics?.pseudoRole;
        return Array.isArray(pr) && pr.some(entry => (typeof entry === 'string' ? entry : entry?.role) === 'anomaly');
    });
    // Any anomaly agent of another element is a partner, carries included; wind reacts through
    // vortex. A carry never partners itself — same element. [GAP-02]
    const disorderPartners = [
        ...ownedUnits.filter(u => isReactionPartner(u)),
        ...ownedPseudoAnomaly.filter(u => !isLumenElement(u))
    ].filter(p => nonLumenPrimary.some(dps => dps.id !== p.id));

    const PARTNER_QUALITY_THRESHOLD = 40;

    // Only check disorder coverage for non-lumen primary anomaly DPS
    if (nonLumenPrimary.length > 0) {
        const declared = declaredTeamFilter(nonLumenPrimary);
        const candidates = unownedLimitedS
            .filter(u => {
                if (isLumenElement(u) || !declared(u)) return false;
                const isAnoSubdps = isSubdps(u) && isReactionPartner(u);
                const pr = u.mechanics?.pseudoRole;
                const isPseudoAnomaly = Array.isArray(pr) && pr.some(entry => (typeof entry === 'string' ? entry : entry?.role) === 'anomaly') && !isSubdps(u);
                if (!(isAnoSubdps || isPseudoAnomaly)) return false;
                // A partner of the carry's own element has nothing to react with. [GAP-02]
                return nonLumenPrimary.some(dps => getDisorderElement(dps) !== getDisorderElement(u));
            })
            .sort((a, b) => a.tier - b.tier);

        const covering = disorderPartners.filter(partner =>
            (partner.tier != null ? tierToQuality(partner.tier) : 0) >= PARTNER_QUALITY_THRESHOLD &&
            nonLumenPrimary.some(dps => getDisorderElement(dps) !== getDisorderElement(partner)));
        const hasSufficientCoverage = covering.length > 0;

        const outclassed = hasSufficientCoverage &&
            isOutclassed(getBestTier(covering), getBestTier(candidates));
        if (!hasSufficientCoverage || outclassed) {
            const uncoveredDPS = nonLumenPrimary.filter(dps => {
                const dpsEl = getDisorderElement(dps);
                return !disorderPartners.some(p =>
                    getDisorderElement(p) !== dpsEl &&
                    (p.tier != null ? tierToQuality(p.tier) : 0) >= PARTNER_QUALITY_THRESHOLD
                );
            });

            if (candidates.length > 0) {
                const scoringDPS = uncoveredDPS.length > 0 ? uncoveredDPS : nonLumenPrimary;
                const bestTier = getBestTier(scoringDPS);
                const bestQuality = bestTier != null ? tierToQuality(bestTier) : 0;
                const score = outclassed ? OUTCLASSED_SCORE :
                              bestQuality >= 75 ? 55 :
                              bestQuality >= 55 ? 45 : 35;

                const hasWeakPartner = disorderPartners.length > 0 &&
                    disorderPartners.every(p => (p.tier != null ? tierToQuality(p.tier) : 0) < PARTNER_QUALITY_THRESHOLD);

                const reason = outclassed
                    ? `Your best anomaly partner is far behind what is available — ${candidates[0].name} is a clear step up`
                    : disorderPartners.length === 0
                    ? `Your anomaly DPS have no anomaly partner — a different-element anomaly unit is needed to trigger disorders, or a wind unit to trigger vortexes`
                    : hasWeakPartner
                    ? `Your anomaly partner is too low-tier to reliably trigger reactions — a stronger different-element or wind anomaly partner is recommended`
                    : `Your anomaly partners share an element with your primary DPS — a different-element anomaly partner would unlock disorders, or a wind partner vortexes`;

                gaps.push({
                    id: 'anomaly-partner',
                    title: 'Anomaly Reaction Partner',
                    reason,
                    score,
                    units: candidates
                });
            }
        }
    }

    // Lumen anomaly partner needs (Refringe, conditional buffs) are handled generically:
    // conditional buff activation is checked in checkTeamDependencies Step 1b, and
    // Refringe benefits are emergent from scoring. No lumen-specific gap needed.
}

// T3 and below (the starter A-ranks every player owns) never count as coverage in words. [GAP-10]
const isBeneathMention = (unit) => unit.tier >= 3;

// "Until you acquire Pyrois through the story, you have no …". [GAP-10]
// The plain reason is kept for other cards, where the story unit is beside the point. [GAP-10]
function storyPrefix(storyUnits, reason) {
    if (storyUnits.length === 0 || !/^You have (no|only) /.test(reason)) return reason;
    const names = storyUnits.map(u => u.name).join(' or ');
    const out = new String(`Until you acquire ${names} through the story, y${reason.slice(1)}`);
    out.plain = reason;
    return out;
}

// Truthful about units beneath mention without naming them: "A-rank", "standard S-rank".
function rankWords(units) {
    const kinds = new Set(units.map(u => u.rank === 'A' ? 'A-rank' : u.limited ? 'limited S-rank' : 'standard S-rank'));
    return [...kinds].join(' and ');
}
const bestOf = (units) => [...units].sort((a, b) => a.tier - b.tier)[0];
const describeUnit = (u) => u ? `${u.name} (${u.rank === 'A' ? 'A-rank' : u.limited ? 'limited S-rank' : 'standard S-rank'}, T${u.tier})` : 'weak';

// How weak an owned best carry is, in words that match its tier: "borderline" is T2–T2.5 only;
// below that the unit is named as far below the meta. [GAP-10]
function weakCarryPhrase(carries, label) {
    const best = carries.filter(u => !isBeneathMention(u)).sort((a, b) => a.tier - b.tier)[0];
    if (!best) return null;
    if (best.tier >= 2 && best.tier <= 2.5) return `Your ${label} DPS is borderline (${best.name}, T${best.tier})`;
    if (best.tier > 2.5) return carries.length > 1
        ? `Your ${label} DPS options are all far below the meta (best: ${best.name}, T${best.tier})`
        : `Your only ${label} DPS, ${best.name} (T${best.tier}), is far below the meta`;
    return null;
}

function detectElementGaps(gaps, elementQuality, ownedByElement, unownedLimitedS, sortCandidatesFn, legality, storyUnits = []) {
    for (const el of ELEMENTS) {
        // Lumen agents deal a teammate's element via Attribute Mutation — there is no
        // "lumen elemental damage" and no boss has lumen weakness, so the gap is meaningless.
        if (el === 'lumen') continue;

        const quality = elementQuality[el];
        if (quality >= 55) continue; // Decent or better — not a meaningful gap

        const score = quality === 0 ? 60 : 50;

        // Primary DPS candidates first
        let candidates = sortCandidatesFn(
            unownedLimitedS.filter(u =>
                getUnitElement(u) === el && hasDPSRole(u) && !isSubdps(u)
            )
        );

        // If no primary DPS exist for this element (e.g. wind only has Velina as sub-DPS),
        // fall back to sub-DPS candidates — they still cover the element in content
        if (candidates.length === 0) {
            candidates = sortCandidatesFn(
                unownedLimitedS.filter(u =>
                    getUnitElement(u) === el && hasDPSRole(u)
                )
            );
        }

        // Element quality counts primary carries only, so say which kind of zero this is. [GAP-01]
        const hasSubdpsOnly = quality === 0 && (ownedByElement[el] || []).some(u => !legality.isCarry(u));
        const elCarries = (ownedByElement[el] || []).filter(u => legality.isCarry(u) && hasDPSRole(u));
        const reason = storyPrefix(storyUnits.filter(u => getUnitElement(u) === el), hasSubdpsOnly
            ? `You have ${capitalize(el)} sub-DPS agents but no primary ${capitalize(el)} DPS to lead your teams`
            : quality === 0
            ? `You have no DPS options for ${capitalize(el)} content`
            : elCarries.every(isBeneathMention)
            ? `You have only ${rankWords(elCarries)} ${capitalize(el)} DPS`
            : `${weakCarryPhrase(elCarries, capitalize(el))
                ?? `Your ${capitalize(el)} DPS coverage is thin`} — a premium option would significantly improve coverage`);

        if (candidates.length > 0) {
            gaps.push({
                id: `element-${el}`,
                title: `${capitalize(el)} DPS`,
                reason: String(reason),
                plainReason: reason.plain,
                score,
                units: candidates
            });
        }
    }
}

// No element stunner gap: a stunner is chosen by archetype (Dialyn for attack and rupture,
// Nangong for anomaly), not by element. [PULL-07]

function detectSynergies(gaps, ownedUnits, unownedLimitedS, unitByName, ownedByName, dpsQuality, elementQuality) {
    const rawSynergies = [];

    for (const unit of ownedUnits) {
        if (unit.rank !== 'S' || !isWorthBuildingOn(unit)) continue;
        if (!unit.synergy?.units?.length) continue;
        for (const partnerName of unit.synergy.units) {
            const partner = unitByName[partnerName];
            if (!partner || !partner.limited || partner.rank !== 'S' || !isPullCandidate(partner)) continue;
            if (ownedByName[partner.name]) continue;
            rawSynergies.push({
                recommended: partner,
                ownedPartner: unit,
                type: 'named',
                score: 15
            });
        }
    }

    for (const unit of unownedLimitedS) {
        if (!unit.synergy?.units?.length) continue;
        for (const partnerName of unit.synergy.units) {
            const partner = ownedByName[partnerName];
            if (!partner || partner.rank !== 'S' || !isWorthBuildingOn(partner)) continue;
            rawSynergies.push({
                recommended: unit,
                ownedPartner: partner,
                type: 'named',
                score: 15
            });
        }
    }

    for (const unit of unownedLimitedS) {
        if (!unit.synergy?.tags?.length) continue;
        const matchingTags = unit.synergy.tags.filter(tag => {
            if (DPS_ARCHETYPES.includes(tag)) return dpsQuality[tag] >= 75;
            if (ELEMENTS.includes(tag)) return elementQuality[tag] >= 75;
            return false;
        });
        if (matchingTags.length > 0) {
            rawSynergies.push({
                recommended: unit,
                ownedPartner: null,
                type: 'tag',
                score: 10,
                tags: matchingTags
            });
        }
    }

    const groups = {};
    for (const entry of rawSynergies) {
        const id = entry.recommended.id;
        if (!groups[id]) {
            groups[id] = { recommended: entry.recommended, pairs: new Set(), tagLabels: [], entries: [] };
        }
        const group = groups[id];
        group.entries.push(entry);
        if (entry.type === 'named') {
            const pairKey = [entry.ownedPartner.id, entry.recommended.id].sort().join(':');
            group.pairs.add(pairKey);
        } else if (entry.type === 'tag') {
            group.tagLabels.push(...entry.tags);
        }
    }

    for (const group of Object.values(groups)) {
        const rec = group.recommended;

        const recDPSArch = getPrimaryDPSArchetype(rec);
        if (recDPSArch && !isSubdps(rec)) {
            const recEl = getUnitElement(rec);
            if (dpsQuality[recDPSArch] >= 75 && recEl !== 'unknown' && elementQuality[recEl] >= 55) {
                continue;
            }
        }

        const pairCount = group.pairs.size;
        let score, reason;

        if (pairCount === 0) {
            score = 10;
            const tagStr = [...new Set(group.tagLabels)].map(capitalize).join('/');
            reason = `${group.recommended.name} has affinity with your strong ${tagStr} roster`;
        } else {
            const ownedNames = [...new Set(
                group.entries.filter(e => e.ownedPartner).map(e => e.ownedPartner.name)
            )];
            score = 15 + Math.max(0, pairCount - 1) * 5;
            reason = `${group.recommended.name} synergizes with your ${ownedNames.join(' and ')}`;
        }

        gaps.push({
            id: `synergy-${group.recommended.id}`,
            title: `Synergy: ${group.recommended.name}`,
            reason,
            score,
            units: [group.recommended]
        });
    }
}

function buildMechSynergyReason(units, pairName) {
    if (units.length === 1) {
        return `${units[0].name} has strong mechanical synergy with your ${pairName} and fits your roster well`;
    }
    const names = units.map(u => u.name);
    const last = names.pop();
    const qualifier = units.length === 2 ? 'both' : 'all';
    return `${names.join(', ')} and ${last} ${qualifier} have strong mechanical synergy with your ${pairName}`;
}

function detectMechanicalSynergies(gaps, ownedUnits, unownedLimitedS, dpsQuality, elementQuality, scoreOverrides, legality) {
    // Only pair against S-rank units with meaningful quality — A-ranks and garbage tiers
    // produce misleading recommendations ("synergizes with Anton" / "pairs with Harumasa").
    const MIN_PAIR_QUALITY = 40; // tier ≤ 1.5; excludes T2+ S-ranks like Harumasa
    const ownedSRankDPS = ownedUnits.filter(u =>
        u.rank === 'S' &&
        hasDPSRole(u) &&
        tierToQuality(u.tier ?? 4) >= MIN_PAIR_QUALITY
    );
    const ownedSRankNonDPS = ownedUnits.filter(u =>
        u.rank === 'S' && !hasDPSRole(u) && isWorthBuildingOn(u) &&
        (u.tags.includes('support') || u.tags.includes('defense') || u.tags.includes('stun'))
    );

    // Best coverage an owned non-DPS gives each (DPS id, slot). Stunners weigh fit by tier, so a
    // T1.5 never covers a T0 on fit alone; supports compare fit only. [PULL-07]
    const coverWeight = (u, slot) => (slot === 'stun' ? tierToQuality(u.tier ?? 4) : 1);
    // A candidate stunner must be a clear upgrade: Ju Fufu's 4% edge over Trigger for SAnby is not.
    const STUN_UPGRADE_MARGIN = 1.1;
    const coverValue = (u, dps, slot) => mechanicsFitScore(u, dps) * coverWeight(u, slot);
    const ownedStunUnits = ownedUnits.filter(u => u.tags.includes('stun'));
    // An A-rank support is a stopgap: it never makes an S-rank's synergy redundant. [PULL-14]
    const ownedSupportDefUnits = ownedUnits.filter(u =>
        !hasDPSRole(u) && (u.tags.includes('support') || u.tags.includes('defense')) && u.rank === 'S'
    );
    const bestCover = (units, dps, slot) => Math.max(0, ...units
        .filter(u => u.id !== dps.id && legality.joinsToward(u, dps))
        .map(u => coverValue(u, dps, slot)));
    const bestOwnedCoverForDPS = new Map();
    for (const dps of ownedSRankDPS) {
        bestOwnedCoverForDPS.set(dps.id, {
            stun: bestCover(ownedStunUnits, dps, 'stun'),
            support: bestCover(ownedSupportDefUnits, dps, 'support')
        });
    }

    // Score every candidate against ALL owned pairings, not just the best — a stunner like
    // Dialyn can register synergy with both YSG and Yixuan independently.
    const scoredCandidates = [];
    for (const candidate of unownedLimitedS) {
        const isDPSCandidate = hasDPSRole(candidate) && !isSubdps(candidate);
        const el = getUnitElement(candidate);

        // Hybrid units like Remielle both consume owned non-DPS support AND supply buffs
        // to owned DPS, so they're evaluated as both consumer and supplier.
        const isHybridSupplier = isDPSCandidate && (
            Object.values(getTeammateBuffs(candidate)).some(isConditionalSpec) ||
            (Array.isArray(candidate.mechanics?.pseudoRole) &&
             candidate.mechanics.pseudoRole.some(e => (typeof e === 'string' ? e : e?.role) === 'support'))
        );
        // A supplier is pitched to the roster's carries, not to a DPS playing sub-DPS. [GAP-05]
        const targets = isDPSCandidate ? ownedSRankNonDPS : ownedSRankDPS.filter(u => legality.isCarry(u) && !fillsOwnTeam(u)); // [CODEP-06]

        // Quality gate: skip DPS candidates whose archetype+element are already well-covered
        // Lumen DPS skip the element quality check — they don't deal lumen damage
        if (isDPSCandidate) {
            const arch = getPrimaryDPSArchetype(candidate);
            const skipElementCheck = el === 'lumen';
            if (arch && dpsQuality[arch] >= 75 && !skipElementCheck && el !== 'unknown' && elementQuality[el] >= 55) {
                continue;
            }
        }

        // Collect all pairs above the meaningful-synergy threshold
        const qualifyingPairs = [];
        for (const owned of targets) {
            // Join-compatibility gate: skip pairs where the two units can't coexist on a team
            // The recommended unit must join its partner, directly or through a third. [PULL-07]
            if (!legality.joinsToward(candidate, owned)) continue;
            // A sub-DPS pairs only with carries of an archetype it backs: Velina is no
            // partner for Severian. [GAP-05]
            if (!isDPSCandidate && hasDPSRole(candidate)) {
                // A conditional sub-DPS role must switch on in this roster: Cissia needs a
                // second electric attacker. [GAP-05]
                if (!isSubdps(candidate, [owned])) continue;
                const arch = legality.isCarry(owned) ? getPrimaryDPSArchetype(owned) : null;
                if (arch && !subdpsArchetypes(candidate).includes(arch)) continue;
            }

            const fit = isDPSCandidate
                ? mechanicsFitScore(owned, candidate)
                : mechanicsFitScore(candidate, owned);
            if (fit < 15) continue; // generic ATK+CD alone scores ~14; real mechanics (stun+defense, aftershock, ultimates) score 15+
            const pairScore = Math.min(45, Math.round(fit * 2.5));
            if (pairScore < 15) continue;

            // Covered: an owned unit in the same slot is at least as good for this DPS.
            if (!isDPSCandidate) {
                const slot = candidate.tags.includes('stun') ? 'stun' : 'support';
                const bestExisting = bestOwnedCoverForDPS.get(owned.id)?.[slot] ?? 0;
                const margin = slot === 'stun' ? STUN_UPGRADE_MARGIN : 1;
                if (bestExisting * margin >= fit * coverWeight(candidate, slot)) continue;
            }

            qualifyingPairs.push({ name: owned.name, id: owned.id, fit, score: pairScore });
        }

        // Also check this candidate as a supplier to owned DPS, over a broader pool (no
        // MIN_PAIR_QUALITY gate) — a hybrid supplier like Remielle benefits every anomaly
        // teammate equally, down to T1.5. [PULL-09]
        if (isHybridSupplier) {
            const hybridTargets = ownedUnits.filter(u =>
                u.rank === 'S' && hasDPSRole(u) && isWorthBuildingOn(u)
            );
            const pr = candidate.mechanics?.pseudoRole;
            const roleOn = owned => !Array.isArray(pr) || pr.every(e => typeof e === 'string' || !e?.when)
                || pr.some(e => typeof e !== 'string'
                    && evaluatePredicate(e.when, { team: [candidate, owned], self: candidate, consumer: null }));
            for (const owned of hybridTargets) {
                if (!legality.joinsToward(candidate, owned)) continue; // [PULL-07]
                // Same rule as a sub-DPS: its role must switch on beside this carry, and only for
                // carries of an archetype it backs (Cissia is no partner for Claret). [GAP-05]
                if (!roleOn(owned)) continue;
                const ownedArch = legality.isCarry(owned) ? getPrimaryDPSArchetype(owned) : null;
                if (ownedArch && !subdpsArchetypes(candidate).includes(ownedArch)) continue;
                const fit = mechanicsFitScore(candidate, owned);
                if (fit < 15) continue;
                const pairScore = Math.min(45, Math.round(fit * 2.5));
                if (pairScore < 15) continue;
                if (qualifyingPairs.some(p => p.id === owned.id)) continue;
                qualifyingPairs.push({ name: owned.name, id: owned.id, fit, score: pairScore });
            }
        }

        if (qualifyingPairs.length === 0) continue;

        // Sort pairs by descending fit so [0] is the best
        qualifyingPairs.sort((a, b) => b.fit - a.fit);
        const bestFit = qualifyingPairs[0].fit;

        // Keep pairs within 75% of the best — drops generic pairings (ATK+CD alone scores
        // ~14) while keeping close runners-up like Dialyn→Yixuan beside Dialyn→YSG.
        const PAIR_PROXIMITY = 0.75;
        for (const pair of qualifyingPairs) {
            if (pair.fit < bestFit * PAIR_PROXIMITY) break; // sorted, so we can break early
            scoredCandidates.push({
                candidate,
                score: pair.score,
                bestPairName: pair.name,
                bestPairId: pair.id
            });
        }
    }

    // Group candidates by their best mechanical pair so related units appear in one card
    // (e.g. Lighter and Norma both synergize with Evelyn → one "Synergy with Evelyn" card)
    const groups = new Map();
    for (const entry of scoredCandidates) {
        const key = entry.bestPairId;
        if (!groups.has(key)) {
            groups.set(key, { bestPairName: entry.bestPairName, entries: [], maxScore: 0 });
        }
        const g = groups.get(key);
        g.entries.push(entry);
        g.maxScore = Math.max(g.maxScore, entry.score);
    }

    for (const [key, group] of groups.entries()) {
        // Sort units within group by tier, then alphabetically for stability
        group.entries.sort((a, b) => {
            if (a.candidate.tier !== b.candidate.tier) return a.candidate.tier - b.candidate.tier;
            return a.candidate.id.localeCompare(b.candidate.id);
        });

        const units = group.entries.map(e => e.candidate);
        // Key on the OWNED pair, not the first candidate — prevents ID collision when the
        // same candidate (e.g. Dialyn) is the best-tiered unit in multiple pair groups.
        const groupId = `mech-synergy-${key}`;

        // Store individual contribution scores so the unit-centric phase can assign each
        // unit to whichever gap it fits best — not just the group max.
        if (scoreOverrides) {
            for (const entry of group.entries) {
                scoreOverrides.set(`${entry.candidate.id}:${groupId}`, entry.score);
            }
        }

        const title = units.length === 1
            ? `Synergy: ${units[0].name}`
            : `Synergy with ${group.bestPairName}`;
        const reason = buildMechSynergyReason(units, group.bestPairName);

        gaps.push({
            id: groupId,
            title,
            reason,
            score: group.maxScore,
            units,
            bestPairName: group.bestPairName
        });
    }
}

// At most this many entries keep each priority once every entry is ranked. [PULL-08]
const PRIORITY_BUDGET = { High: 2, Medium: 4 };

// The team a codependent's `countTag` spec describes, so the unit has a card whether or not it is
// on a banner. Its ceiling sets the priority. [PULL-01]
const LADDER_GAP_SCORE = [0, 30, 50, 70];

function detectLadderTeam(gaps, candidate, ceiling) {
    const { tag, minCount } = ceiling;
    const size = { 2: 'double', 3: 'triple' }[minCount] ?? `${minCount}-unit`;
    gaps.push({
        id: `ladder-${candidate.id}`,
        title: `${candidate.name}: ${capitalize(size)}-${capitalize(tag)} Team`,
        reason: `${candidate.name} completes a ${size}-${tag} team with your ${ceiling.partner.name} and ${ceiling.second.name}`,
        covers: [ceiling.partner.name, ceiling.second.name],
        score: LADDER_GAP_SCORE[ceiling.level],
        units: [candidate]
    });
}

// Unowned limited T0s on the current or upcoming banners. Their High floor is applied per unit
// at card time, before codependency penalties. [PULL-06]
const BANNER_T0_GAP_ID = 'banner-t0';

function isBannerT0(unit, opportunitySet) {
    return unit.tier === 0 && opportunitySet.has(unit.id);
}

// One card lists every banner T0, in banner order; it never folds into a coverage card. [PULL-06]
function detectBannerT0s(gaps, unownedLimitedS, opportunityIds) {
    const opportunitySet = new Set(opportunityIds);
    const units = unownedLimitedS.filter(u => isBannerT0(u, opportunitySet))
        .sort((a, b) => opportunityIds.indexOf(a.id) - opportunityIds.indexOf(b.id));
    if (units.length === 0) return;
    gaps.push({
        id: BANNER_T0_GAP_ID,
        title: 'Top-Tier Banner Agent',
        reason: 'A T0 agent on a current or upcoming banner — a strong pull for almost any roster that can field them',
        score: 70,
        units
    });
}

const TITLED_PITCH = 'Void hunters and grandmasters tend to have significant power and longevity relative to other units, and are worth picking up when you have the opportunity';

function detectDepthGap(gaps, ownedDPS, dpsQuality, unownedLimitedS, sortCandidatesFn, legality, scoreOverrides, opportunitySet = new Set()) {
    for (const arch of DPS_ARCHETYPES) {
        const primaryOwned = ownedDPS[arch].filter(u => u.rank === 'S' && u.limited && legality.isCarry(u));

        // Carries only — a titled sub-DPS (Remielle) does not add carry depth. [GAP-03]
        const candidates = sortCandidatesFn(
            unownedLimitedS.filter(u => getPrimaryDPSArchetype(u) === arch && !isSubdps(u))
        );
        if (candidates.length === 0) continue;

        // Titled T0s bypass the quality/count gates — see coverage-and-gaps.md#gap-detectors. The
        // bypass is theirs alone; everyone else must pass the gates. [GAP-08]
        // Only one you can pull now: off-banner, a title is just tier and coverage. [GAP-08]
        const titled = candidates.filter(u => isTitled(u) && u.tier === 0 && opportunitySet.has(u.id));
        const gated = dpsQuality[arch] >= 75 && primaryOwned.length === 1;
        if (titled.length === 0 && !gated) continue;

        const id = `depth-${arch}`;
        const hasTitledT0 = titled.length > 0;
        if (hasTitledT0) {
            for (const u of candidates) if (!titled.includes(u)) scoreOverrides.set(`${u.id}:${id}`, 30);
        }
        const reason = hasTitledT0
            ? TITLED_PITCH // fires only for a titled T0 on a banner [GAP-08]
            : `You only have one premium ${arch} DPS — a second option would give flexibility across different team compositions`;

        gaps.push({
            id,
            title: `${capitalize(arch)} Depth`,
            reason,
            score: hasTitledT0 ? 70 : 30,
            units: gated ? candidates : titled
        });
    }
}

// The one team type you play with premium stun and support, or null when there are none or
// several. [GAP-04]
function findNarrowArchetype(dpsQuality, teamCoverage) {
    const PLAYED_QUALITY = 40;
    const PREMIUM_QUALITY = 75;
    const premiumTeams = DPS_ARCHETYPES.filter(a => dpsQuality[a] >= PLAYED_QUALITY &&
        teamCoverage[a].stunnerQuality >= PREMIUM_QUALITY && teamCoverage[a].supportQuality >= PREMIUM_QUALITY);
    return premiumTeams.length === 1 ? premiumTeams[0] : null;
}

// Per team type: the carry, plus the best stunner and support that can legally join it. Tier
// lookups only — never a scored team. [GAP-04]
function buildTeamCoverage(dpsQuality, ownedStunners, ownedSupports, legality) {
    const bestOf = (units) => units.reduce((best, u) => (!best || u.tier < best.tier ? u : best), null);
    const quality = (u) => (u ? tierToQuality(u.tier) : 0);
    const teamCoverage = {};
    for (const arch of DPS_ARCHETYPES) {
        const carryQuality = dpsQuality[arch];
        const stunner = bestOf(ownedStunners.filter(s => legality.canFieldWith(s, arch)));
        const support = bestOf(ownedSupports.filter(s => legality.canFieldWith(s, arch)));
        teamCoverage[arch] = { carryQuality, stunner, stunnerQuality: quality(stunner), support, supportQuality: quality(support) };
    }
    return teamCoverage;
}

function buildAssessment(dpsQuality, supportQuality, stunnerQuality, elementQuality, compositeScore, limitedSCount, coverage, highPriorityGapCount = 0, gaps = [], teamCoverage = null) {
    const totalSCount = coverage.ownedDPS.attack.concat(
        coverage.ownedDPS.anomaly, coverage.ownedDPS.rupture, coverage.ownedDPS.armorer,
        coverage.ownedSupports, coverage.ownedStunners
    ).filter(u => u.rank === 'S').length;
    const investmentFactor = totalSCount === 0 ? 0.3
        : Math.min(1.0, 0.5 + limitedSCount * 0.05);
    // Support and stunner are averaged over the team types you have a carry for, counting only units that
    // can join each — an anomaly-only support doesn't staff an armorer team. [GAP-04]
    const PLAYED_QUALITY = 40;
    const PREMIUM_QUALITY = 75;
    const played = DPS_ARCHETYPES.filter(a => dpsQuality[a] >= PLAYED_QUALITY);
    const fielded = DPS_ARCHETYPES.filter(a => dpsQuality[a] > 0);
    const perTeam = (key, fallback) => teamCoverage && fielded.length > 0
        ? fielded.reduce((sum, a) => sum + teamCoverage[a][key], 0) / fielded.length
        : fallback;
    const ratingTerms = [
        ...DPS_ARCHETYPES.map(a => dpsQuality[a]),
        perTeam('supportQuality', supportQuality),
        perTeam('stunnerQuality', stunnerQuality)
    ];
    const ratingBase = ratingTerms.reduce((sum, q) => sum + q, 0) / ratingTerms.length;
    const ratingScore = ratingBase * investmentFactor;
    const narrowArch = teamCoverage ? findNarrowArchetype(dpsQuality, teamCoverage) : null;

    let ratingTier, ratingColor;
    if (ratingScore <= 20) {
        ratingTier = 'Significant Gaps';
        ratingColor = '#e74c3c';
    } else if (ratingScore <= 40) {
        ratingTier = 'Partial Coverage';
        ratingColor = '#e67e22';
    } else if (ratingScore <= 55) {
        ratingTier = 'Solid Foundation';
        ratingColor = '#f1c40f';
    } else if (ratingScore <= 68) {
        ratingTier = 'Well-Rounded';
        ratingColor = '#2ecc71';
    } else if (ratingScore <= 82) {
        ratingTier = 'Strong Coverage';
        ratingColor = '#27ae60';
    } else {
        ratingTier = 'Fully Loaded';
        ratingColor = '#3498db';
    }

    // Cap the tier downward when high-priority gaps exist — a roster with notable
    // remaining gaps cannot be "Fully Loaded" or even "Strong Coverage".
    if (highPriorityGapCount >= 2) {
        // 2+ High gaps → at most Well-Rounded
        if (ratingTier === 'Fully Loaded' || ratingTier === 'Strong Coverage') {
            ratingTier = 'Well-Rounded';
            ratingColor = '#2ecc71';
        }
    } else if (highPriorityGapCount === 1) {
        // 1 High gap → at most Strong Coverage
        if (ratingTier === 'Fully Loaded') {
            ratingTier = 'Strong Coverage';
            ratingColor = '#27ae60';
        }
    }

    // Only one team type with premium stun and support is a narrow roster, whatever its average. [GAP-04]
    const RATING_ORDER = ['Significant Gaps', 'Partial Coverage', 'Solid Foundation', 'Well-Rounded', 'Strong Coverage', 'Fully Loaded'];
    const RATING_COLORS = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#27ae60', '#3498db'];
    const capRating = (ceiling) => {
        const idx = Math.min(RATING_ORDER.indexOf(ratingTier), RATING_ORDER.indexOf(ceiling));
        ratingTier = RATING_ORDER[idx];
        ratingColor = RATING_COLORS[idx];
    };
    if (highPriorityGapCount >= 3) capRating('Solid Foundation');
    if (narrowArch) capRating('Partial Coverage');

    const strengths = [];
    const weaknesses = [];

    for (const arch of DPS_ARCHETYPES) {
        const hasSRank = coverage.ownedDPS[arch].some(u => u.rank === 'S');
        if (dpsQuality[arch] >= 75 && hasSRank) strengths.push(`strong ${arch} DPS`);
        else if (dpsQuality[arch] <= 25) weaknesses.push(`${arch} DPS`);
    }
    const hasSRankSupport = coverage.ownedSupports.some(u => u.rank === 'S');
    const hasArchetypeSupportGap = gaps.some(g => g.id.startsWith('support-'));
    const staffed = (key) => teamCoverage && played.length > 0
        ? played.filter(a => teamCoverage[a][key] >= PREMIUM_QUALITY).length
        : null;
    const supportStaffed = staffed('supportQuality');
    const supportEverywhere = supportStaffed === null ? true : supportStaffed === played.length;
    if (supportQuality >= 75 && hasSRankSupport && !hasArchetypeSupportGap && supportEverywhere) {
        strengths.push('premium supports');
    } else if (supportQuality >= 75 && hasSRankSupport) {
        // A narrow roster says this once, in its own sentence below.
        if (!narrowArch) strengths.push('a premium support, though coverage is narrow');
    } else if (supportQuality <= 25) {
        weaknesses.push('support options');
    }
    const hasSRankStunner = coverage.ownedStunners.some(u => u.rank === 'S');
    const stunnerStaffed = staffed('stunnerQuality');
    const stunnerEverywhere = stunnerStaffed === null ? true : stunnerStaffed === played.length;
    if (stunnerQuality >= 75 && hasSRankStunner && stunnerEverywhere) strengths.push('solid stunners');
    else if (stunnerQuality >= 75 && hasSRankStunner) {
        if (!narrowArch) strengths.push('a premium stunner, though coverage is narrow');
    }
    else if (stunnerQuality <= 10) weaknesses.push('stunner coverage');

    const weakElements = ELEMENTS.filter(el => el !== 'lumen' && elementQuality[el] < 55);
    if (weakElements.length === 0) strengths.push('full element coverage');
    else if (weakElements.length >= 2) weaknesses.push(`${weakElements.map(capitalize).join('/')} element coverage`);

    let summary;
    const joinList = arr =>
        arr.length <= 1 ? arr[0] ?? '' :
        arr.slice(0, -1).join(', ') + ', and ' + arr[arr.length - 1];

    if (strengths.length > 0 && weaknesses.length > 0) {
        summary = `Your roster has ${joinList(strengths)}, but lacks ${joinList(weaknesses)}.`;
    } else if (strengths.length > 0) {
        summary = `Your roster has ${joinList(strengths)}, with well-rounded coverage across the board.`;
    } else if (weaknesses.length > 0) {
        summary = `Your roster needs investment in ${joinList(weaknesses)}.`;
    } else {
        summary = 'Your roster has moderate coverage across most roles.';
    }

    let shapeLabel = null;
    if (narrowArch) {
        shapeLabel = `Narrow: ${capitalize(narrowArch)}`;
        const others = DPS_ARCHETYPES.filter(a => a !== narrowArch && teamCoverage[a].carryQuality > 0);
        const bestAcross = (key) => others.map(a => teamCoverage[a][key]).filter(Boolean)
            .reduce((best, u) => (!best || u.tier < best.tier ? u : best), null);
        const stun = bestAcross('stunner');
        const sup = bestAcross('support');
        const parts = [stun && `stunner is ${stun.name}`, sup && `support is ${sup.name}`].filter(Boolean);
        summary += ` Only your ${narrowArch} teams have premium stun and support` +
            (parts.length ? ` — elsewhere your best ${parts.join(' and best ')}.` : '.');
    }

    return { ratingTier, ratingColor, compositeScore, ratingScore, shapeLabel, summary };
}
