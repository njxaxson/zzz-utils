/**
 * Shared team scoring logic for Zenless Zone Zero: mechanics-driven 5-layer scoring engine,
 * used by both matchups.js and deadly-assault.js (browser-compatible ES module).
 */

import { ELEMENTS, DPS_ROLES, STAT_KEYS, CLASSES } from './constants.js';
import { isValidTeam } from './team-builder.js';

// CONSTANTS

export { ELEMENTS, DPS_ROLES };
export const SUPPORT_ROLE = "support";
export const NON_DPS_ROLES = ["defense", "stun", "support"];

// THE UNIT CONTEXT

/**
 * A unit plus the values one scoring pass resolves against its team. `units.json` data is
 * read-only: every `_`-prefixed field the engine resolves is written here, never onto the unit.
 *
 * The source fields are COPIED, so a context is interface-identical to a unit — which is what
 * lets every helper duck-type and go on serving raw units off a scored team. [CTX-01]
 */
export class UnitContext {
    constructor(unit) {
        // Re-wrapping takes the underlying unit, not another pass's working.
        const source = unit instanceof UnitContext ? unit.unit : unit;
        Object.assign(this, source);
        this.unit = source;
        // Self-targeted buffs leave the teammate view here, so no buff reader can route them. [BUFF-09]
        const { teammate, self } = splitBuffs(source.mechanics?.buffs);
        if (self) {
            this.mechanics = { ...source.mechanics, buffs: teammate };
            if (!teammate) delete this.mechanics.buffs;
            this._selfBuffSpecs = self;
        }
    }
}

// Split a buffs map by `target`: absent = teammates, "self" = the declaring unit only. [BUFF-09]
// Either half is null when empty. Throws on a spec the engine would otherwise silently score as 0.
function splitBuffs(buffs) {
    let teammate = null, self = null;
    for (const [key, spec] of Object.entries(buffs || {})) {
        const target = spec !== null && typeof spec === 'object' ? spec.target : undefined;
        if (target === undefined) {
            (teammate ??= {})[key] = spec;
            continue;
        }
        if (target !== 'self') throw new Error(`buffs.${key}: unknown target "${target}"`);
        if (!SELF_BUFF_KEYS.has(key)) throw new Error(`buffs.${key}: target "self" is not priced for this key`);
        if (spec.optional !== undefined) throw new Error(`buffs.${key}: "optional" is meaningless on a self-targeted buff`);
        (self ??= {})[key] = Array.isArray(spec.cases) ? { cases: spec.cases } : spec.value;
    }
    return { teammate, self };
}

// The buffs a unit hands its teammates — self-targeted specs excluded. Raw unit or context.
export function getTeammateBuffs(unit) {
    if (unit instanceof UnitContext) return unit.mechanics?.buffs || {};
    return splitBuffs(unit.mechanics?.buffs).teammate || {};
}

// The buff specs a unit aims at itself, with the `target` wrapper removed. Raw unit or context.
export function getSelfBuffSpecs(unit) {
    if (unit instanceof UnitContext) return unit._selfBuffSpecs || {};
    return splitBuffs(unit.mechanics?.buffs).self || {};
}

const MULT = {
    NEED_FULFILLMENT: 7,
    // Per greed unit squeezed out of the stun window; see getBurstContention.
    GREED_CONTENTION: -3,
    // Per point by which a unit's `damage.basic` exceeds what its role already implies.
    // Only the excess is paid; see the L2 block that reads it.
    BASIC_DAMAGE_CREDIT: 5,
    // Supplier buffs a damage type the consumer deals (e.g. Orphie's aftershock buff onto
    // Trigger's damage.aftershock) — not a need/provision channel. Do not rename to
    // DAMAGE_NEED. [BUFF-01]
    DAMAGE_TYPE_BUFF: 3,
    // Per stunner, per point of totalize and of the stunner's daze. [COMP-02]
    TOTALIZE_QTY: 4.2,
    STUN_EMERGENCE: 1.0,
    // A plain attacker doing the conventional job, per point of fitTierCredit. [COMP-01]
    CONVENTIONAL_FIT: 1.0,
    // A stunner sub-DPS's own damage, per point of her burst weight. [COMP-04]
    STUNNER_SUBDPS_OUTPUT: 16,
    ELEMENT_BUFF: 2,
    ELEMENT_DEBUFF: 2,
    // `buffs.buildup` — anomaly buildup RATE. `buffs.disorders` is deliberately priced at the
    // same rate; they are different mechanics that happen to be worth the same per point.
    BUILDUP_BUFF: 1.6,
    // `buffs["anomaly:<element>"]` — extra damage against enemies carrying that element's
    // anomaly, and on the procs themselves. Narrower than a plain element buff (the team has to
    // actually land that element) and correspondingly worth more when it does.
    ANOMALY_ELEMENT_BUFF: 2.5,
    // `buffs["anomaly-crit…"]` landing on a lumen unit's luminize, per point of `damage.luminize`/3. [BUFF-10]
    ANOMALY_CRIT_LUMINIZE: 1.0,
    // How much a proc-damage buff amplifies a VORTEX built on that proc. A vortex's damage IS
    // proc damage, so this is the same buff arriving through a second door, not a new one.
    PROC_BUFF_VORTEX_SCALE: 0.15,    // How much of a proc-damage buff counts when it lands on its own owner. [BUFF-08]
    SHEER_BUFF: 9,
    // Laceration buff -> armorers. The armorer analogue of SHEER_BUFF: a direct
    // amplifier on the class's own damage type. Priced above DEF_BUFF because the
    // buff is rare (only Claret/Koleda/Roxy supply it) and armorers have few other
    // levers, but below SHEER_BUFF because an armorer still has CR, PEN and shred.
    // Primary calibration dial for the armorer rework.
    LACERATION_BUFF: 6,
    PEN_BUFF: 2,
    // Flat ATK is its own multiplier: +1000–1200 is roughly +35% damage on a typical carry. [BUFF-16]
    ATK_BUFF: 1.4,
    CR_BUFF: 0.7,
    CD_BUFF: 0.7,
    DEFENSE_DEBUFF: 1.5,
    RECOVERY_DEBUFF: 2,
    STUN_INFRA: 1,
    // Ultimate provision, multiplied by the consumer's ULTIMATE_MAGNITUDE (0 - 2.0). Was 1.5
    // against getMaxBurstWeight, which saturated at 3 for every carry and so paid a flat rate;
    // the magnitude table is a smaller number, hence the larger multiplier here.
    ULTIMATES_PROVISION: 7.8,
    // Chain provision, multiplied by the consumer's CHAIN_MAGNITUDE (0 - 1.45): ULTIMATES_PROVISION
    // scaled by the chain:ultimate multiplier ratio (~1340% / ~3500% ≈ 0.38). [SCORE-156]
    CHAINS_PROVISION: 3.0,
    // Rate for a chain-damage BUFF (`buffs.chains`), per CHAIN_BUFF_WORTH. Its own dial, not DAMAGE_TYPE_BUFF. [BUFF-03]
    CHAINS_BUFF: 10,
    // Rate for an ultimate-damage BUFF (`buffs.ultimates`, Ju Fufu's Tiger's Roar). [BUFF-13]
    ULTIMATES_BUFF: 1,
    STUN_MULT_BUFF: 2,
    TOTALIZE_PENALTY: 38,
    DISORDER_BONUS: 6,
    // How much a disorder-damage buff amplifies the implicit disorder bonus; mirrors PROC_BUFF_VORTEX_SCALE. [ANOM-02]
    DISORDER_BUFF_SCALE: 0.15,
    // `damage.abloom` — bonus damage dealt when this agent hits an enemy already carrying a
    // proc. Not burst: it needs no stun window, so it is priced here beside the disorder
    // bonus rather than in the burst model. Per point of declared abloom. [ANOM-01]
    ABLOOM_BONUS: 4,
    DIAMETRIC: 3,
    VORTEX_BUFF: 4,
    REPLACEMENT_COST: 0.5,
    // DEF buff → DEF-scaling consumers (armorer's primary stat). Higher than ATK_BUFF because
    // DEF is the defining stat for these units, analogous to SHEER_BUFF for rupture.
    DEF_BUFF: 2.5,
    // Generic damage buff/debuff (`dmg`): universal multiplier on ALL damage, applied last —
    // never misses. A debuff is worth less than a buff (single-enemy vs team-wide). Calibration dial.
    DMG_BUFF: 1.5,
    DMG_DEBUFF: 1.2,
};

const RUPTURE_ATK_EFFICIENCY = 0.33;
// Armorers do NOT scale off ATK at all (0%) — ATK buffs are worthless to them. Their only
// stat levers are crit rate and defense.
const ARMORER_ATK_EFFICIENCY = 0;
// Crit damage on an anomaly agent is mostly wasted (anomaly damage doesn't crit) but not
// entirely — 0 to 1.0. Used by both resolveBaselineWeight and getBuffRelevance so they cannot
// drift; a declared `scaling.cd` overrides it (Miyabi). [BUFF-02]
const ANOMALY_CRIT_DMG_EFFICIENCY = 0.3;

// Maim: only armorers detonate the shared Gash pool, a burst they fire when they choose. [ARM-07]
const MAIM_BASE = 24;
const MAIM_ENABLER_BONUS = 6;
// One shared pool: the secondary armorer's detonation adds no Maim of its own. [ARM-05]
const MAIM_DETONATOR_FALLOFF = [1, 0];
// `scaling.maim`: bonus per teammate armorer (the only Maim triggerers), per point of need. [SCAL-05]
const MAIM_FED_MULT = 4;
// Element-scoped anomaly scaling (e.g. Roxy/Pyrois `scaling["anomaly:wind"]`): bonus per
// same-element anomaly source on the team. Linear — oversupply always helps. A wind
// pseudo-anomaly (Roxy) counts herself; a non-anomaly consumer (Pyrois) needs teammates.
const ANOMALY_ELEMENT_MULT = 4;
// DELIBERATE UNIT-SPECIFIC FIT — ACCEPTED BY THE OWNER AS A RELEASE-DEADLINE MEASURE (2026-11-19).
// A kit switch: an element-scoped anomaly need on a NON-anomaly DPS is paid this flat amount per
// point of need whenever ANY source of that element is present, not per unit of supply. Exactly one
// unit qualifies today: Sigrid, whose `anomaly:wind: 1` Roxy switches on (players: Roxy is her best
// stunner, just ahead of Norma). 40 is fitted, not derived: Roxy ≳ Norma beside Sigrid, with
// Sigrid within two bands of Severian on Thrall (rankings RC06, RP40).
// If a second unit ever uses this mechanic, REFIT this number against both units — do not reuse it.
// When the conventional-fit credit [COMP-01] is next reviewed, that may be its right home. [SCAL-08]
const ANOMALY_KIT_SWITCH = 40;
// Extra anomaly procs declared as `utility["anomaly:<element>"]`: additional procs of that
// element beyond the unit's own rotation (Alice's physical polarity assaults). Element-scoped
// so it composes with the head-count it augments — a generic `scaling.anomaly` consumer absorbs
// procs of any element, an element-scoped one only matching ones. Weighted below 1: a proc is a
// surplus on a body, not a second body.
const SELF_PROC_BUFF_SHARE = 0.15;
const ANOMALY_PROC_SUPPLY = 0.5;

// Disorder supply from ONE distinct cycling element, in the same units as a `utility.disorders`
// annotation, so cycling and polarity provision are directly additive (see getDisorderSupply).
const DISORDER_CYCLE_SUPPLY = 2;
// An off-field anomaly agent fills its gauge WHILE the carry is on field, so procs land in
// parallel and disorders arrive roughly twice as fast. Applied per cycling element whenever the
// consumer and the contributor are not both competing for field time — see
// `hasParallelGaugeSource`. This is what makes Vivian a complete disorder engine for Miyabi
// despite generating no polarity disorders at all.
const DISORDER_PARALLEL_MULT = 2;

// Per-damage-type override on MULT.DAMAGE_TYPE_BUFF; everything unlisted takes the flat rate. [BUFF-06]
const DAMAGE_TYPE_BUFF_RATE = { abloom: 1.5, aftershock: 2 };

const BOSS_WEAK = {
    DISORDER_PER_UNIT: 4,
    VEIL_PER_UNIT: 8,
    ABLOOM_PER_UNIT: 5,
    // Lumenize weakness (Stagnant Aberrant). Priced above the others because it is far narrower:
    // lumen is one element, Remielle is its only agent, and a boss declaring this is stating a
    // unique vulnerability rather than a broad preference.
    LUMINIZE_PER_UNIT: 12,
    FREEZE_BONUS: 15,
    CD_DEBUFF_PER_UNIT: 16,
    DAZE_DEBUFF_PER_UNIT: 10,
    // Crit-damage weakness, per unit of crit exposure on each damage dealer. [WEAK-02]
    CD_WEAK_PER_UNIT: 30,
    // Buildup debuff, per point of unmitigated debuff on each proccing anomaly DPS. [WEAK-03]
    BUILDUP_DEBUFF_PER_UNIT: 16,
    // Counter Assist quicktime bonus, per control skill the boss uses. A Counter Assist
    // intercepts a control skill and reduces it to a simple quicktime event. Bonus only — a team
    // with no counter-assister is never penalized for it. Sits deliberately just above the rest
    // of this family (STUN/FREEZE 15, CD_DEBUFF 16). [CTR-01]
    CONTROL_QUICKTIME: 17,
};

// Crit exposure for the crit-damage weakness. [WEAK-02]
const STUN_CRIT_EXPOSURE = 0.5;       // a stunner's crit rate is lower
const SELF_CD_EXPOSURE = 0.25;        // per point of active self-targeted crit damage
const CD_WEAK_SUBDPS_SHARE = 0.6;     // same ratio as the L3 on-element sub-DPS bonus (17/28)
// A second stunner shares the field time the first already covers. [WEAK-02]
const CD_WEAK_STUN_FALLOFF = [1, 0.15, 0];

// Second counter-assister adds much less (one interceptor already covers the fight); third adds nothing.
const COUNTER_ASSIST_FALLOFF = [1, 0.25, 0];

// Shill factor on the team score, by the boss's rating. Archetype values fitted (first pass); role values are starting values. [SHILL-02]
// Carry archetypes: -1 is strong (disqualifies by score), +1 mild, +2 the full shill. -2 is
// disqualified in strict mode; lenient keeps the team and pays the -1 value.
const ARCHETYPE_SHILL_FACTOR = { '-2': -0.14, '-1': -0.14, 0: 0, 1: 0.03, 2: 0.10 };
// A non-rupture carry archetype rated -1.5 is barred by defense: disqualified until the carry's
// defense bypass reaches the floor, then priced from -1's factor up to neutral at full. Bypass
// is compared in whole percents, so stacks that land exactly on a threshold stay there. [SHILL-06]
export const DEFENSE_BARRED_RATING = -1.5;
const BYPASS_PER_POINT = 0.10;
const PSEUDORUPTURE_FLOOR = 44;
const PSEUDORUPTURE_FULL = 66;
// Roles are judged on whether the team fields one, with their own values per role. [SHILL-02]
const ROLE_SHILL_FACTOR = {
    stun:    { '-2': -0.10, '-1': -0.10, 0: 0, 1: 0.03, 2: 0.03 },
    support: { '-2': -0.10, '-1': -0.10, 0: 0, 1: 0.03, 2: 0.03 },
    defense: { '-2': -0.10, '-1': -0.10, 0: 0, 1: 0.03, 2: 0.03 },
};
// A pseudo-role holder (Caesar as stunner) counts, but is credited one level down;
// on +1 it earns this share of the +1 value. [SHILL-02]
const PSEUDO_ROLE_PLUS_ONE_SHARE = 0.5;
// A stun shill satisfied by a stunless carry rather than a stunner: the requirement is met
// without spending a slot on one, so the freed slot takes a second support instead. Calibrated
// against what that replacement support would have contributed, plus the solo-carry bonus the
// shape used to collect in full. Re-derived when the L4 soft cap was removed — its old sizing
// was quoted net of that compression. [ARCH-01]
const STUNLESS_SHILL_CREDIT = 64;

// Lenient mode only: a stun-shill boss against a team with neither a stunner nor a stunless carry.
// Strict mode disqualifies that team outright. [LEN-01]
const LENIENT_MISSING_SHILL_PENALTY = -8;

// Lenient mode only: each DPS the boss resists, or is anti-typed against. Strict mode disqualifies.
// A Miyabi team clears Wandering Hunter on weakness alone, and Ye Shunguang clears a
// physical-resistant boss. [LEN-03]
const LENIENT_BLOCKED_DPS_PENALTY = -40;

// BURST THROUGHPUT: what a unit dumps into a stun window, as a SUM over the instruments it can
// fire there, not a MAX (the same ordinal means different things on different keys — see
// documentation/data-model/damage-and-burst.md). Unannotated does NOT mean "no burst": every
// instrument has a role-derived baseline, since `damage` records only what is DISTINCTIVE.
// Ultimate and enhanced run to rung 4; see documentation/data-model/burst-weights.md. [BURST-01]
const BURST_ULTIMATE = { weak: 1.05, support: 1.0, stun: 2.11, base: 2.25, 1: 2.8, 2: 3.0, 3: 3.5, 4: 4.1 };
const BURST_CHAIN = { support: 0.4, stun: 0.74, base: 0.8, 1: 0.9, 2: 1.0, 3: 1.05 };
const BURST_ENHANCED = { 1: 1.6, 2: 2.1, 3: 3.0, 4: 3.5 };
const BURST_TOTALIZE = { 1: 1.0, 2: 2.0, 3: 3.0 };
// Luminize — the lumen-only damage type. For Remielle it is the anomaly rebound: three tracked
// mutations, Refringe-boosted, multiplied by her Proficiency and delivered as one hit. It is a
// real burst instrument and was read by NOTHING at all before this, so her headline damage type
// contributed zero to her own burst. Priced on the `enhanced` scale, its closest documented
// analogue, rather than on a guess at something larger.
const BURST_LUMINIZE = { 1: 1.6, 2: 2.1, 3: 3.0 };
// Maim is the armorer's inherent burst, fired at will, carried by the role rather than by an
// explicit `damage.maim` - no unit annotates one. [ARM-07]
const BURST_MAIM = 1.5;
// A scar (Sunbringer's Embermark) records the damage dealt and Emberburst returns a share of it, so it scales the
// whole burst rather than adding an instrument. Rung 3 is the ~40% return. [BURST-02]
const BURST_SCAR_RETURN = { 1: 0.15, 2: 0.25, 3: 0.4 };

// How much of that throughput converts into real impact. Stands in for the base-ATK gap
// between roles, which is deliberately NOT modelled as a number: role and pseudoRole carry
// it. Read through getEffectiveRoles, so Norma - tagged `stun` but playing subdps - is
// correctly treated as a DPS, and Soukaku's conditional anomaly role follows the team.
const BURST_ROLE_FACTOR = { dps: 1.0, stun: 0.80, support: 0.67 };
// Normalises the sum so an unannotated DPS (Ellen: 2.25 + 0.8) lands at 1.0, keeping the
// output on roughly the 0-3 range the two call sites were calibrated against.
const BURST_NORM = 3.05;

// FREQUENCY keys (`ultimate:double`, `chain:extra`): how many times an instrument fires in one
// window, read only here — never provision or need. `chain:extra` is Evelyn's self-provisioned
// chains, kept out of `utility.chains` since provision requires supplier !== consumer. [ULT-01]

// ULTIMATE MAGNITUDE: what a FREE ultimate is worth to this unit (provision channel only).
// Rungs follow documentation/data-model/burst-weights.md. [BURST-01]
const ULTIMATE_MAGNITUDE = { 0: 1.0, 1: 1.1, 2: 1.25, 3: 1.5, 4: 2.0 };
// A weak ultimate is about half a normal one, less the opportunity cost of free chains instead. [ULT-02]
const WEAK_ULTIMATE_MAGNITUDE = 0.4;
// Free-ultimate provision into a carry that both scales on ultimates and is greedy (3). [ULT-03]
const GREEDY_ULTIMATE_PROVISION = 2;
// What an ultimate-damage buff is worth per ultimate: by frequency, not by the ultimate's size. [BUFF-13]
const ULT_BUFF_WORTH = 1.0;
const ULT_BUFF_WEAK_WORTH = 0.25;
const ULT_BUFF_DOUBLE_FACTOR = 2;
// What a chain-damage buff is worth by weight: 20% / 25% / 30% / 35%, relative to 20%. [BUFF-03]
const CHAIN_BUFF_WORTH = { 1: 1.0, 2: 1.25, 3: 1.5, 4: 1.75 };
// Share of a chain-damage buff a stunless carry keeps: her teams are rarely stunned, so chains are rarer. [BUFF-17]
const STUNLESS_CHAIN_BUFF_SHARE = 0.7;
// A stun multiplier's effective weight: 25 / 30 / 35 / ~42.5% over 15, so weight 2 (30%) stays 2. [BUFF-15]
const STUN_MULT_WORTH = { 1: 25 / 15, 2: 2, 3: 35 / 15, 4: 42.5 / 15 };
export function stunMultiplierWeight(value) {
    const v = w(value);
    return v > 0 ? (STUN_MULT_WORTH[Math.min(4, v)] ?? v) : 0;
}

// CHAIN MAGNITUDE: the chain analogue of ULTIMATE_MAGNITUDE — how big this unit's own chain
// attack is, and what a FREE chain is worth to them (provision channel only). Steps are
// shallow since chain modifiers span far less ground than ultimate ones. A non-DPS returns 0
// from getChainMagnitude before this table is consulted.
const CHAIN_MAGNITUDE = { 0: 1.0, 1: 1.15, 2: 1.3, 3: 1.45 };
// NEED keys — a SEPARATE NAMESPACE from the damage keys (`vortex` scaling vs `vortex` buff). [SCAL-01]
const NEED_FULFILLMENT_KEYS = [
    'disorders', 'chains', 'ultimates', 'veils',
    'quick-assists', 'interrupt-resistance', 'vortex'
];
// Per-key override of MULT.NEED_FULFILLMENT. Ultimates are paid through TWO channels -
// provision (ULTIMATE_MAGNITUDE, for any carry who can use a free ultimate) and need
// (`scaling.ultimates`, for the few who get something beyond its damage). Charging the need
// side at the shared rate would let it dominate the provision side, so it carries its own,
// lower weight. Every other key falls through to MULT.NEED_FULFILLMENT unchanged.
const NEED_KEY_MULT = { ultimates: 3.2 };
// A lighter chain need is paid at a lower rate, not just a lower weight. [SCAL-07]
const CHAIN_NEED_RATE_BY_WEIGHT = { 1: 0.4, 2: 0.7, 3: 1.0 };
// A chain damage buff's share by the consumer's chain centrality (`scaling.chains`). [BUFF-18]
export const CHAIN_BUFF_CENTRALITY = { 0: 0.7, 1: 0.8, 2: 0.9, 3: 1.0 };
// Rare gating mechanics: a need above 1 is a threshold, charged in proportion to shortfall. [TWM-04]
const RARE_GATING_NEEDS = new Set(['veils', 'interrupt-resistance']);
const GATING_NEED_FLOOR = 0.93;
// What one point of team abloom is worth to an abloom need. [SCAL-06]
const ABLOOM_NEED_RATE = 4;

const VORTEX_TIERS = { 
    //Base elements
    "ice": 4.0, "fire": 2, "physical": 2, "ether": 2, "electric": 1, "lumen": 0,
    //Variants — frost is a genuinely poor vortex element, not a nil one. It sat at 0.001 for a
    //while, which was synthetic suppression of Miyabi rather than a statement about frost; the
    //real reason she dislikes wind is that vortex damage scales on the proccing agent's Anomaly
    //Proficiency and hers is low. 0.8 must stay strictly below VORTEX_PRIMARY_MIN — see there.
    "ice:frost" : 0.8, 
    "ether:auricInk" : 0.8, 
    "physical:honedEdge" : 0.8,
    "fire:genesisFlare" : 0.8
};
const VORTEX_DEFAULT_TIER = 0.001;
const VORTEX_BASE = 12;
// Minimum primary DPS vortex tier for full team vortex bonuses. Below this threshold,
// vortex bonuses are proportionally discounted — the team lacks a vortex-focused carry.
const VORTEX_PRIMARY_MIN = 1.0;

// A vortex tier's payout is compressed by a square root anchored at 2; the stored tier stays raw.
// Its original reasoning assumed the L4 soft cap, which is gone: re-check pending (scorer-math
// feature, step 2). [VTX-04]
const VORTEX_VALUE_ANCHOR = 2;
const VORTEX_VALUE_EXPONENT = 0.5;
function vortexValue(tier) {
    if (tier <= 0) return 0;
    return VORTEX_VALUE_ANCHOR * Math.pow(tier / VORTEX_VALUE_ANCHOR, VORTEX_VALUE_EXPONENT);
}

// Frost sits at 0.8 against a threshold of 1.0, so the whole "Miyabi wastes Velina" judgement
// (rankings RS15) rests on a gap of 0.2. Raising frost to 1.0 or lowering this threshold
// would silently delete that cohesion charge and hand Nangong/Miyabi/Velina roughly +70 —
// silently, because nothing else reads the comparison. Fail loudly instead.
if (VORTEX_TIERS['ice:frost'] >= VORTEX_PRIMARY_MIN) {
    throw new Error(
        `VORTEX_TIERS['ice:frost'] (${VORTEX_TIERS['ice:frost']}) must stay below ` +
        `VORTEX_PRIMARY_MIN (${VORTEX_PRIMARY_MIN}), or the wasted-vortex cohesion charge on a ` +
        `Miyabi + wind team stops firing. If frost genuinely deserves to clear the threshold, ` +
        `that is a deliberate re-ruling of rankings RS15, not a tuning tweak.`);
}
// Refringe: bonus applied to each non-lumen anomaly teammate when a lumen agent is on
// the team with Lumiflux Buildup. Large by design — comparable to vortex/disorder bonuses.
// Deliberately tunable: allocation (to teammates, to lumen agent, or both) may shift after testing.
const REFRINGE_BONUS = 8;
// Refringe cascades: Attribute Mutation boosts anomaly proc damage, which in turn increases
// disorder/vortex damage derived from those procs. Partners generating reactions get extra credit.
const REFRINGE_DISORDER_CASCADE = 4;
const REFRINGE_VORTEX_CASCADE = 3;
// Conditional buff underutilization: squared-gap penalty per buff key.
// gap² × MULT punishes large missed buffs disproportionately (duo-anomaly Rem: 140, solo: 560).
const CONDITIONAL_BUFF_PENALTY_MULT = 35;
// Floor for codependencyFactor: what a codependent unit is still worth with its composition
// need entirely unmet. Not zero — Remielle off triple-anomaly keeps her double ultimate.
const CODEPENDENCY_FLOOR = 0.25;
const POLARITY_VORTEX_DISCOUNT = 0.35;
// Needs exempt from L5 cohesion penalties — deliberate, not an L4/L5 inconsistency. Ultimates
// and chains arrive naturally and almost nothing can provision them, so reward the upside
// without billing its absence. See documentation/engine/ultimates-two-channel.md.
const NATURALLY_AVAILABLE_NEEDS = new Set(['ultimates', 'chains']);
// Provision keys whose `buffs.<key>` form means "multiply this damage", NOT "provide this".
// Only the buff form is redirected; `utility.<key>` and `debuffs.<key>` stay provisions.
const PROVISION_KEYS_BUFFED_AS_DAMAGE = new Set(['chains', 'ultimates']);
// HOW MUCH AN UNMET NEED COSTS, as a function of the declared weight — convex, so weight 1-2
// is not penalized nearly as much as weight 3 (0.11 / 0.44 / 1.00). Reads the coerced weight,
// so `true` behaves as weight 1 per the data model's convention. [SCAL-02]
const NEED_SEVERITY_EXPONENT = 2;
function needSeverity(weight) {
    return Math.min(1, Math.pow(weight / 3, NEED_SEVERITY_EXPONENT));
}
// What one quick assist is worth to a unit with no special use for it — a statement about
// SIZE, not landing (a quick assist never misses). Must agree with the cohesion weight in
// computeBuffUtilization.
const QUICK_ASSIST_VALUE = 0.25;

// `:` IS A CLASSIFIER. `X:Y` names a subclass of `X`, the same way `unit.species` uses it — so
// `anomaly:wind` and `anomaly:electric` are both anomalies and both feed a plain `anomaly` need.
// Anything asking for the general class should therefore find its subclasses.
//
// TWO STEMS ARE NOT CLASSIFIERS, and getting this wrong would resurrect a defect the burst model
// was built to remove. `ultimate:strong` (magnitude), `ultimate:weak` and `ultimate:double`
// (frequency) are ORTHOGONAL AXES, not subclasses of one "ultimate" quantity, and aggregating
// them once fabricated an ultimate need for 26 of 60 units. See
// documentation/data-model/damage-and-burst.md ("Why the axes must stay apart"). [CLS-01]
const NON_CLASSIFIER_STEMS = new Set(['ultimate']);

/** The general class a possibly-classified key belongs to. `abloom:free` -> `abloom`. */
function classifierBase(key) {
    const i = key.indexOf(':');
    if (i < 0) return key;
    const stem = key.slice(0, i);
    return NON_CLASSIFIER_STEMS.has(stem) ? key : stem;
}

/** Total weight a unit declares for a damage class, summing every subclass of it. */
function damageOfClass(unit, cls) {
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    let total = 0;
    for (const [key, val] of Object.entries(damage)) {
        if (classifierBase(key) === cls) total += w(val);
    }
    return total;
}

// ROLE CLASSIFICATION HELPERS

export function isDPS(unit) {
    if (unit._activatedRoles) return DPS_ROLES.some(r => unit._activatedRoles.includes(r));
    return DPS_ROLES.some(role => unit.tags.includes(role));
}

// "Can this unit's damage be resisted?" — a DPS role OR an active `subdps` pseudo-role.
// Deliberately narrower than isDPS: a subdps IS a damage dealer even when tagged `stun`
// (Norma), so element-resistance disqualification must catch her too. [FUND-01]
function isDamageDealer(unit) {
    return isDPS(unit) || hasSubDPSRole(unit);
}

export function isAttacker(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('attack');
    return unit.tags.includes("attack");
}

export function isAnomaly(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('anomaly');
    return unit.tags.includes("anomaly");
}

export function isRupture(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('rupture');
    return unit.tags.includes("rupture");
}

export function isArmorer(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('armorer');
    return unit.tags.includes("armorer");
}

export function isSupport(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('support');
    return unit.tags.includes(SUPPORT_ROLE);
}

export function isDefense(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('defense');
    return unit.tags.includes("defense");
}

export function isStun(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('stun');
    return unit.tags.includes("stun");
}

function isEffectiveSupport(unit) {
    if (unit._activatedRoles?.includes('dps')) return false;
    return isSupport(unit) || unit._activatedRoles?.includes('support');
}

function isEffectiveDefense(unit) {
    if (unit._activatedRoles?.includes('dps')) return false;
    return isDefense(unit) || unit._activatedRoles?.includes('defense');
}

export function isNonDPS(unit) {
    return NON_DPS_ROLES.some(role => unit.tags.includes(role));
}

// The tier the engine scores a unit at: its capability (mechanics.tiershift) where that differs from
// the holistic tier the tier list shows. [PIPE-09]
export function scoringTier(unit) {
    return unit.mechanics?.tiershift ?? unit.tier ?? 2.5;
}

export function isTitled(unit) {
    return unit.tags.includes("title");
}

export function isLimited(unit) {
    return unit.limited === true;
}

export function isSRank(unit) {
    return unit.rank === "S";
}

export function isARank(unit) {
    return unit.rank === "A";
}

export function getElement(unit) {
    // _morphedElement is set transiently during try-all morph scoring for lumen units
    return unit._morphedElement ?? unit.tags.find(tag => ELEMENTS.includes(tag));
}

export function hasDefensiveAssist(unit) {
    return unit.tags.includes("assist:defensive");
}

// Roles that have Counter Assist without declaring it. An explicit mechanics.counterAssist wins. [CTR-02]
const COUNTER_ASSIST_ROLES = ['armorer'];

export function hasCounterAssist(unit) {
    const explicit = unit.mechanics?.counterAssist;
    if (explicit !== undefined) return explicit === true;
    return getEffectiveRoles(unit).some(r => COUNTER_ASSIST_ROLES.includes(r));
}

export function isOnField(unit) {
    // `_resolvedOnfield` is the per-team resolution, mirroring `_resolvedDamage`. Off a scored
    // team it is undefined and the raw value is used, which is the right fallback — but a unit
    // whose ONLY onfield declaration is conditional then falls through to the role default.
    const explicit = unit._resolvedOnfield ?? unit.mechanics?.onfield;
    if (explicit !== undefined) return explicit === true || explicit === 'shared';
    if (isDPS(unit) || isStun(unit)) return true;
    const activated = unit._activatedRoles || [];
    return activated.some(r => DPS_ROLES.includes(r) || r === 'stun');
}

function isSharedField(unit) {
    // Must read the resolved value for the same reason isOnField does. This one gates a
    // DISQUALIFICATION (reliable defensive assists), so a stale read here turns a legal team
    // illegal or the reverse — the harshest silent consequence available. [FIELD-01]
    return (unit._resolvedOnfield ?? unit.mechanics?.onfield) === 'shared';
}

function hasLimitedRotations(unit) {
    return unit.mechanics?.utility?.rotations === 'limited';
}

// The defensive-assist rotation: how many must be defensive, and how many are. [DEFA-01]
function getDefensiveAssistRotation(boss, team) {
    const bossAssists = getBossAssists(boss);
    // A selfish unit takes every assist in the chain, so only ITS assist type counts. [DEFA-02]
    const selfish = team.find(u => u.mechanics?.utility?.rotations === 'selfish');
    if (selfish) {
        const required = Math.min(bossAssists, team.length);
        const count = hasDefensiveAssist(selfish) ? required : 0;
        return { required, defensive: count, reliable: count };
    }
    // Limited units sit out; chain parry needs everyone, so nobody does.
    const rotation = getBossChainParry(boss) ? team : team.filter(u => !hasLimitedRotations(u));
    const defensive = rotation.filter(hasDefensiveAssist);
    return {
        // The chain cycles through the whole rotation, so it can't demand more than the rotation holds.
        required: Math.min(bossAssists, rotation.length),
        defensive: defensive.length,
        reliable: defensive.filter(u => !isSharedField(u) || bossAssists >= team.length).length,
    };
}

// Natively lumen. Reads `tags`, so it stays TRUE inside a morph pass. Every rule about what lumen
// *is* — fills no anomaly gauge (so no disorder, no vortex, no element diversity, no anomaly
// quantity), supplies Lumiflux for Refringe — must use this. getElement() reports the MORPH TARGET
// during morph scoring, so an element-based test silently inverts on the real scoring path; that
// was issue 6, and it disabled the reaction guards and the Refringe bonus alike.
function isNativeLumen(unit) {
    return unit.tags.includes('lumen');
}

// Lumen with no morph target assigned yet. ONLY the morph search may use this: its recursion
// terminates precisely because this goes false once `_morphedElement` is set (including to null).
function isUnmorphedLumen(unit) {
    return isNativeLumen(unit) && unit._morphedElement === undefined;
}

// Returns the list of teammate elements that a lumen unit could morph to via Attribute Mutation.
// Lumen agents deal damage as the next agent's element in team order — effectively any teammate
// element. The caller should score with each option and take the best result.
function getPossibleMorphElements(unit, team) {
    if (!isUnmorphedLumen(unit)) return null;
    return [...new Set(
        team
            .filter(u => u.id !== unit.id && !isNativeLumen(u))
            .map(u => getElement(u))
    )];
}

// BOSS VARIATION RESOLUTION

/**
 * Resolve a boss variation by merging the override object onto the base boss.
 * Merge semantics:
 *   - Omitted keys in the variation inherit the base value.
 *   - Explicit `null` in the variation erases the corresponding base key.
 *   - The `mechanics` sub-object is merged key-by-key with the same semantics.
 *   - All other properties (name, shortName, favored, …) are merged at the
 *     top level.  Arrays are treated atomically (replaced, not concatenated).
 *
 * @param {object} boss - The base boss object from bosses.json.
 * @param {string|null} variationId - The variation key to resolve (e.g. "raging").
 *   Pass null/undefined to get the base (default) boss back unchanged.
 * @returns {object} A new boss object with the variation merged in.
 */
export function resolveBossVariation(boss, variationId) {
    if (!variationId || !boss.variations?.[variationId]) {
        return boss;
    }
    const override = boss.variations[variationId];
    const resolved = { ...boss };

    for (const [key, value] of Object.entries(override)) {
        if (key === 'mechanics') continue;
        if (value === null) {
            delete resolved[key];
        } else {
            resolved[key] = value;
        }
    }

    if (override.mechanics) {
        resolved.mechanics = { ...boss.mechanics };
        for (const [key, value] of Object.entries(override.mechanics)) {
            if (value === null) {
                delete resolved.mechanics[key];
            } else {
                resolved.mechanics[key] = value;
            }
        }
    }

    resolved._variationId = variationId;
    return resolved;
}

// BOSS ACCESSORS
// These functions centralize access to boss properties that were moved into
// the mechanics block. Using accessors here allows variation resolution to be
// applied transparently without touching call sites.

export function getBossWeaknesses(boss) { return boss.mechanics?.weaknesses ?? []; }

// Boss weaknesses understand ELEMENT VARIANTS, because a variant is its own gauge and a boss can
// be built to punish one specifically. `ice` matches every ice unit, Miyabi's frost included.
// `ice:frost` matches Miyabi in full and a plain-ice unit only partially — Sacrifice Bringer is
// weak to frost in particular, but he is not indifferent to ordinary ice.
//
// This is what lets a boss favour one of two same-element agents through a MECHANIC rather than
// through `shillIntensity`, which is what it replaced there. [WEAK-01]
const VARIANT_WEAKNESS_PARTIAL = 0.5;

// The element matchup is one factor on the team's score, decided once per team. [ELEM-01]
export const ELEMENT_MATCH_RATE = 0.08;
// A full variant match (frost on frost-weak) is a deeper match: a flat L3 premium on top of the
// plain match, so it lifts the carry's teams without inflating what partners add. [WEAK-01]
export const VARIANT_WEAKNESS_PREMIUM = 80;
// A sub-DPS or pseudo-DPS moves the factor by half a rate. [ELEM-01]
const ELEMENT_SUBDPS_WEIGHT = 0.5;
// A pseudo-DPS (a stunner's anomaly role) or a borrowed element (lumen Attribute Mutation) counts
// half a native sub-DPS. [ELEM-01]
const ELEMENT_SECONDARY_SHARE = 0.5;

/**
 * The team's element factor. The carry sets `+rate` on-element or `-rate` off (several carries
 * average). Sub-DPS and pseudo-DPS add half a rate on-element, nothing when merely not weak, and
 * take half a rate off when the boss resists their element; together at most half a rate. [ELEM-01]
 */
export function teamElementFactor(team, boss, lenient = false) {
    const weaknesses = getBossWeaknesses(boss);
    if (weaknesses.length === 0) return 0;
    const resistances = getBossResistances(boss);
    const isNativeDPS = u => DPS_ROLES.some(r => u.tags.includes(r));
    const onMatch = u => bossWeaknessFactor(weaknesses, u) > 0 ? 1 : 0;
    // Wind anomaly does its damage through vortexes, which need a non-wind anomaly partner, so on a
    // wind-weak boss an anomaly carry beside one is not off-element. [ELEM-02]
    const windVortex = weaknesses.includes('wind')
        && team.some(u => isAnomaly(u) && u.tags.includes('wind'));
    let carrySum = 0, carries = 0, subs = 0;
    for (const unit of team.filter(isDPS)) {
        const on = onMatch(unit);
        if (hasSubDPSRole(unit) || !isNativeDPS(unit)) {
            if (on > 0) subs += (isNativeLumen(unit) || !isNativeDPS(unit)) ? ELEMENT_SECONDARY_SHARE : on;
            // Lenient mode never charges for element. [LEN-05]
            else if (!lenient && resistances.includes(getElement(unit))) subs -= 1;
            continue;
        }
        carries++;
        if (on > 0) carrySum += on;
        else if (!lenient && !(windVortex && isAnomaly(unit))) carrySum -= 1 - offElementShillWaiver(boss, unit);
    }
    const carryTerm = carries > 0 ? carrySum / carries : 0;
    // Sub-DPS together move the factor by at most half a rate either way. [ELEM-01]
    const subTerm = Math.max(-1, Math.min(1, subs));
    return ELEMENT_MATCH_RATE * (carryTerm + ELEMENT_SUBDPS_WEIGHT * subTerm);
}

// On-archetype outweighs on-weakness: a carry whose archetype the boss rates +2 has this share of
// its off-element penalty waived, anomaly carries less. [SHILL-03]
const OFF_ELEMENT_SHILL_WAIVER = 0.2;
const OFF_ELEMENT_SHILL_WAIVER_ANOMALY = 0.1;
function offElementShillWaiver(boss, unit) {
    const ratings = getBossShillRatings(boss);
    if (!carryArchetypes(unit).some(a => ratings[a] === 2)) return 0;
    return isAnomaly(unit) ? OFF_ELEMENT_SHILL_WAIVER_ANOMALY : OFF_ELEMENT_SHILL_WAIVER;
}

export function bossWeaknessFactor(weaknesses, unit) {
    const base = getElement(unit);
    const variant = getElementVariant(unit);
    let best = 0;
    for (const wk of weaknesses) {
        if (wk === variant) return 1;                       // exact, variant or plain
        if (wk === base) best = Math.max(best, 1);          // weak to the whole element
        else if (classifierBase(wk) === base) best = Math.max(best, VARIANT_WEAKNESS_PARTIAL);
    }
    return best;
}
// A FULL variant match — the boss is weak to a variant and this unit is that variant — is a
// deeper match than a plain element one: Bringer is built for Miyabi. [WEAK-01]
export function isVariantWeaknessMatch(weaknesses, unit) {
    const variant = getElementVariant(unit);
    return weaknesses.some(wk => classifierBase(wk) !== wk && wk === variant);
}
export function getBossResistances(boss) { return boss.mechanics?.resistances ?? []; }
// A boss rates each carry archetype and role from -2 to +2; a missing key is 0. [SHILL-01]
export const SHILL_ROLE_KEYS = ['stun', 'support', 'defense'];
const SHILL_KEYS = new Set([...DPS_ROLES, ...SHILL_ROLE_KEYS]);
const shillCache = new WeakMap();
export function getBossShillRatings(boss) {
    const mech = boss?.mechanics;
    if (!mech) return {};
    const cached = shillCache.get(mech);
    if (cached) return cached;
    const name = boss.name ?? boss.id ?? 'boss';
    if ('anti' in mech) throw new Error(`${name}: mechanics.anti is retired; rate the archetype -2 in mechanics.shill`);
    const raw = mech.shill ?? {};
    if (typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error(`${name}: mechanics.shill must be an object of ratings, got ${JSON.stringify(raw)}`);
    }
    for (const [key, value] of Object.entries(raw)) {
        if (!SHILL_KEYS.has(key)) throw new Error(`${name}: unknown shill key "${key}"`);
        if (value === DEFENSE_BARRED_RATING) {
            if (!DPS_ROLES.includes(key) || key === 'rupture') throw new Error(`${name}: shill.${key} cannot be ${value}; only a non-rupture carry archetype can be barred by defense`);
            continue;
        }
        if (!Number.isInteger(value) || value < -2 || value > 2) throw new Error(`${name}: shill.${key} must be an integer from -2 to 2 (or ${DEFENSE_BARRED_RATING} for a carry archetype), got ${value}`);
    }
    const ratings = Object.freeze({ ...raw });
    shillCache.set(mech, ratings);
    return ratings;
}
export function getShillRating(boss, key) { return getBossShillRatings(boss)[key] ?? 0; }
// The boss's highest positive rating's key, carry archetypes before roles on a tie; null if none.
const SHILL_KEY_ORDER = [...DPS_ROLES, ...SHILL_ROLE_KEYS];
export function getTopShilledKey(boss) {
    let best = null, bestRating = 0;
    for (const key of SHILL_KEY_ORDER) {
        const r = getShillRating(boss, key);
        if (r > bestRating) { best = key; bestRating = r; }
    }
    return best;
}
// "anomaly +2, rupture -2", or "none".
export function formatShillRatings(boss) {
    const parts = SHILL_KEY_ORDER.map(k => [k, getShillRating(boss, k)]).filter(([, r]) => r !== 0)
        .map(([k, r]) => `${k} ${r > 0 ? '+' : ''}${r}`);
    return parts.length ? parts.join(', ') : 'none';
}
// The keys a boss rates at exactly `rating`.
export function getShillKeysRated(boss, rating) {
    return Object.entries(getBossShillRatings(boss)).filter(([, v]) => v === rating).map(([k]) => k);
}

// PSEUDORUPTURE [SHILL-06]
// A DPS whose archetype the boss rates -1.5 (barred by defense, not banned).
export function isDefenseBarred(unit, boss) {
    if (!boss || !isDPS(unit)) return false;
    const ratings = getBossShillRatings(boss);
    return DPS_ROLES.some(r => unit.tags.includes(r) && ratings[r] === DEFENSE_BARRED_RATING);
}

// How much of the target's defense `unit` ignores, in whole percents. Shreds add and PEN ratios
// add; the two pools multiply. Own stats reach only the unit's damage; teammates' defense
// debuffs (enemy-wide) and PEN buffs (squad-wide) reach everyone.
export function computeDefenseBypass(unit, team) {
    let shred = getStat(unit, 'shred'), pen = getStat(unit, 'pen');
    for (const s of team) {
        if (s === unit) continue;
        const ctx = { team, self: s, consumer: unit };
        shred += resolveConditionalValue(s.mechanics?.debuffs?.defense, ctx);
        pen += resolveConditionalValue(s.mechanics?.buffs?.pen, ctx);
    }
    const shredPart = Math.min(1, shred * BYPASS_PER_POINT);
    const penPart = Math.min(1, pen * BYPASS_PER_POINT);
    return Math.round(100 * (1 - (1 - shredPart) * (1 - penPart)));
}

function defenseBypassOf(unit, team) {
    return unit._defenseBypass ?? computeDefenseBypass(unit, team);
}

// The archetype factor for a defense-barred carry: -1's value at the floor, neutral at full.
// Below the floor only lenient mode reaches here, and it pays -2's value.
function pseudoruptureFactor(bypass) {
    if (bypass < PSEUDORUPTURE_FLOOR) return ARCHETYPE_SHILL_FACTOR[-2];
    const t = Math.min(1, (bypass - PSEUDORUPTURE_FLOOR) / (PSEUDORUPTURE_FULL - PSEUDORUPTURE_FLOOR));
    return ARCHETYPE_SHILL_FACTOR[-1] * (1 - t);
}
export function getBossAssists(boss) { return boss.mechanics?.assists ?? 0; }
export function getBossChainParry(boss) { return boss.mechanics?.chainParry === true; }
export function getBossShillIntensity(boss) { return boss.mechanics?.shillIntensity ?? 1; }
export function getBossControl(boss) { return boss.mechanics?.control ?? 0; }

// MECHANICS HELPERS

function w(value) {
    if (value === true) return 1;
    if (typeof value === 'number') return value;
    return 0;
}

// UNIFIED CONDITIONAL FRAMEWORK — one predicate vocabulary shared by pseudoRole activation and
// conditional-valued buffs/debuffs/damage/scaling/utility. See
// documentation/data-model/predicates.md for the full vocabulary.

// Match a unit against a `hasUnit`/`notPresent` identifier: a colon-qualified "role:element"
// (e.g. "anomaly:wind") matches by effective role + element; a plain string matches by id.
function unitMatchesIdentifier(u, ident) {
    if (typeof ident === 'string' && ident.includes(':')) {
        const [role, element] = ident.split(':');
        return getEffectiveRoles(u).includes(role) && getElement(u) === element;
    }
    return u.id === ident;
}

// Like `unitMatchesIdentifier`, but also satisfied by a unit that merely PROVISIONS the
// identifier as a `utility["<role>:<element>"]` surplus, without embodying the role itself
// (e.g. Roxy provisions "anomaly:wind" via utility while being a stunner, not an anomaly agent).
function unitProvidesIdentifier(u, ident) {
    if (unitMatchesIdentifier(u, ident)) return true;
    return procSurplus(u, ident) > 0;
}

// A `utility["anomaly:<element>"]` proc surplus. Never anomaly buildup, so a boss buildup debuff does not cut it. [WEAK-03]
function procSurplus(unit, key) {
    return w(unit.mechanics?.utility?.[key]);
}

// Do the members of this team OTHER than `self` bring two different proc elements? Wind counts:
// it vortexes with any other element. [PRED-04]
function othersReact(self, team) {
    const elements = new Set();
    for (const unit of team) {
        if (unit === self) continue;
        for (const el of getProcElements(unit)) elements.add(el);
    }
    return elements.size >= 2;
}

// Do the members of this team OTHER than `self` already disorder with each other?
//
// This is the backfill question. Soukaku is Miyabi's ice partner only when nobody else is doing
// that job — beside Vivian or Nangong you are not running her for disorders at all, you are
// running her to buff ice and attack. Asked about the OTHERS, never about self, which is what
// keeps it out of a cycle: Soukaku's own element never enters the answer.
//
// Element-level, not role-level, so the two units a role count gets wrong come out right:
// Remielle is anomaly-tagged but is lumen and procs nothing, and Velina's wind makes a VORTEX
// with Miyabi rather than a disorder. Neither is a disorder partner, so Soukaku still backfills
// beside them. Variant-aware, because frost and plain ice genuinely disorder. A disorder is a
// reaction without the wind units, whose reaction is vortex. [PRED-02]
function othersFormDisorder(self, team) {
    return othersReact(self, team.filter(u => !u.tags.includes('wind')));
}

// `minRank` narrows a count to units of at least that rank. [PRED-04]
const RANK_ORDER = { A: 0, S: 1 };
function meetsRank(unit, minRank) {
    return minRank === undefined || (RANK_ORDER[unit.rank] ?? -1) >= RANK_ORDER[minRank];
}

/**
 * The ONE predicate evaluator. Exported because the pull engine reads the same vocabulary —
 * predicates.md's promise that "anything added here becomes available in both places" was only
 * true of the scorer until this was shared. [PRED-03]
 *
 * NO-TEAM DEFAULTS. With no team to evaluate against (`ctx.team` absent), `notPresent` answers
 * permissively and every other key answers restrictively. That is not an accident of `|| []` —
 * it is the documented pull-engine default that makes Burnice read as a sub-DPS and Yanagi as a
 * primary carry. See documentation/data-model/predicates.md.
 *
 * SELF IS COUNTED. `countTag` and `hasRole` count the whole team including the unit asking, so
 * callers must pass a team that contains `self` exactly once.
 */
export function evaluatePredicate(when, ctx) {
    if (!when) return true;
    // Every other key is a single question; `allOf` is the only way to ask two. [PRED-02]
    if (when.allOf !== undefined) return when.allOf.every(c => evaluatePredicate(c, ctx));
    if (when.othersDisorder !== undefined) {
        // Reads RESOLVED roles, so it is deferred to the second activation pass.
        if (ctx.deferResolved) return false;
        return othersFormDisorder(ctx.self, ctx.team || []) === when.othersDisorder;
    }
    if (when.othersReact !== undefined) {
        if (ctx.deferResolved) return false;
        return othersReact(ctx.self, ctx.team || []) === when.othersReact;
    }
    if (when.hasUnit !== undefined) return (ctx.team || []).some(u => unitMatchesIdentifier(u, when.hasUnit));
    if (when.notPresent !== undefined) return !(ctx.team || []).some(u => unitMatchesIdentifier(u, when.notPresent));
    if (when.provisions !== undefined) return (ctx.team || []).some(u => unitProvidesIdentifier(u, when.provisions));
    if (when.role !== undefined) {
        // Recipient-scoped: needs a consumer. Team-global reads (no consumer) fall through
        // to the default case by treating role predicates as unmet.
        return ctx.consumer ? getEffectiveRoles(ctx.consumer).includes(when.role) : false;
    }
    // Recipient-scoped like `role`, but reads NATIVE tags, so a pseudo-role never qualifies. [PRED-05]
    if (when.tag !== undefined) return ctx.consumer ? ctx.consumer.tags.includes(when.tag) : false;
    if (when.hasRole !== undefined) {
        // Reads RESOLVED roles, so it is deferred to the second activation pass. [PRED-03]
        if (ctx.deferResolved) return false;
        const [role, element] = String(when.hasRole).split(':');
        const count = (ctx.team || []).filter(u =>
            getEffectiveRoles(u).includes(role) && (element === undefined || getElement(u) === element)
            && meetsRank(u, when.minRank)
        ).length;
        return count >= (when.minCount ?? 1);
    }
    if (when.countTag !== undefined) {
        const count = (ctx.team || []).filter(u => u.tags.includes(when.countTag) && meetsRank(u, when.minRank)).length;
        return count >= (when.minCount ?? 1);
    }
    return true;
}

export function isConditionalSpec(spec) {
    return spec !== null && typeof spec === 'object' && Array.isArray(spec.cases);
}

// True when a conditional's cases depend on team composition (not purely recipient role).
// Team-scoped conditionals are subject to the under-activation penalty; recipient-scoped
// ones (role-only) are not — a per-recipient buff is never "under-activated".
export function isTeamScopedConditional(spec) {
    if (!isConditionalSpec(spec)) return false;
    return spec.cases.some(c => c.when && (
        c.when.countTag !== undefined || c.when.hasUnit !== undefined || c.when.notPresent !== undefined
        || c.when.provisions !== undefined || c.when.hasRole !== undefined
    ));
}

export function maxConditionalValue(spec) {
    if (!isConditionalSpec(spec)) return w(spec);
    return Math.max(0, ...spec.cases.map(c => w(c.value)));
}

// Resolve a mechanic value spec (scalar or { cases }) to a numeric weight given a context.
/**
 * Resolve a conditional spec WITHOUT coercing the winning value to a number.
 *
 * `resolveConditionalValue` ends in `w()`, which maps anything that is not a number or `true` to
 * 0 — so `'shared'` and `false` come out identical. `onfield` is a three-state field ('shared',
 * true, false), so it needs the raw value. Do not merge these two. [FIELD-01]
 */
export function resolveConditionalRaw(spec, ctx) {
    if (isConditionalSpec(spec)) {
        for (const c of spec.cases) {
            if (evaluatePredicate(c.when, ctx)) return c.value;
        }
        return undefined;
    }
    return spec;
}

export function resolveConditionalValue(spec, ctx) {
    if (isConditionalSpec(spec)) {
        for (const c of spec.cases) {
            if (evaluatePredicate(c.when, ctx)) return w(c.value);
        }
        return 0;
    }
    return w(spec);
}

// Back-compat helper: resolve a supplier's buff key against a team (+ optional consumer).
function getEffectiveBuffValue(supplier, team, buffKey, consumer = null) {
    return resolveConditionalValue(supplier.mechanics?.buffs?.[buffKey], { team, self: supplier, consumer });
}

// Resolve every value in a mechanics sub-map (buffs/debuffs/…) to numbers for a context.
function resolveValueMap(map, ctx) {
    if (!map) return {};
    const out = {};
    for (const [k, spec] of Object.entries(map)) out[k] = resolveConditionalValue(spec, ctx);
    return out;
}

// Resolve a supplier's buff/debuff map for utilization/cohesion. Recipient-scoped
// conditionals (role predicates) resolve to the best value that actually reaches a DPS
// consumer — so a narrow buff correctly routed to a different key (e.g. Koleda giving an
// armorer CR instead of CD) is not charged as an unlanded CD. Team-scoped/scalar values
// resolve once (consumer-independent), preserving existing behaviour (e.g. Remielle).
function resolveMapForUtil(map, supplier, team) {
    if (!map) return {};
    const dpsConsumers = team.filter(t => t !== supplier && (isDPS(t) || hasSubDPSRole(t)));
    const out = {};
    for (const [key, spec] of Object.entries(map)) {
        if (isConditionalSpec(spec) && !isTeamScopedConditional(spec)) {
            let best = 0;
            for (const c of dpsConsumers) {
                best = Math.max(best, resolveConditionalValue(spec, { team, self: supplier, consumer: c }));
            }
            if (dpsConsumers.length === 0) best = resolveConditionalValue(spec, { team, self: supplier, consumer: null });
            out[key] = best;
        } else {
            out[key] = resolveConditionalValue(spec, { team, self: supplier, consumer: null });
        }
    }
    return out;
}

// Under-activation penalty for team-scoped conditional buffs (e.g. Remielle's ATK curve).
// Recipient-scoped conditionals are exempt.
// Any declared `scaling.codependent` except absent/null/false, so `0` counts. The scorer never
// reads the value itself. [CODEP-04]
export function isCodependent(unit) {
    const v = unit.mechanics?.scaling?.codependent;
    return v !== undefined && v !== null && v !== false;
}

// How much of a CODEPENDENT unit's kit this team actually switches on. Fulfilment is read off
// the unit's own team-scoped conditionals, so it needs no new annotation and no per-unit
// special case — the condition the designer already wrote down IS the composition need.
// A codependent unit with no conditional buff (Ye Shunguang) reads 1 and is untouched. [CODEP-01]
//
// Returns 0-1. Scaling, not gating — she is a fraction of the unit she should be, not absent.
function codependencyFulfilment(unit, team) {
    if (!isCodependent(unit)) return 1;
    const buffs = unit.mechanics?.buffs;
    if (!buffs) return 1;
    let worst = 1;
    for (const spec of Object.values(buffs)) {
        if (!isTeamScopedConditional(spec)) continue;
        const maxLevel = maxConditionalValue(spec);
        if (maxLevel <= 0) continue;
        const resolved = resolveConditionalValue(spec, { team, self: unit, consumer: null });
        worst = Math.min(worst, resolved / maxLevel);
    }
    return worst;
}

/**
 * What a codependent unit's contributions are worth on this team. Blended toward a floor
 * rather than run to zero. [CODEP-01]
 */
function codependencyFactor(unit, team) {
    const f = codependencyFulfilment(unit, team);
    if (f >= 1) return 1;
    return CODEPENDENCY_FLOOR + (1 - CODEPENDENCY_FLOOR) * f;
}

function computeConditionalBuffPenalty(supplier, team) {
    const buffs = supplier.mechanics?.buffs;
    if (!buffs) return 0;
    let totalPenalty = 0;
    for (const [buffKey, spec] of Object.entries(buffs)) {
        if (!isTeamScopedConditional(spec)) continue;
        // `optional: true` says this buff not firing is not a failure of the unit. [PRED-01]
        if (spec.optional === true) continue;
        const maxLevel = maxConditionalValue(spec);
        if (maxLevel <= 0) continue;
        const resolved = resolveConditionalValue(spec, { team, self: supplier, consumer: null });
        if (resolved >= maxLevel) continue;
        // Squared-gap: large drops are disproportionately punished.
        const gap = maxLevel - resolved;
        totalPenalty += gap * gap * CONDITIONAL_BUFF_PENALTY_MULT;
    }
    return totalPenalty;
}

function pseudoRoleName(entry) {
    return typeof entry === 'string' ? entry : entry?.role;
}

function isPseudoRoleActive(entry, team, self = null, deferResolved = false) {
    if (typeof entry === 'string') return true;
    return evaluatePredicate(entry.when, { team, self, consumer: null, deferResolved });
}

export function getEffectiveRoles(unit) {
    if (unit._activatedRoles) return unit._activatedRoles;
    const roles = [];
    for (const role of ['attack', 'anomaly', 'rupture', 'armorer', 'stun', 'support', 'defense']) {
        if (unit.tags.includes(role)) roles.push(role);
    }
    const pseudoRole = unit.mechanics?.pseudoRole;
    if (Array.isArray(pseudoRole)) {
        for (const entry of pseudoRole) {
            const name = pseudoRoleName(entry);
            if (name && !roles.includes(name)) roles.push(name);
        }
    }
    return roles;
}

function computeActivatedRoles(unit, team, deferResolved = false) {
    const roles = [];
    for (const role of ['attack', 'anomaly', 'rupture', 'armorer', 'stun', 'support', 'defense']) {
        if (unit.tags.includes(role)) roles.push(role);
    }
    const pseudoRole = unit.mechanics?.pseudoRole;
    if (Array.isArray(pseudoRole)) {
        for (const entry of pseudoRole) {
            const name = pseudoRoleName(entry);
            if (!name || roles.includes(name)) continue;
            if (!isPseudoRoleActive(entry, team, unit, deferResolved)) continue;
            roles.push(name);
        }
    }
    return roles;
}

function isDPSByRoles(roles) {
    return roles.some(r => DPS_ROLES.includes(r));
}

function isStunnerByRoles(roles) {
    return roles.includes('stun');
}

function isStunlessUnit(unit) {
    return unit.mechanics?.utility?.stunless === true;
}

export function getElementVariant(unit) {
    const base = getElement(unit);
    return unit.mechanics?.elementalVariant 
        ? base + ':' + unit.mechanics?.elementalVariant 
        : base;
}

function teamHasImplicitDisorders(team) {
    const anomalyAgents = team.filter(u => getEffectiveRoles(u).includes('anomaly'));
    if (anomalyAgents.length < 2) return false;
    // Lumen doesn't open its own anomaly gauge, so it doesn't contribute to elemental
    // diversity for disorder purposes. Only count non-lumen anomaly elements. Filtered on the
    // UNIT rather than the resolved variant string: a variant would read "lumen:x" and slip past
    // an element comparison, and during morph scoring the string is the morph target anyway.
    const elements = anomalyAgents.filter(u => !isNativeLumen(u)).map(u => getElementVariant(u));
    return new Set(elements).size >= 2;
}

// --- Boss Anomaly State helpers ---

function getBossAnomalyState(boss) {
    return boss?.mechanics?.['anomaly:state'] || null;
}

function isVortexBoss(boss) {
    const state = getBossAnomalyState(boss);
    return state === 'wind';
}

function getVortexTierForVariant(variant) {
    return VORTEX_TIERS[variant] ?? VORTEX_DEFAULT_TIER;
}

function getVortexTierForElement(unit, bossAnomaly) {
    const base = getElement(unit);
    if (base === 'wind' && bossAnomaly && bossAnomaly !== 'wind') {
        return getVortexTierForVariant(bossAnomaly);
    }
    //otherwise:
    return getVortexTierForVariant(getElementVariant(unit));
}

// The gauge a unit fills with its own rotation, or null if it fills none — an element-VARIANT
// string, kept as the SINGLE SOURCE OF TRUTH for both what a unit contributes and what it is
// excluded from reacting with. See documentation/concepts/anomaly-reactions.md.
function getOwnGaugeElement(unit) {
    if (isNativeLumen(unit)) return null;
    return getEffectiveRoles(unit).includes('anomaly') ? getElementVariant(unit) : null;
}

// Which elements does this unit put on the enemy's anomaly gauges? Its own gauge element, PLUS
// any `utility["anomaly:<element>"]` proc regardless of role — a proc lands and reacts whether
// or not its owner is an anomaly agent, matching how the anomaly-quantity channel already reads
// this key role-blind. Lumen contributes nothing: Attribute Mutation morphs damage, no gauge.
function getProcElements(unit) {
    const els = new Set();
    if (isNativeLumen(unit)) return els;
    const own = getOwnGaugeElement(unit);
    if (own) els.add(own);
    for (const [key, val] of Object.entries(unit.mechanics?.utility || {})) {
        if (key.startsWith('anomaly:') && procSurplus(unit, key) > 0) els.add(key.slice('anomaly:'.length));
    }
    return els;
}

// A `buffs` key of the proc-damage (`anomaly`) or anomaly-crit (`anomaly-crit`) family, or null.
// `element` is null for the bare key, which covers every element. [BUFF-05] [BUFF-10]
function parseAnomalyBuffKey(key) {
    const base = classifierBase(key);
    if (base !== 'anomaly' && base !== 'anomaly-crit') return null;
    return { element: key === base ? null : key.slice(base.length + 1), crit: base === 'anomaly-crit' };
}

// Does an anomaly buff scoped to `element` (null = every element) cover this proc element?
function anomalyBuffCovers(element, procElement) {
    return element === null || procElement.split(':')[0] === element;
}

// A unit's own crit weight covering its own procs — what they pay themselves outside a vortex. [BUFF-10]
function ownAnomalyCritWeight(unit, team) {
    let total = 0;
    for (const [key, val] of Object.entries(unit.mechanics?.buffs || {})) {
        const parsed = parseAnomalyBuffKey(key);
        if (!parsed?.crit) continue;
        if (![...getProcElements(unit)].some(el => anomalyBuffCovers(parsed.element, el))) continue;
        total += w(resolveConditionalValue(val, { team, self: unit, consumer: null }));
    }
    return total;
}

/**
 * The team's total `buffs["anomaly:<element>"]` weight for one element.
 *
 * Counts the buffer itself, unlike the supplier -> consumer pair loop, which structurally cannot:
 * Jane's buff lands on Jane's own physical procs, and a pair loop that excludes self would never
 * see the largest part of what she does. [BUFF-05]
 */
function teamProcDamageBuff(team, element, self = null) {
    if (!element) return 0;
    const base = element.split(':')[0];
    let total = 0;
    for (const u of team) {
        // A buff landing on its own owner is worth less than one landing on a teammate: the
        // owner's own damage is already priced through AP and proc rate, and this channel
        // exists to value what a unit brings to OTHERS. Jane beside a second physical agent
        // is the case that makes the distinction real. [BUFF-08]
        const share = (self !== null && u === self) ? SELF_PROC_BUFF_SHARE : 1;
        for (const [key, val] of Object.entries(u.mechanics?.buffs || {})) {
            // Both families: a vortex leaves the proc standing, so a crit on it lands. [BUFF-10]
            const parsed = parseAnomalyBuffKey(key);
            if (!parsed || !anomalyBuffCovers(parsed.element, base)) continue;
            // Resolved, not raw: Phoenix's buff is a `{ cases: [...] }` spec and `w()` returns 0
            // for an object, so a raw read would silently drop the whole mechanic here.
            total += share * w(resolveConditionalValue(val, { team, self: u, consumer: null }));
        }
    }
    return total;
}

// Summed `buffs.disorders` on the team; the owner's own counts at the self share. [ANOM-02] [BUFF-08]
function teamDisorderBuff(team, self) {
    let total = 0;
    for (const u of team) {
        const val = u.mechanics?.buffs?.disorders;
        if (val === undefined) continue;
        const share = u === self ? SELF_PROC_BUFF_SHARE : 1;
        total += share * w(resolveConditionalValue(val, { team, self: u, consumer: null }));
    }
    return total;
}

// PROC PERSISTENCE — how much of the time an anomaly proc is actually standing on the target.
//
// A disorder CONSUMES both procs that made it; a vortex leaves them standing. So an ability that
// only fires when a proc is already present — every `damage.abloom` except Velina's expiring
// cyclones — is worth less beside a heavy disorder engine than beside a wind partner.
//
// This is a DISCOUNT, not an anti-synergy, and the floor is what keeps it one. Miyabi and Vivian
// are a superb disorder package even though Vivian's abloom is proc-dependent: her disorder
// value dwarfs her abloom, and nothing here should suggest otherwise.
// A unit's abloom output on this team. `abloom:free` (Velina's expiring cyclones) fires whether
// or not a proc is standing; every other abloom needs one, so it is discounted by persistence.
// Reads `_resolvedDamage` so a conditional abloom resolves for the team it is on. [ANOM-01]
function abloomOutput(unit, team, boss) {
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    let total = 0;
    for (const [key, val] of Object.entries(damage)) {
        if (classifierBase(key) !== 'abloom') continue;
        // A proc-dependent abloom fires when this agent hits a target that already carries a
        // proc, so the rate it puts procs up is part of how often it fires — the same argument
        // the vortex payout makes. `abloom:free` is paced by Velina's cyclones expiring, not by
        // buildup, so it takes neither the discount nor the rate. [ANOM-01]
        total += (key === 'abloom:free')
            ? w(val)
            : w(val) * computeProcPersistence(team, boss);
    }
    return total;
}

const PROC_PERSISTENCE_FLOOR = 0.7;
const PROC_PERSISTENCE_SATURATION = 4;   // disorder supply at which the discount bottoms out

function computeProcPersistence(team, boss) {
    const bossAnomaly = getBossAnomalyState(boss);
    // A wind-anomaly boss re-applies its own gauge constantly and reacts by VORTEX, which
    // preserves procs. Nothing is being cleared.
    if (bossAnomaly === 'wind') return 1;

    const teamElements = new Set();
    for (const u of team) for (const el of getProcElements(u)) teamElements.add(el);
    // A wind partner means the team's reactions are vortexes, which leave procs standing.
    if ([...teamElements].some(el => el.split(':')[0] === 'wind')) return 1;

    // No second element means no reaction at all, so nothing consumes this agent's procs — a
    // solo anomaly carry has PERFECT persistence, which is easy to get backwards.
    const nonWind = [...teamElements].filter(el => el.split(':')[0] !== 'wind');
    if (nonWind.length < 2 && !(bossAnomaly && !teamElements.has(bossAnomaly))) return 1;

    const cadence = Math.min(1, (nonWind.length - 1) / (PROC_PERSISTENCE_SATURATION - 1));
    return 1 - (1 - PROC_PERSISTENCE_FLOOR) * cadence;
}

function computeAnomalyReactions(team, boss) {
    const bossAnomaly = getBossAnomalyState(boss);
    const anomalyAgents = team.filter(u => getEffectiveRoles(u).includes('anomaly'));
    const reactions = new Map();

    // Every element the team lands on the target, pooled once. Reactions are then read off
    // this set rather than off a partner-by-partner scan, so "how many distinct elements
    // disorder with me" becomes answerable — that count is the disorder SUPPLY, and a bare
    // hasDisorder boolean could not express it.
    const teamElements = new Set();
    for (const u of team) for (const el of getProcElements(u)) teamElements.add(el);

    // Vortex events are gated by the WIND agent's cyclones, which is a limited resource the
    // non-wind agents share. A second non-wind element therefore does not add vortex events, it
    // splits them — so a poor vortex element in the pool genuinely dilutes what the wind agent
    // produces. The tier is the MEAN of the distinct non-wind elements the team lands, not the
    // max over them: a max lets the best element hide the worst and triple-counts a shared
    // resource. [VTX-01]
    const windPresent = [...teamElements].some(el => el.split(':')[0] === 'wind');
    const nonWindPool = windPresent
        ? [...teamElements].filter(el => el.split(':')[0] !== 'wind')
        : [];
    const pooledVortexTier = nonWindPool.length
        ? nonWindPool.reduce((sum, el) => sum + getVortexTierForVariant(el), 0) / nonWindPool.length
        : 0;

    for (const unit of anomalyAgents) {
        const baseElement = getElement(unit);
        let vortexTier = 0;
        let ownVortexTier = 0;
        let vortexProcElements = [];
        let isWindEnabler = false;
        const disorderElements = new Set();

        // Lumen agents don't build anomaly gauges via Attribute Mutation — their damage
        // morphs to a teammate's element but does not fill the corresponding anomaly gauge.
        // Therefore lumen units produce no anomaly reactions (no disorder, no vortex).
        if (isNativeLumen(unit)) {
            reactions.set(unit, { vortexTier: 0, ownVortexTier: 0, isWindEnabler: false, vortexProcElements: [], hasDisorder: false, disorderElements });
            continue;
        }

        if (bossAnomaly) {
            // Boss anomaly states are named by BASE element, so this comparison stays base.
            if (baseElement !== bossAnomaly && bossAnomaly !== 'lumen') {
                if (bossAnomaly === 'wind' || baseElement === 'wind') {
                    // No pooling here. A wind-state boss consumes EVERY proc the team applies,
                    // so vortex events scale with proc count rather than with one agent's
                    // cyclones. Nothing is shared, so nothing dilutes.
                    vortexTier = getVortexTierForElement(unit, bossAnomaly);
                    ownVortexTier = vortexTier;
                    vortexProcElements = [getOwnGaugeElement(unit) ?? baseElement];
                } else {
                    disorderElements.add(bossAnomaly);
                }
            }
        } else {
            const element = getOwnGaugeElement(unit);
            let reactsWithWind = false;
            for (const partnerEl of teamElements) {
                // A unit cannot react with the gauge it fills itself.
                if (partnerEl === element) continue;
                const partnerBase = partnerEl.split(':')[0];
                // Same-element pairs do nothing, and that includes wind + wind.
                if (baseElement === 'wind' && partnerBase === 'wind') continue;

                if (baseElement === 'wind' || partnerBase === 'wind') {
                    reactsWithWind = true;
                } else {
                    disorderElements.add(partnerEl);
                }
            }
            if (reactsWithWind) {
                vortexTier = pooledVortexTier;
                isWindEnabler = (baseElement === 'wind');
                // Which element's proc this agent's vortexes consume — its own if it is not the
                // wind agent, otherwise the pool it fires off. Used to find a matching
                // proc-damage buff at payout.
                vortexProcElements = (baseElement === 'wind') ? [...nonWindPool] : [element];
                // A wind agent has no vortex element of its own — its vortexes fire off whatever
                // partner proc is standing, so the pool IS its own tier.
                ownVortexTier = (baseElement === 'wind')
                    ? pooledVortexTier
                    : getVortexTierForVariant(element);
            }
        }

        reactions.set(unit, {
            vortexTier,
            ownVortexTier,
            isWindEnabler,
            vortexProcElements,
            hasDisorder: disorderElements.size > 0,
            disorderElements
        });
    }

    return reactions;
}

function teamHasAnyDisorder(reactions) {
    for (const [, r] of reactions) { if (r.hasDisorder) return true; }
    return false;
}

function teamHasAnyVortex(reactions) {
    for (const [, r] of reactions) { if (r.vortexTier > 0) return true; }
    return false;
}

function teamHasAnyReaction(reactions) {
    return teamHasAnyDisorder(reactions) || teamHasAnyVortex(reactions);
}

function teamHasPolarity(team) {
    return team.some(u => w(u.mechanics?.utility?.disorders) > 0);
}

// How much disorder does the team actually put in front of `unit`? Two sources, ADDED, never
// netted off each other: element cycling (one rung per distinct disordering element, off the
// reaction detector's own set) and solo polarity generation (a teammate's `utility.disorders`,
// no second anomaly agent required). Self excluded, matching the `supplier !== consumer`
// convention. See documentation/concepts/disorder-supply.md and [DISO-01].
// Does anyone supply `element` in PARALLEL with `unit`'s own rotation, rather than competing
// for field time? An off-field agent fills its gauge while the carry attacks, so disorders
// arrive roughly twice as fast (see documentation/concepts/disorder-supply.md). Existential
// over the team, not a property of a pair — one parallel source is enough.
function hasParallelGaugeSource(unit, element, team) {
    for (const u of team) {
        if (u === unit) continue;
        if (!getProcElements(u).has(element)) continue;
        if (!(isOnField(unit) && isOnField(u))) return true;
    }
    return false;
}

function getDisorderSupply(unit, team, reactions) {
    let elements = reactions.get(unit)?.disorderElements;
    if (!reactions.has(unit)) {
        // A consumer that is not itself an anomaly agent has no reaction of its own, but
        // disorders land on the TARGET, so it still benefits from teammates cycling without
        // it — read the richest stream on the team.
        for (const [, r] of reactions) {
            if ((r.disorderElements?.size ?? 0) > (elements?.size ?? 0)) elements = r.disorderElements;
        }
    }
    let supply = 0;
    for (const element of (elements ?? [])) {
        // Per element, the BEST contributor wins: one parallel source is enough to make that
        // element's cycling parallel, even if another teammate supplies it on-field too.
        supply += hasParallelGaugeSource(unit, element, team)
            ? DISORDER_CYCLE_SUPPLY * DISORDER_PARALLEL_MULT
            : DISORDER_CYCLE_SUPPLY;
    }
    for (const u of team) {
        if (u === unit) continue;
        supply += w(u.mechanics?.utility?.disorders);
    }
    return supply;
}

// Disorder supply a CONSUMER can actually convert: full credit up to the need, then strictly
// diminishing but never zero (a capped fight makes huge surplus statistically insignificant,
// never quite worthless). Logarithmic, scaled to the need so the curve joins the linear part
// smoothly with no cliff. Deliberately a DIFFERENT shape from effectiveDisorderWeakSupply below
// — oversupply keeps helping a consumer, the boss-weakness bonus genuinely hard-caps. Do not
// unify them. See documentation/concepts/disorder-supply.md.
//
//   need=3:  E(3)=3.000  E(4)=3.766  E(5)=4.271  E(6)=4.648  E(8)=5.200  E(1000)=12.75
const DISORDER_SURPLUS_SCALE = 0.5;

export function effectiveDisorderSupply(supply, need) {
    if (need <= 0) return 0;
    if (supply <= need) return supply;
    const k = DISORDER_SURPLUS_SCALE * need;
    return need + k * Math.log(1 + (supply - need) / k);
}

// Disorder supply for a boss's `weak: disorders` bonus. Unlike the consumer side this really
// hard-caps at 5 sources: full credit to the reference weight, then a marginal rate falling
// linearly to zero at the cap.
//
//   E(3)=3.00  E(4)=3.75  E(5)=4.00  E(6)=4.00  E(7)=4.00
const DISORDER_WEAK_REF = 3;
const DISORDER_WEAK_CAP = 5;

export function effectiveDisorderWeakSupply(supply) {
    const s = Math.min(supply, DISORDER_WEAK_CAP);
    const width = DISORDER_WEAK_CAP - DISORDER_WEAK_REF;
    if (s <= DISORDER_WEAK_REF || width <= 0) return s;
    const d = s - DISORDER_WEAK_REF;
    return DISORDER_WEAK_REF + d - (d * d) / (2 * width);
}

// Team-wide disorder output, for the boss-weakness channel. Consumer-relative supply is the
// wrong question there — the boss does not care who converts them — so take the richest single
// stream and add the team's total forced-polarity provision on top.
function getTeamDisorderSupply(team, reactions) {
    let bestCycling = 0;
    for (const unit of team) {
        const elements = reactions.get(unit)?.disorderElements;
        if (!elements) continue;
        let cycling = 0;
        for (const element of elements) {
            cycling += hasParallelGaugeSource(unit, element, team)
                ? DISORDER_CYCLE_SUPPLY * DISORDER_PARALLEL_MULT
                : DISORDER_CYCLE_SUPPLY;
        }
        bestCycling = Math.max(bestCycling, cycling);
    }
    let polarity = 0;
    for (const u of team) polarity += w(u.mechanics?.utility?.disorders);
    return bestCycling + polarity;
}

function teamHasDisorderGenerationFromReactions(team, reactions) {
    return teamHasAnyDisorder(reactions) || teamHasPolarity(team);
}

export function hasSubDPSRole(unit) {
    if (unit._activatedRoles) return unit._activatedRoles.includes('subdps');
    const pr = unit.mechanics?.pseudoRole;
    if (!Array.isArray(pr)) return false;
    return pr.some(entry => pseudoRoleName(entry) === 'subdps');
}

// Same-type carries, primary first: by tier, then titled, then S-rank.
function rankSameTypeDPS(sameTypeUnits) {
    return [...sameTypeUnits].sort((a, b) => {
        const ta = scoringTier(a), tb = scoringTier(b);
        if (ta !== tb) return ta - tb;
        if (isTitled(a) !== isTitled(b)) return isTitled(a) ? -1 : 1;
        if (isSRank(a) !== isSRank(b)) return isSRank(a) ? -1 : 1;
        return 0;
    });
}

function isForcedSecondaryDPS(unit, sameTypeUnits) {
    if (sameTypeUnits.length <= 1) return false;
    if (sameTypeUnits.some(hasSubDPSRole)) return false;
    return unit !== rankSameTypeDPS(sameTypeUnits)[0];
}

export function getEffectiveScaling(unit) {
    const roles = getEffectiveRoles(unit);
    const baseline = {};
    if (roles.includes('attack'))  Object.assign(baseline, { cr: 2, cd: 2 });
    if (roles.includes('anomaly')) Object.assign(baseline, { am: 2, ap: 1 });
    if (roles.includes('rupture')) Object.assign(baseline, { sheer: 3, hp: 2, cr: 2, cd: 2 });
    // Armorer: DEF primary, elevated CR (overcritical, useful to 200%), NO cd (fixed crit damage).
    if (roles.includes('armorer')) Object.assign(baseline, { def: 3, cr: 2 });
    if (roles.includes('stun'))    Object.assign(baseline, { daze: 1 });
    if (isDPSByRoles(roles)) {
        const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
        // NO IMPLICIT `ultimates` HERE, DELIBERATELY — a unit must never be given a need it
        // did not declare. See documentation/engine/ultimates-two-channel.md.
        baseline['quick-assists'] = QUICK_ASSIST_VALUE;
        const totalizeWeight = w(damage.totalize);
        if (totalizeWeight > 0) {
            baseline.recovery = totalizeWeight * 2;
        }
    }
    const explicit = unit.mechanics?.scaling || {};
    return { ...baseline, ...explicit };
}

function resolveBaselineWeight(consumer, category) {
    const scaling = consumer.mechanics?.scaling;
    const roles = getEffectiveRoles(consumer);

    switch (category) {
        case 'atk':
            if (scaling?.atk) return w(scaling.atk);
            // How much a raw ATK buff is worth to this consumer, scaled by how much damage it
            // actually deals. `basic` runs 0-3 with a full DPS at 3, so a DPS reads 1 and is
            // unchanged; a stunner reads 0.67, a defence agent 0.33, and a plain support 0.
            // Sunna, who overrides her support baseline to 1, reads 0.33 — she attacks, so ATK
            // on her is worth something, where on Astra it is worth nothing at all.
            return getBasicDamage(consumer) / 3;
        case 'sheer':
            if (scaling?.sheer) return w(scaling.sheer);
            return roles.includes('rupture') ? 3 : 0;
        case 'laceration':
            if (scaling?.laceration) return w(scaling.laceration);
            return roles.includes('armorer') ? 3 : 0;
        case 'pen':
            if (scaling?.pen) return w(scaling.pen);
            // Armorer premium: Laceration lands against normal enemy defense (unlike
            // rupture's Sheer), and with ATK and CD dead, PEN is one of the few levers
            // an armorer has left — so it is worth more to them than to an attacker.
            if (roles.includes('armorer')) return 2;
            return (isDPSByRoles(roles) && !roles.includes('rupture')) ? 1 : 0;
        case 'cr':
            if (scaling?.cr) return w(scaling.cr);
            // Armorer values CR above attackers: the overcritical second check keeps CR
            // useful all the way to 200% (beyond that it's dead, like 100%+ for everyone else).
            if (roles.includes('armorer')) return 3;
            if (roles.includes('attack') || roles.includes('rupture')) return 2;
            if (roles.includes('anomaly')) return 0.3;
            return 0;
        case 'cd':
            if (scaling?.cd) return w(scaling.cd);
            // Armorer crit damage is FIXED — CD is worthless to them (no armorer branch).
            if (roles.includes('attack') || roles.includes('rupture')) return 2;
            if (roles.includes('anomaly')) return ANOMALY_CRIT_DMG_EFFICIENCY;
            return 0;
        case 'def':
            if (scaling?.def) return w(scaling.def);
            return roles.includes('armorer') ? 3 : 0;
        case 'stun-infra':
            if (isStunlessUnit(consumer)) return 0;
            if (roles.includes('attack') || roles.includes('rupture') || roles.includes('armorer')) return 1;
            if (roles.includes('anomaly')) return 0.5;
            if (roles.includes('stun')) {
                const pseudo = consumer.mechanics?.pseudoRole;
                if (Array.isArray(pseudo) && pseudo.some(entry => DPS_ROLES.includes(pseudoRoleName(entry)))) return 0.5;
            }
            return 0;
        case 'defense':
            // Defense shred is a full-value armorer lever, sized with cr/def/laceration
            // rather than with pen. [ARM-01]
            if (roles.includes('armorer')) return 3;
            return ((isDPSByRoles(roles) || isStunnerByRoles(roles)) && !roles.includes('rupture')) ? 1 : 0;
        case 'element':
            return (isDPSByRoles(roles) || isStunnerByRoles(roles)) ? 1 : 0;
        default:
            return 0;
    }
}

function getSupplierDaze(supplier) {
    const daze = supplier.mechanics?.utility?.daze;
    if (daze) return w(daze);
    return getEffectiveRoles(supplier).includes('stun') ? 1 : 0;
}

function getStunInfraWeight(supplier) {
    const buffs = supplier.mechanics?.buffs || {};
    const raw = stunMultiplierWeight(buffs['stun-multiplier']) + getSupplierDaze(supplier);
    if (raw === 0) return 0;
    const isStunRole = getEffectiveRoles(supplier).includes('stun');
    return isStunRole ? raw : raw * 0.5;
}

// A subdps deals DPS-tier damage even when their tag says otherwise - Norma is tagged `stun`
// but hits like a carry, which is exactly what her pseudoRole records. `DPS_ROLES` (and so
// isDPSByRoles) deliberately excludes `subdps` because ultimate provision IS limited to one
// primary carry; burst throughput is not. Local to the burst model on purpose - widening
// DPS_ROLES itself would move every channel in the engine.
function isBurstDPS(roles) {
    return isDPSByRoles(roles) || roles.includes('subdps');
}

function getBurstRoleFactor(roles) {
    if (isBurstDPS(roles)) return BURST_ROLE_FACTOR.dps;
    if (roles.includes('stun')) return BURST_ROLE_FACTOR.stun;
    return BURST_ROLE_FACTOR.support;
}

/**
 * Total burst a unit dumps into one stun window, summed across every instrument it fires, then
 * scaled by role into impact. See the BURST_* tables above.
 *
 * NON-DPS UNITS RETURN 0 UNLESS THEY ANNOTATE AN INSTRUMENT — crediting every support for an
 * ultimate/chain they technically fire would pay a small unearned bonus on every team. The
 * annotation is the statement that this unit's burst is worth noticing (Rina's
 * `ultimate:strong: 2`). Same "never give a unit something it did not declare" rule as the need
 * channel; see documentation/engine/design-premise.md.
 */
// BASIC DAMAGE. A plain baseline of how much damage a unit puts out, independent of any
// special mechanism. It answers one question the rest of the `damage` map cannot: how do we
// know Sunna deals more damage than most supports — more than Astra, who deals none?
//
// Every other key in `damage` names a MECHANISM; `basic` is magnitude, not mechanism, and is
// deliberately NOT part of burst throughput (Sunna's damage accrues off-field, so it must not
// contend for a stun window she never uses). Inherited from role, overridable in units.json:
//
//   3   any DPS role (attack / anomaly / rupture / armorer), or subdps
//   2   stun
//   1   defense
//   0   support
//
// Resolved against EFFECTIVE roles, so it is a property of the unit ON THIS TEAM — Soukaku
// swings from 0 to 3 when Miyabi is present, because she is played as a DPS only then. Max
// across roles, so Caesar (defense-tagged, pseudo-stun) reads 2 rather than 1.
const BASIC_DAMAGE_BY_ROLE = { attack: 3, anomaly: 3, rupture: 3, armorer: 3, subdps: 3, stun: 2, defense: 1, support: 0 };

/**
 * This unit's baseline damage output on this team: 0-3, inherited from role unless the unit
 * declares `mechanics.damage.basic`. See BASIC_DAMAGE_BY_ROLE.
 */
export function getBasicDamage(unit) {
    const declared = (unit._resolvedDamage || unit.mechanics?.damage || {}).basic;
    if (declared !== undefined) return w(declared);
    return getBasicDamageBaseline(unit);
}

/** What this unit's roles alone imply, ignoring any override. */
export function getBasicDamageBaseline(unit) {
    let best = 0;
    for (const role of getEffectiveRoles(unit)) {
        best = Math.max(best, BASIC_DAMAGE_BY_ROLE[role] ?? 0);
    }
    if (hasSubDPSRole(unit)) best = Math.max(best, BASIC_DAMAGE_BY_ROLE.subdps);
    return best;
}

// BASE STATS  (mechanics.stats)
// What a unit's stat line looks like, as opposed to what it NEEDS (`scaling`) or what it hands
// out (`buffs`). Scale is the house 0-3 convention WITH HALF STEPS, like `tier`; a value above 3
// is legal for a unit deliberately off the conventional scale (Remielle's `atk: 4`).
//
// Keyed by CLASS, not by role. A unit's class is the one thing it IS and it never changes; a
// stat line is a property of the unit, not of the team it is on. `subdps` is a ROLE and is
// deliberately absent — being played as a sub-DPS changes how much damage you deal, which is
// why BASIC_DAMAGE_BY_ROLE does have a `subdps` entry, but it does not change your ATK stat.
//
// This is NOT the same question as `damage.basic`, and the two must not be collapsed. Most
// S-rank supports' buffs are computed from their OWN stat line — Yuzuha needs 3000 ATK to hand
// out her full +1200, Remielle 4000 for her +1600 — so `stats.atk` on a support is the ENGINE of
// their buff. `damage.basic` is the separate, very low modifier turning that ATK into damage
// they personally deal. Support reads atk 3 here and basic 0 there, and both are correct.
// Lucia and Zhao are the exception that proves it: their buffs run off HP, so they override ATK
// down and carry `hp: 3`. A future support buffing off a third stat needs the same override.
//
// Half steps must only ever be used ARITHMETICALLY. Several tables in this file are
// integer-INDEXED with no fallback (BURST_ULTIMATE, CHAIN_MAGNITUDE, ...); a 2.5 handed to one
// of those yields undefined and then NaN. Never key a table by a stat value.
const STAT_BASELINE_BY_CLASS = {
    attack:  { atk: 3,   def: 1, hp: 1, cr: 3,   cd: 3,   pen: 0, shred: 0, am: 0, ap: 0 },
    anomaly: { atk: 2,   def: 1, hp: 1, cr: 0.5, cd: 0.5, pen: 0, shred: 0, am: 2, ap: 2 },
    rupture: { atk: 1,   def: 1, hp: 3, cr: 2,   cd: 3,   pen: 0, shred: 0, am: 0, ap: 0 },
    armorer: { atk: 0,   def: 3, hp: 1, cr: 3,   cd: 0,   pen: 0, shred: 0, am: 0, ap: 0 },
    stun:    { atk: 2,   def: 1, hp: 1, cr: 1,   cd: 1,   pen: 0, shred: 0, am: 0, ap: 0 },
    defense: { atk: 2,   def: 2, hp: 2, cr: 0.5, cd: 0.5, pen: 0, shred: 0, am: 0, ap: 0 },
    support: { atk: 3,   def: 1, hp: 1, cr: 0,   cd: 0,   pen: 0, shred: 0, am: 0, ap: 0 },
};

/**
 * This unit's level in one base stat, inherited from its class unless the unit declares
 * `mechanics.stats[key]`. Normally 0-3; higher is legal for an off-scale unit.
 *
 * Read by the anomaly model: `am` and `ap` feed computeEffectiveAP and procRate.
 */
export function getStat(unit, key) {
    const declared = unit.mechanics?.stats?.[key];
    if (declared !== undefined) return w(declared);
    return getStatBaseline(unit, key);
}

/**
 * The single class a unit natively IS, read from its tags. Every unit has exactly one.
 */
export function getNativeClass(unit) {
    for (const tag of unit.tags) {
        if (STAT_BASELINE_BY_CLASS[tag]) return tag;
    }
    return null;
}

/**
 * What this unit's NATIVE class implies for one stat, ignoring any override.
 *
 * Native class only — never a pseudo-role, and never `getEffectiveRoles`. A pseudo-role changes
 * what a unit DOES on a team; it does not restat the unit. Soukaku beside Miyabi is playing an
 * anomaly agent, and her stat line is still a support's.
 *
 * The corollary is that this function takes no team and cannot vary by one, unlike almost
 * everything else in this file. That is the property to protect: a base stat is fixed, and the
 * team-dependent part of a stat lives downstream (a unit's EFFECTIVE Anomaly Proficiency rises
 * with the Mastery its team supplies; its base `ap` does not).
 *
 * A pseudo-role unit is genuinely between its two classes and rarely matches either, so it
 * declares the overrides that matter rather than inheriting an average — Nangong and Soukaku
 * both do.
 */
export function getStatBaseline(unit, key) {
    const cls = getNativeClass(unit);
    if (!cls) {
        warnOnceNoClass(unit);
        return 0;
    }
    return STAT_BASELINE_BY_CLASS[cls][key] ?? 0;
}

// A unit with no class tag reads 0 for every stat, which is silent and wrong. Warn once per
// unit rather than throwing: this sits on the scoring path, which runs tens of thousands of
// times per calibration pass.
const _warnedNoClass = new Set();
function warnOnceNoClass(unit) {
    if (_warnedNoClass.has(unit.name)) return;
    _warnedNoClass.add(unit.name);
    console.warn(`getStatBaseline: ${unit.name} has no class tag, so every base stat reads 0. ` +
        `Expected exactly one of: ${CLASSES.join(', ')}.`);
}

// ANOMALY PROFICIENCY — the damage side of the anomaly stat pair.
//
// Mastery raises the buildup RATE (how fast you reach a proc); Proficiency decides how much
// DAMAGE a proc does. Vortex damage is the element's multiplier times the AP of the agent who
// applied the non-wind proc, so AP is what separates two anomaly agents of the same element.
//
// Some agents convert Mastery into Proficiency — Alice, Promeia and Vivian all declare
// `scaling.am`, which is exactly that statement: "the more Mastery you feed me, the harder my
// procs hit". So their EFFECTIVE proficiency rises with the buildup their team supplies, while
// Miyabi, who declares no `scaling.am`, gains nothing from a buildup buffer. [AP-01]
const BASELINE_ANOMALY_AP = 2;      // the anomaly class's own `ap`, so a stock agent reads 1.0
const AM_TO_AP_MAX = 1.0;           // full conversion is worth one whole step of AP
const AM_FOR_FULL_CONVERSION = 3;   // Mastery at which a converter's conversion is complete

// How much of anomaly-QUANTITY supply is presence versus proficiency.
//
// `scaling.anomaly` is a need for proc COUNT — the docs describe Remielle's as "a high volume of
// teammate procs" — so quantity is the primary term and Proficiency MODULATES it rather than
// replacing it. Hence presence-weighted rather than an even split: a body that procs at all
// contributes, and how hard it procs adjusts that contribution.
//
// WARNING: the Miyabi/Remielle/Vivian rung (rankings RP27, mechanics MS01) passes on well
// under a point at EVERY value of this constant. Do not read a passing RP27 as evidence that
// this number is right — the rung is decided by noise. See
// documentation/notes/known-pitfalls.md for the structural reason.
const ANOMALY_SUPPLY_PRESENCE = 0.65;

// PROC RATE — how fast this unit puts anomaly procs on the target.
//
// Three things mean "more procs land": the unit's own Mastery, the buildup its team buffs, and
// any `utility["anomaly:<element>"]` surplus it brings. They are one quantity from the point of
// view of anything that counts procs.
//
// It MUST saturate. Non-polarity procs are cooldown-gated in game, so buildup buys the first proc
// sooner rather than an unbounded stream of them. HEADROOM is the most an infinitely-fed agent
// procs above a stock one; SCALE is the input at which ~63% of that is taken.
//
// ANCHORED ON A STOCK ANOMALY AGENT, not on zero input: dividing by `procRateRaw(2)` — the
// anomaly class's own `am` baseline — puts the whole roster in roughly 0.84 to 1.13 rather than
// 1.0 to 1.35. A baseline agent reads exactly 1.0, and a low-Mastery agent reads below it, which
// is the honest statement and is symmetric with apFactor already letting Miyabi read 0.50.
// [AP-04]
// Two separate things drive how fast procs land, and they have different shapes.
//
// MASTERY is the unit's own stat and is bounded at 3, so it does not need a saturating curve —
// it needs the right step size. Owner: an agent with high Mastery lands roughly 20% more procs
// than an ordinary one. Geometric in steps, anchored at the anomaly class baseline, gives
// exactly that: am 1.5 -> 0.91, am 2 -> 1.00, am 2.5 -> 1.10, am 3 -> 1.20.
//
// The exponential shape used before could not express this. Forcing a 20% gap between two
// adjacent Mastery steps out of `1 + H(1-exp(-x/S))` needs a headroom of 3.6 to 8, which puts the
// ceiling at 2.1 to 5.1 — far past where frost would clear VORTEX_PRIMARY_MIN.
//
// TEAM BUILDUP BUFFS are the part that stacks without limit, so they keep a saturating curve:
// non-polarity procs are cooldown-gated, and a second buildup buff is worth less than the first.
// [AP-04]
// The consumer weight that "anomaly affinity" used to supply for an ordinary anomaly agent. It
// is a constant now rather than a number read off the consumer's Mastery appetite. Kept OUT of
// MULT.BUILDUP_BUFF on purpose: that constant is shared with BUFF_IMPACT, which is cohesion's
// view of how big the buff is, and doubling it there made a buff that lands on nobody twice as
// expensive to whiff — it cost Nangong/Ye Shunguang/Sunna 99 points. [BUFF-04] [BUFF-07]
const ANOMALY_BUFF_CONSUMER_WEIGHT = 2;

const MASTERY_STEP = 1.2;           // one point of Mastery = 20% more procs
const BASELINE_ANOMALY_AM = 2;      // === STAT_BASELINE_BY_CLASS.anomaly.am
const BUILDUP_HEADROOM = 0.20;      // the most an infinitely-buffed team procs above an unbuffed one
const BUILDUP_SCALE = 2.5;          // buildup supply at which ~63% of that is taken

function buildupRate(supply) {
    return 1 + BUILDUP_HEADROOM * (1 - Math.exp(-Math.max(0, supply) / BUILDUP_SCALE));
}

/** Buildup the team buffs onto this unit. One helper so its two readers cannot drift. */
function teamBuildupSupply(unit, team) {
    let supply = 0;
    for (const mate of team) {
        if (mate === unit) continue;            // a unit does not buff itself
        supply += w(resolveConditionalValue(mate.mechanics?.buffs?.buildup,
            { team, self: mate, consumer: unit }));
    }
    return supply;
}

/** How much of a boss buildup debuff this unit's teammates leave unoffset. [WEAK-03] */
function buildupShortfall(unit, team, debuff) {
    return Math.max(0, debuff - teamBuildupSupply(unit, team));
}

function computeProcInput(unit, team) {
    // Lumen is OFF this curve. Remielle is the only anomaly unit with `am: 0`, and that is not a
    // low value on a scale — it is the statement that she fills no gauge and procs nothing at
    // all. A rate below 1.0 would say she procs slowly, which is a different and wrong claim.
    if (isNativeLumen(unit)) return null;
    let surplus = 0;
    for (const key of Object.keys(unit.mechanics?.utility || {})) {
        if (key.startsWith('anomaly:')) surplus += procSurplus(unit, key);
    }
    return {
        mastery: getStat(unit, 'am'),
        supply: teamBuildupSupply(unit, team) + surplus,
    };
}

/** Proc rate relative to a stock anomaly agent. A baseline agent returns exactly 1.0. */
function procRate(unit) {
    const input = unit._procInput;
    if (!input) return 1;                       // lumen, or not on a scored team
    return Math.pow(MASTERY_STEP, input.mastery - BASELINE_ANOMALY_AM) * buildupRate(input.supply);
}

/**
 * This unit's effective Anomaly Proficiency: its base `ap`, plus whatever its own Mastery
 * converts into Proficiency.
 *
 * BOTH INPUTS BELONG TO THE UNIT. Nobody buffs Anomaly Mastery — it is a base stat, set by how a
 * player builds the agent. Supports buff *buildup*, which is the RATE procs accrue at; that is
 * derived from Mastery but is a different thing, and it is why `buffs.buildup` and `stats.am` are
 * separate keys. Buildup feeds `procRate`, not this.
 *
 * This used to sum the team's `buffs.buildup` as though a teammate were handing over Mastery.
 * That made Promeia's Proficiency depend on who she stood next to, when it depends on how she is
 * built. [AP-01]
 *
 * Reads the RAW `scaling` map on purpose: `getEffectiveScaling` synthesises `{ am: 2, ap: 1 }`
 * for every anomaly agent, so the effective map would hand Miyabi a Mastery appetite she never
 * declared and invert the whole model.
 */
function computeEffectiveAP(unit) {
    const baseAP = getStat(unit, 'ap');
    const appetite = w(unit.mechanics?.scaling?.am ?? 0);
    if (appetite <= 0) return baseAP;
    const mastery = getStat(unit, 'am');
    if (mastery <= 0) return baseAP;
    const conversion = AM_TO_AP_MAX
        * Math.min(1, appetite / 3)
        * Math.min(1, mastery / AM_FOR_FULL_CONVERSION);
    return baseAP + conversion;
}

/**
 * Effective AP expressed relative to a stock anomaly agent, so it multiplies a payout without
 * changing that payout's units. A baseline agent returns exactly 1.0.
 */
function apFactor(unit) {
    const ap = unit._effectiveAP;
    if (ap === undefined) return 1;               // not on a scored team; contribute nothing
    return ap / BASELINE_ANOMALY_AP;
}

/**
 * How hard this unit's anomaly procs hit. Normally that is just its Proficiency — but a unit
 * whose procs are DECLARED to run on crit instead reads its crit line, gated by crit rate.
 *
 * Miyabi is the whole reason this is not simply AP. Her proc damage is ATK times crit damage at
 * effectively 100% crit rate, a far bigger multiplier than an average agent's Proficiency, which
 * is why she is simultaneously the best disorder carry in the game and a poor vortex partner:
 * disorder reads proc damage, vortex reads AP alone. Same underlying fact, opposite conclusions.
 *
 * Declared, never inferred: the discriminator is `scaling.cr` / `scaling.cd`, which is the same
 * declaration the anomaly crit-damage efficiency rule already keys off. [BUFF-02] [AP-02]
 */
function computeProcDamage(unit, effectiveAP) {
    const scaling = unit.mechanics?.scaling;
    const declaresCrit = w(scaling?.cr ?? 0) > 0 || w(scaling?.cd ?? 0) > 0;
    if (!declaresCrit) return effectiveAP;
    const critDriven = getStat(unit, 'cd') * Math.min(1, getStat(unit, 'cr') / 3);
    return Math.max(effectiveAP, critDriven);
}

/**
 * What one anomaly body is worth to a proc-QUANTITY consumer: part presence, part Proficiency.
 * A stock agent returns exactly 1.0. See ANOMALY_SUPPLY_PRESENCE.
 */
function anomalySupplyWeight(unit) {
    return ANOMALY_SUPPLY_PRESENCE + (1 - ANOMALY_SUPPLY_PRESENCE) * apFactor(unit);
}

/** Proc damage relative to a stock anomaly agent. A baseline agent returns exactly 1.0. */
function procDamageFactor(unit) {
    const pd = unit._procDamage;
    if (pd === undefined) return 1;
    return pd / BASELINE_ANOMALY_AP;
}

// The table must cover every class and price every stat. A missing class silently reads 0 for
// the whole unit; a missing stat silently reads 0 for that key. Same class of hole that
// BUFF_IMPACT's load-time assertion exists to catch.
for (const cls of CLASSES) {
    if (!STAT_BASELINE_BY_CLASS[cls]) {
        throw new Error(`STAT_BASELINE_BY_CLASS is missing the class "${cls}".`);
    }
    for (const key of STAT_KEYS) {
        if (STAT_BASELINE_BY_CLASS[cls][key] === undefined) {
            throw new Error(`STAT_BASELINE_BY_CLASS.${cls} is missing a baseline for "${key}".`);
        }
    }
}
for (const cls of Object.keys(STAT_BASELINE_BY_CLASS)) {
    if (!CLASSES.includes(cls)) {
        throw new Error(`STAT_BASELINE_BY_CLASS has "${cls}", which is not a class. ` +
            `Roles such as "subdps" do not carry stat defaults — see constants.js.`);
    }
}

// ARCHETYPE FIT  (mechanics.archetypes)
// A deliberate, documented departure from the mechanics-emergent premise: support fit is
// DECLARED, not derived. Applied as a SEPARATE additive term — must never feed the cohesion
// multiplier, or the same judgement is charged twice. See
// documentation/data-model/declared-archetypes.md.

// A team is built around its PRIMARY carry — a pseudo-DPS agent (Nangong) is never the hub.
// See documentation/data-model/declared-archetypes.md ("How it scores"). [ARCH-02]
export function getPrimaryCarry(team) {
    const carries = team.filter(u => DPS_ROLES.some(r => u.tags.includes(r)));
    if (carries.length === 0) return null;
    return [...carries].sort((a, b) => {
        const ta = scoringTier(a), tb = scoringTier(b);
        if (ta !== tb) return ta - tb;
        if (isTitled(a) !== isTitled(b)) return isTitled(a) ? -1 : 1;
        if (isSRank(a) !== isSRank(b)) return isSRank(a) ? -1 : 1;
        return 0;
    })[0];
}

// The carry's own archetype(s): the DPS role tags it actually carries. Clean on every carry —
// exactly one of attack/anomaly/rupture/armorer in the common case.
function carryArchetypes(carry) {
    return DPS_ROLES.filter(r => carry.tags.includes(r));
}

// MONOSHOCK OVERRIDE: a team built around a quirky attacker that scales off anomaly procs
// belongs on attack's scale for CALIBRATION, not anomaly's, even though `getPrimaryCarry` picks
// by tier. Uses the same definition as the monoshock branch of `classifyTeamStructure`, but on
// raw tags rather than activated roles, so it is self-contained and auditable. [ARCH-03]
function isMonoshockTeam(team) {
    const hasAnomaly = team.some(u => u.tags.includes('anomaly'));
    const hasRupture = team.some(u => u.tags.includes('rupture'));
    if (!hasAnomaly || hasRupture) return false;
    const hasStunOrSupport = team.some(u => u.tags.includes('stun') || u.tags.includes('support'));
    if (!hasStunOrSupport) return false;
    return team.some(u => u.tags.includes('attack') && !!(u.mechanics?.scaling || {}).anomaly);
}

// The team's archetype for CALIBRATION purposes — deliberately separate from `carryArchetypes`
// (which feeds `scoreArchetypeFit` and must keep reading the carry's own tags unmodified), since
// conflating the two would change what a monoshock team's supports are charged for. [ARCH-03]
// The guard below fails loudly if a future data entry carries more than one DPS-role tag,
// rather than silently picking whichever sorts first.
export function getTeamArchetype(team) {
    const carry = getPrimaryCarry(team);
    if (!carry) return null;
    const carryArchs = carryArchetypes(carry);
    if (carryArchs.length === 0) return null;
    if (carryArchs.length > 1) {
        console.warn(`getTeamArchetype: ${carry.name} carries multiple DPS-role tags ` +
            `(${carryArchs.join(', ')}) — this breaks the calibration archetype assumption.`);
    }
    if (carryArchs[0] === 'anomaly' && isMonoshockTeam(team)) return 'attack';
    return carryArchs[0];
}

// An archetype declaration: `rupture`, `rupture:!ice`, `anomaly:ice:frost`, `anomaly:ice:!frost`.
// A variant carry counts as its base element. Anything else throws. [ARCH-06]
const archetypeSpecCache = new Map();
export function parseArchetypeSpec(spec) {
    if (archetypeSpecCache.has(spec)) return archetypeSpecCache.get(spec);
    const parts = typeof spec === 'string' ? spec.split(':') : [];
    const [archetype, elementPart, variantPart] = parts;
    const negated = s => typeof s === 'string' && s.startsWith('!');
    const bare = s => (negated(s) ? s.slice(1) : s);
    const valid = parts.length >= 1 && parts.length <= 3
        && DPS_ROLES.includes(archetype)
        && (elementPart === undefined || ELEMENTS.includes(bare(elementPart)))
        && (variantPart === undefined || (!negated(elementPart) && /^[A-Za-z]+$/.test(bare(variantPart))));
    if (!valid) {
        throw new Error(`Invalid archetype declaration "${spec}": expected archetype, ` +
            `archetype:[!]element, or archetype:element:[!]variant (archetypes: ${DPS_ROLES.join(', ')}).`);
    }
    const parsed = {
        archetype,
        element: elementPart === undefined ? null : bare(elementPart),
        elementNegated: negated(elementPart),
        variant: variantPart === undefined ? null : bare(variantPart),
        variantNegated: negated(variantPart),
    };
    archetypeSpecCache.set(spec, parsed);
    return parsed;
}

// Does this declaration cover a carry playing one of `archs`? Shared with the pull engine so the
// two readers cannot disagree. [ARCH-06]
export function archetypeSpecMatches(spec, archs, carry) {
    const s = parseArchetypeSpec(spec);
    if (!archs.includes(s.archetype)) return false;
    if (s.element !== null && (getElement(carry) === s.element) === s.elementNegated) return false;
    if (s.variant !== null
        && ((carry.mechanics?.elementalVariant ?? null) === s.variant) === s.variantNegated) return false;
    return true;
}

// intended / neutral / avoided, plus the declaration that decided it. `avoid` wins ties (they
// should never overlap in the data, but a mismatch is the more important claim). A unit with no
// annotation is always neutral. Every declaration is parsed, so a malformed one throws even when
// an earlier one already matched.
function archetypeFitDetail(unit, carry) {
    const arch = unit.mechanics?.archetypes;
    const carryArchs = carry ? carryArchetypes(carry) : [];
    if (!arch) return { fit: 'neutral', spec: null };
    const avoid = (arch.avoid || []).filter(spec => parseArchetypeSpec(spec));
    const intended = (arch.intended || []).filter(spec => parseArchetypeSpec(spec));
    if (carryArchs.length === 0) return { fit: 'neutral', spec: null };
    const avoidHit = avoid.find(spec => archetypeSpecMatches(spec, carryArchs, carry));
    if (avoidHit) return { fit: 'avoided', spec: avoidHit };
    const intendedHit = intended.find(spec => archetypeSpecMatches(spec, carryArchs, carry));
    if (intendedHit) return { fit: 'intended', spec: intendedHit };
    // Name a qualified declaration for this archetype that did NOT match, so a neutral verdict
    // from `rupture:!ice` on an ice carry is visible in the trace rather than a mystery.
    const missed = [...avoid, ...intended].find(spec => carryArchs.includes(parseArchetypeSpec(spec).archetype));
    return { fit: 'neutral', spec: null, missed: missed ?? null };
}

function getArchetypeFit(unit, carry) {
    return archetypeFitDetail(unit, carry).fit;
}

// Debug wording for a verdict: the qualified declaration that decided it, or failed to.
function describeArchetypeFit(detail) {
    if (detail.spec && detail.spec.includes(':')) return `${detail.fit} via "${detail.spec}"`;
    if (detail.missed) return `${detail.fit} ("${detail.missed}" does not match)`;
    return detail.fit;
}

// The cohesion ceiling for a unit whose DPS pseudo-role is idle and whose primary carry's
// archetype it does not declare as intended — its base job only, short of its potential. [TWM-03]
const IDLE_PSEUDO_ROLE_CAP = 0.85;

// A non-DPS unit's DPS pseudo-roles that did not activate on this team.
function idleDpsPseudoRoles(unit) {
    if (isDPS(unit)) return [];
    const activated = unit._activatedRoles || [];
    return (unit.mechanics?.pseudoRole || []).map(pseudoRoleName)
        .filter(name => DPS_ROLES.includes(name) && !activated.includes(name));
}

// A unit that plays support infrastructure — the population whose archetype fit we judge, and log
// even when unannotated so a missing annotation is visible rather than silently neutral.
function isSupportLike(unit) {
    return unit.tags.includes('support') || unit.tags.includes('defense') ||
        (unit.mechanics?.pseudoRole || []).some(e => (typeof e === 'string' ? e : e?.role) === 'support');
}

// `intended` is ZERO on purpose: fitting the carry's archetype is the BASELINE a support is
// expected to meet, not a bonus to stack. `avoid` = -40 is calibrated against two live test
// constraints, not a guess. [ARCH-04]
const ARCHETYPE_INTENDED_BONUS = 0;
const ARCHETYPE_AVOID_PENALTY = -40;

// Total archetype adjustment for a team, plus its debug trace. Applied once per support against
// the PRIMARY carry only. Returns 0 (and logs nothing scored) when there is no real carry.
function scoreArchetypeFit(team, debug) {
    const carry = getPrimaryCarry(team);
    if (debug) console.log('\n  ARCHETYPE FIT');
    if (!carry) {
        if (debug) console.log('    no primary carry — skipped');
        return 0;
    }
    const carryArchs = carryArchetypes(carry);
    let total = 0;
    for (const unit of team) {
        if (unit === carry) continue;
        if (!isSupportLike(unit) && !unit.mechanics?.archetypes) continue;
        const detail = archetypeFitDetail(unit, carry);
        let delta = 0;
        if (detail.fit === 'intended') delta = ARCHETYPE_INTENDED_BONUS;
        else if (detail.fit === 'avoided') delta = ARCHETYPE_AVOID_PENALTY;
        total += delta;
        if (debug) {
            const tag = unit.mechanics?.archetypes ? '' : ' (unannotated)';
            const sign = delta > 0 ? `+${delta}` : `${delta}`;
            console.log(`    ${unit.name} → ${carry.name} [${carryArchs.join('/') || 'none'}]: ` +
                `${describeArchetypeFit(detail)}${delta ? ` ${sign}` : ''}${tag}`);
        }
    }
    return total;
}

// BURST WINDOW CONTENTION: some carries need the stun window to THEMSELVES to reach their
// ceiling. `scaling.greedy` measures how much of the window a unit needs — EXECUTION
// DIFFICULTY, not damage size — so the greedy list is not the biggest-burst list. ONLY GREED
// ABOVE 1 CONTENDS. See documentation/data-model/scaling.md ("scaling.greedy").
const GREED_CONTENTION_FLOOR = 1;
// Share of a greedy carry's greed added to a recovery debuff's burst weight. [SCAL-03]
const GREED_RECOVERY_SHARE = 0.67;

// Two DOMINANT carries (scaling.dominant) will not share a team: each wants to be the attack
// carry the team is built around. A heavy team factor, not a disqualification. [SCAL-09]
const DOMINANT_CLASH_FACTOR = 0.6;
function dominantClashFactor(team) {
    return team.filter(u => u.mechanics?.scaling?.dominant === true).length >= 2 ? DOMINANT_CLASH_FACTOR : 1;
}

/** How much of the stun window this unit needs to itself, 0-3. */
function getGreed(unit) {
    return w(unit.mechanics?.scaling?.greedy);
}

/**
 * How much burst window this team is short of, in greed units. Zero unless at least TWO units
 * need the window above the floor; the greediest keeps it, everyone else's greed is squeezed
 * out, so the charge scales with the greed squeezed out (mechanics MS01).
 */
function getBurstContention(team) {
    const greeds = team.map(getGreed).filter(g => g > GREED_CONTENTION_FLOOR);
    if (greeds.length < 2) return 0;
    return greeds.reduce((sum, g) => sum + g, 0) - Math.max(...greeds);
}

/**
 * Can this team's greedy carry actually cash in a longer stun window? Two gates, both about
 * whether the window is real rather than about the carry: no contention (paying the extension
 * bonus while also charging contention double-counted the same claim), and somebody has to
 * open the window (a recovery debuff with no stunner lands once in a fight by accident; this
 * gate withholds only the greedy EXTRA, not the base recovery credit). [SCAL-03]
 */
function canExploitLongWindow(consumer, team) {
    if (getBurstContention(team) > 0) return false;
    return team.some(u => u !== consumer && getEffectiveRoles(u).includes('stun'));
}

export function getMaxBurstWeight(unit) {
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    const roles = getEffectiveRoles(unit);
    const dps = isBurstDPS(roles);
    // A stunner sits between a DPS and a support: their ultimates run slightly under a DPS's
    // and their base ATK lower, for ~75% of an undistinguished DPS like Ellen overall. Norma
    // and Nangong are the exceptions and are correctly excluded here - they reach isBurstDPS
    // through their subdps / pseudo-anomaly roles.
    const tier = dps ? 'base' : (roles.includes('stun') ? 'stun' : 'support');

    const strong = w(damage['ultimate:strong']);
    const weak = w(damage['ultimate:weak']);
    const enhanced = w(damage.enhanced);
    const totalize = w(damage.totalize);
    const luminize = w(damage.luminize);
    const chainMag = w(damage.chain);
    const armorer = roles.includes('armorer');

    // A non-DPS with nothing declared contributes no burst worth pricing.
    if (!dps && !strong && !weak && !enhanced && !totalize && !luminize && !chainMag && !w(damage.maim)) return 0;

    // Ultimate: magnitude first, then frequency. `ultimate:strong` overrides `ultimate:weak`,
    // which is how Pyrois's wind condition lifts his weak-ultimate rung via _resolvedDamage.
    let ultimate;
    if (strong > 0) ultimate = BURST_ULTIMATE[Math.min(4, strong)];
    else if (weak > 0) ultimate = BURST_ULTIMATE.weak;
    else ultimate = BURST_ULTIMATE[tier];
    if (w(damage['ultimate:double']) > 0) ultimate *= 2;

    // Chain attacks exist ONLY inside a stun window, so a stunless carry never gets the
    // opening chain - YSG does not open a window, she only inherits the damage multiplier.
    let chain = 0;
    if (!isStunlessUnit(unit)) {
        const per = chainMag > 0
            ? BURST_CHAIN[Math.min(3, chainMag)]
            : BURST_CHAIN[tier];
        // Teammate chain provision (Astra, Norma) stays OUT of this - it is already priced in
        // the provision channel, and counting it here would pay for it twice.
        chain = per * (1 + w(damage['chain:extra']));
    }

    let sum = ultimate + chain;
    if (enhanced > 0) sum += BURST_ENHANCED[Math.min(4, enhanced)];
    if (totalize > 0) sum += BURST_TOTALIZE[Math.min(3, totalize)];
    if (luminize > 0) sum += BURST_LUMINIZE[Math.min(3, luminize)];
    if (armorer || w(damage.maim) > 0) sum += BURST_MAIM;
    const scar = w(damage.scar);
    if (scar > 0) sum *= 1 + BURST_SCAR_RETURN[Math.min(3, scar)];

    return (sum * getBurstRoleFactor(roles)) / BURST_NORM;
}

/**
 * Value of a free CHAIN ATTACK to this unit, from chain MAGNITUDE alone — the exact analogue
 * of getUltimateMagnitude. Returns 0 for a non-DPS, so a chain provisioner earns no credit for
 * gifting a chain to someone who cannot punish with it.
 */
export function getChainMagnitude(unit) {
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    const annotated = w(damage.chain);
    // An ANNOTATION OVERRIDES THE ROLE DEFAULT, exactly as it does for ultimate magnitude. Only
    // an UNANNOTATED non-DPS is the waste case (gifting Sunna a chain).
    if (annotated === 0 && !isBurstDPS(getEffectiveRoles(unit))) return 0;
    return CHAIN_MAGNITUDE[Math.min(3, annotated)] ?? 1.0;
}

/**
 * Value of a free ultimate to this unit, from ultimate MAGNITUDE alone. Feeds the provision
 * channel; the need channel reads `scaling.ultimates` and nothing else. A weak ultimate
 * (`ultimate:weak` with no `ultimate:strong`) earns a fraction, not zero. [ULT-02]
 */
// An ultimate-damage buff's worth to this unit: a weak ultimate counts a little, a double ultimate twice. [BUFF-13]
function ultimateBuffWorth(unit) {
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    const base = (w(damage['ultimate:strong']) === 0 && w(damage['ultimate:weak']) > 0)
        ? ULT_BUFF_WEAK_WORTH
        : ULT_BUFF_WORTH;
    return base * (w(damage['ultimate:double']) > 0 ? ULT_BUFF_DOUBLE_FACTOR : 1);
}

// How much of an ultimate-damage buff reaches this unit, by the part it plays. [BUFF-13]
function ultimateBuffShare(unit) {
    const roles = getEffectiveRoles(unit);
    if (isDPSByRoles(roles) || hasSubDPSRole(unit)) return 1;
    if (roles.includes('stun')) return 0.85;
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    if (w(damage['ultimate:strong']) >= 2) return 0.5;
    if (w(unit.mechanics?.stats?.atk) > 0 || getBasicDamage(unit) > 0) return 0.35;
    return 0;
}

function getUltimateMagnitude(unit) {
    const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
    const strong = w(damage['ultimate:strong']);
    if (strong === 0 && w(damage['ultimate:weak']) > 0) return WEAK_ULTIMATE_MAGNITUDE;
    return ULTIMATE_MAGNITUDE[Math.min(4, strong)] ?? 1.0;
}

const BUFF_UTIL_FLOOR = 0;

// Every floored share in the scorer reads the same way: `floor + span × x`, x in 0..1.
// The span is passed explicitly because `1 - 0.7` is not `0.3` in floating point.
function floored(x, floor, span = 1 - floor) {
    return floor + span * x;
}
// A buff-carrying DPS's own buff utilization never reads below 65%.
const DPS_BUFF_UTIL_FLOOR = 0.65;
const DPS_BUFF_UTIL_SPAN = 0.35;
// A defining anomaly crit: a support's say in the average, and its reach on a dealer whose procs disorders clear. [COH-05]
const CRIT_SUPPORT_SHARE = 0.5;
const CRIT_DISORDER_REACH = 0.35;
// Cohesion's unmet-needs term: reception floors at 70% of met, weighted 0.25 per need, at most 0.5.
const NEED_RECEPTION_FLOOR = 0.7;
const NEED_RECEPTION_SPAN = 0.3;
const NEED_TERM_WEIGHT_PER_NEED = 0.25;
const NEED_TERM_WEIGHT_MAX = 0.5;
// The diametric cohesion floor: a base plus a share per point of the pair's buff and debuff weight.
const DIAMETRIC_FLOOR_BASE = 0.4;
const DIAMETRIC_FLOOR_PER_WEIGHT = 0.1;
// Cohesion multiplier applied (per key) when a support's directional stat buff whiffs —
// i.e. NO consumer can use it. `sheer` whiffs with no rupture consumer; `cd` whiffs when
// every DPS is an armorer (fixed crit damage) or otherwise crit-damage-agnostic. Until the
// armorer class, CD always landed, so the engine never treated it as missable.
const WHIFF_COHESION_PENALTY = 0.8;
const WHIFF_PENALTY_BUFFS = ['sheer', 'cd'];
// Cohesion multiplier when a DEFINING (weight-3) need-fulfillment provision lands on nobody.
// Softer than WHIFF_COHESION_PENALTY: Dialyn handing free ultimates to a weak-ultimate carry
// has wasted her headline perk, but she is still a fully functional stunner underneath.
const PROVISION_WHIFF_PENALTY = 0.963;
// Armorer damage-lever dependency: CR, Laceration and DEF primary, PEN and defense shred secondary. [ARM-03]
const ARMORER_LEVER_MISS_UTIL = 0.55;
const ARMORER_LEVER_WEIGHT = 0.6;
const ARMORER_SECONDARY_LEVER_FACTOR = 0.75;
// Total lever supply at which the dependency is fully satisfied.
const ARMORER_LEVER_FULL = 3;

// Summed lever supply available to `armorer` from the rest of the team. Conditional values are
// resolved against this armorer as recipient, so Koleda/Roxy's armorer-only Laceration counts.
// Shred and PEN are spent, not levers, for an armorer barred by defense. [SHILL-06]
function getArmorerLeverSupply(armorer, team, boss = null) {
    const defenseSpent = isDefenseBarred(armorer, boss);
    let primary = 0, secondary = 0;
    for (const s of team) {
        if (s === armorer) continue;
        const ctx = { team, self: s, consumer: armorer };
        const buffs = s.mechanics?.buffs;
        primary += Math.max(
            resolveConditionalValue(buffs?.cr, ctx),
            resolveConditionalValue(buffs?.laceration, ctx),
            resolveConditionalValue(buffs?.def, ctx));
        if (defenseSpent) continue;
        secondary += resolveConditionalValue(buffs?.pen, ctx)
            + resolveConditionalValue(s.mechanics?.debuffs?.defense, ctx);
    }
    return primary + secondary * ARMORER_SECONDARY_LEVER_FACTOR;
}
// Undersupply is worse than linear: when a provider supplies less of a need than the
// consumer scales for, the partial credit is further discounted (0.6 → ~30% at half).
const UNDERSUPPLY_FACTOR = 0.6;
// Ultimates price partial supply as a straight FRACTION OF THE NEED MET, not a flat discount —
// squared below because `scalingWeight` already appears once in the need product. See
// documentation/engine/l4-components.md ("Supply gates fulfilment").
const FRACTIONAL_COVERAGE_KEYS = new Set(['ultimates']);

function getBuffRelevance(key, consumer, team = null) {
    const roles = getEffectiveRoles(consumer);
    const element = getElement(consumer);
    const dps = isDPSByRoles(roles);

    // `anomaly:<element>` is a dynamic key family, so it cannot sit in the switch and must never
    // join STAT_BUFF_KEYS — that set is fixed and guarded by a load-time throw, and a dynamic
    // member would land in BUFF_IMPACT as undefined. It buffs damage against a target carrying
    // that anomaly, so it lands on any damage dealer. Whether the TEAM actually lands the
    // element is not visible from here (no team argument), and is checked where it is paid.
    const anomalyBuff = parseAnomalyBuffKey(key);
    if (anomalyBuff?.crit) {
        // A crit lands only on anomaly damage of a covered element; for lumen, its morph target. [BUFF-10]
        if (isNativeLumen(consumer)) {
            if (damageOfClass(consumer, 'luminize') <= 0) return 0;
            return anomalyBuffCovers(anomalyBuff.element, getElement(consumer) ?? '') ? 1 : 0;
        }
        const procs = [...getProcElements(consumer)];
        if (procs.some(el => anomalyBuffCovers(anomalyBuff.element, el))) return 1;
        // A vortex keeps the covered proc standing, so the crit lands on the wind partner's vortexes too. [BUFF-10]
        const teamKeepsCovered = (team ?? []).some(u => u !== consumer
            && [...getProcElements(u)].some(el => el.split(':')[0] !== 'wind' && anomalyBuffCovers(anomalyBuff.element, el)));
        return (procs.some(el => el.split(':')[0] === 'wind') && teamKeepsCovered) ? 1 : 0;
    }
    if (anomalyBuff) {
        return dps ? 1 : 0;
    }

    switch (key) {
        case 'atk': {
            // Scaled by how much damage the consumer actually deals, matching the L4 need
            // weight in resolveBaselineWeight — the two readings of this fact must agree.
            const scale = getBasicDamage(consumer) / 3;
            if (scale <= 0) return 0;
            if (roles.includes('rupture')) return RUPTURE_ATK_EFFICIENCY * scale;
            if (roles.includes('armorer')) return ARMORER_ATK_EFFICIENCY * scale;
            return scale;
        }
        case 'buildup':
            // Lumen procs nothing, so a proc-RATE buff cannot land on it. [BUFF-07]
            if (isNativeLumen(consumer)) return 0;
            return roles.includes('anomaly') ? 1 : 0;
        case 'sheer':
            if (consumer.mechanics?.scaling?.sheer) return 1;
            return roles.includes('rupture') ? 1 : 0;
        case 'laceration':
            if (consumer.mechanics?.scaling?.laceration) return 1;
            return roles.includes('armorer') ? 1 : 0;
        case 'pen':
            return (dps && !roles.includes('rupture')) ? 1 : 0;
        case 'cr':
            if (consumer.mechanics?.scaling?.cr) return 1;
            if (roles.includes('armorer')) return 1;
            if (roles.includes('attack') || roles.includes('rupture')) return 1;
            if (roles.includes('anomaly')) return 0.3;
            return 0;
        case 'cd':
            // Graded by declared scaling: an attacker-tier cd:2 is fully relevant, while a
            // token converter like Claret (cd:1 — she turns a sliver of CD into Laceration)
            // only half-lands, so CD-buffing supports earn proportionally little credit.
            if (consumer.mechanics?.scaling?.cd) return Math.min(1, w(consumer.mechanics.scaling.cd) / 2);
            // Armorers otherwise have FIXED crit damage — CD-buffing supports earn nothing.
            if (roles.includes('attack') || roles.includes('rupture')) return 1;
            if (roles.includes('anomaly')) return ANOMALY_CRIT_DMG_EFFICIENCY;
            return 0;
        case 'def':
            return (consumer.mechanics?.scaling?.def || roles.includes('armorer')) ? 1 : 0;
        case 'stun-multiplier':
            return dps ? 1 : 0;
        case 'dmg':
            return dps ? 1 : 0; // generic damage: never misses on any DPS
        case 'chains':
            return 1;
        case 'ultimates':
            return ultimateBuffShare(consumer);
        case 'abloom':
            if (roles.includes('anomaly')) return 1;
            if (damageOfClass(consumer, 'abloom') > 0) return 1;
            return 0;
        case 'disorders':
            // Polarity disorders are granted, not reacted, so they survive a vortex.
            if (consumer.mechanics?.damage?.polarity || consumer.mechanics?.damage?.disorders) return 1;
            // A wind proc vortexes instead of disordering; lumen procs nothing, so it never disorders. [BUFF-12] [LUM-02]
            if (consumer.tags.includes('wind') || isNativeLumen(consumer)) return 0;
            return roles.includes('anomaly') ? 1 : 0;
        default:
            const dmgVal = consumer.mechanics?.damage?.[key];
            // A token damage tag (weight 1) is a third of a recipient, as L4 prices it. [BUFF-14]
            if (dmgVal) return w(dmgVal) >= 2 ? 1 : 1 / 3;
            if (ELEMENTS.includes(key) && element === key && (dps || roles.includes('stun'))) return 1;
            return 0;
    }
}

/**
 * How much of a unit's damage scales on crit damage, for a crit-damage weakness. Like
 * getBuffRelevance('cd') but uncapped, so a declared `scaling.cd: 3` reads above an attacker.
 * [WEAK-02]
 */
function critDamageExposure(unit) {
    const roles = getEffectiveRoles(unit);
    let exposure;
    if (roles.includes('armorer')) exposure = 0;     // armorer crit damage is fixed
    else if (unit.mechanics?.scaling?.cd) exposure = w(unit.mechanics.scaling.cd) / 2;
    else if (roles.includes('attack') || roles.includes('rupture')) exposure = 1;
    else if (roles.includes('anomaly')) exposure = ANOMALY_CRIT_DMG_EFFICIENCY;
    else if (roles.includes('stun')) exposure = STUN_CRIT_EXPOSURE;
    else exposure = 0;
    exposure += w(unit._resolvedSelfBuffs?.cd) * SELF_CD_EXPOSURE;
    return hasSubDPSRole(unit) ? exposure * CD_WEAK_SUBDPS_SHARE : exposure;
}

function getDebuffRelevance(key, consumer) {
    const roles = getEffectiveRoles(consumer);
    const element = getElement(consumer);
    const dps = isDPSByRoles(roles);

    switch (key) {
        case 'defense':
            return ((dps || roles.includes('stun')) && !roles.includes('rupture')) ? 1 : 0;
        case 'recovery':
            return (dps && !isStunlessUnit(consumer)) ? 1 : 0;
        case 'dmg':
            return dps ? 1 : 0; // generic damage debuff: never misses on any DPS
        default:
            if (ELEMENTS.includes(key) && element === key && (dps || roles.includes('stun'))) return 1;
            return 0;
    }
}

const STAT_BUFF_KEYS = new Set(['atk', 'buildup', 'sheer', 'laceration', 'pen', 'cr', 'cd', 'stun-multiplier', ...ELEMENTS]);

// How much damage one point of each buff is worth, sourced from MULT so L4 and cohesion cannot
// disagree about a buff's price again. [BUFF-04] Every key in STAT_BUFF_KEYS must appear; the
// assertion below fails loudly at load if one is added without a price.
const BUFF_IMPACT = {
    atk: MULT.ATK_BUFF,
    cr: MULT.CR_BUFF,
    cd: MULT.CD_BUFF,
    sheer: MULT.SHEER_BUFF,
    laceration: MULT.LACERATION_BUFF,
    buildup: MULT.BUILDUP_BUFF,
    pen: MULT.PEN_BUFF,
    'stun-multiplier': MULT.STUN_MULT_BUFF,
    // Elements were already reaching MULT.ELEMENT_BUFF through the old fallthrough, so they
    // are unchanged — but listed, so a change to ELEMENT_BUFF cannot silently desync them.
    ...Object.fromEntries(ELEMENTS.map(e => [e, MULT.ELEMENT_BUFF])),
};

// Debuffs are priced the same way, from the same source — a defence shred and a recovery
// debuff are damage amplifiers exactly as an ATK buff is.
const DEBUFF_IMPACT = {
    defense: MULT.DEFENSE_DEBUFF,
    recovery: MULT.RECOVERY_DEBUFF,
    dmg: MULT.DMG_DEBUFF,
    ...Object.fromEntries(ELEMENTS.map(e => [e, MULT.ELEMENT_DEBUFF])),
};

// Cohesion asks what FRACTION of a support's kit is landing, so only the RELATIVE size of
// these values matters. Divided by MULT.ELEMENT_BUFF so a buff worth 2 keeps its existing
// weight and everything else moves relative to it.
const IMPACT_UNIT = MULT.ELEMENT_BUFF;

// Delivery is priced at the square root of the L4 coefficient, anchored at IMPACT_UNIT. [COH-03]
function scaleImpact(raw) {
    return Math.sqrt(raw / IMPACT_UNIT);
}

/** How much one point of this buff is worth, relative to a buff of average impact. */
function buffImpact(key) {
    // The `anomaly` family is a DYNAMIC key set (`anomaly`, `anomaly:fire`, ...), so it cannot go
    // in BUFF_IMPACT — that table is fixed and guarded by a load-time throw over STAT_BUFF_KEYS.
    // Without this branch the whole family falls through to IMPACT_UNIT and cohesion prices a
    // flagship proc-damage buff below what L4 pays for it.
    if (parseAnomalyBuffKey(key)) return scaleImpact(MULT.ANOMALY_ELEMENT_BUFF);
    return scaleImpact(BUFF_IMPACT[key] ?? IMPACT_UNIT);
}

/** How much one point of this debuff is worth, relative to a buff of average impact. */
function debuffImpact(key) {
    return scaleImpact(DEBUFF_IMPACT[key] ?? IMPACT_UNIT);
}

// Provisions, priced from what L4 actually pays for them. Only ultimates and chains have a real
// provision channel to read a price from; every other provision is deliberately left at 1, paid
// only through the need channel which fires for the rare consumer who declares one. See
// documentation/data-model/utility.md.
const PROVISION_IMPACT = {
    ultimates: MULT.ULTIMATES_PROVISION,
    chains: MULT.CHAINS_PROVISION,
};

// Defensive provisions are EXEMPT from the delivery measure — negligible next to a damage buff,
// and pricing them would let one masquerade as a support's flagship. See
// documentation/data-model/utility.md. (`shields` and `heal:*` are already outside
// NEED_FULFILLMENT_KEYS and never reached here.)
const DEFENSIVE_PROVISIONS = new Set(['veils', 'interrupt-resistance']);

// RARITY IS NOT IMPORTANCE: ATK is the baseline every support is paid for, not what
// discriminates between two supports, so a baseline buff landing answers "is this support
// doing their job?" even when it is not the unit's largest offering. `sheer` is the
// rupture-side equivalent. See documentation/data-model/buffs-and-debuffs.md ("Baseline
// buffs, and why rarity is not importance"). Weight 3 is the bar in both directions — Pan
// Yinhu's `sheer: 2` is a token amount and does not qualify.
const BASELINE_BUFF_KEYS = new Set(['atk', 'sheer']);
const BASELINE_BUFF_MIN_WEIGHT = 3;

const FLAGSHIP_BAND = 0.6;

// How much of a buff has to actually reach a consumer for it to count as having landed.
// Half: a buff arriving at RUPTURE_ATK_EFFICIENCY (0.33) has not found a home, it has been
// tolerated. A buff reaching only non-DPS teammates, at the 0.5 discount, still counts.
const FLAGSHIP_LAND_THRESHOLD = 0.5;

// What a unit is worth when the thing that DEFINES it lands on nobody. Lucia without her
// sheer buff is not a diminished T0, she is a worse Koleda; Yuzuha on a rupture team is not a
// slightly-off anomaly support, she is a wasted slot. Set low on purpose — this is where
// opportunity cost bites.
const FLAGSHIP_MISS_PENALTY = 0.4;

// Damage-weighted delivery at which a support is contributing a full complement, i.e. the
// point where utilization saturates at 1.0. Derived from the roster — see the note in
// computeBuffUtilization.
const DELIVERY_REFERENCE = 4.5;

/** How much one point of this provision is worth, relative to a buff of average impact. */
function provisionImpact(key) {
    return scaleImpact(PROVISION_IMPACT[key] ?? IMPACT_UNIT);
}

for (const key of STAT_BUFF_KEYS) {
    if (BUFF_IMPACT[key] === undefined) {
        throw new Error(`BUFF_IMPACT is missing a damage value for stat buff "${key}". ` +
            `Add it from MULT rather than letting cohesion price it by accident.`);
    }
}

// `vortex` is a contextual situational bonus rather than a designed part of a kit, and its
// positive signal is already paid in L4 baseline affinity. It stays out of cohesion. `dmg`
// used to be excluded alongside it, and no longer is. See
// documentation/data-model/buffs-and-debuffs.md ("`dmg` used to be excluded and no longer is").
const COHESION_EXCLUDED_BUFFS = new Set(['vortex']);

// A `{ cases }` spec resolves against the team (Cissia: 0 as the only attacker).
function getScalingBuffs(unit, team) {
    const explicit = unit.mechanics?.scaling?.buffs;
    if (explicit !== undefined) return resolveConditionalValue(explicit, { team, self: unit, consumer: null });
    if (unit.tags.includes('support') || unit.tags.includes('defense')) return 3;
    if (unit.tags.includes('stun')) return 2;
    return 0;
}

/**
 * Decide which of a supplier's element buffs are charged against its cohesion — a MENU, not
 * separate offerings. See [COH-02] above computeBuffUtilization's element-menu settlement.
 *
 * Exported so the rule can be asserted directly, since it cannot be observed through a team's
 * score alone.
 *
 * @param {Array<[string, number]>} elementMenu - [elementKey, weight] pairs, weight >= 2
 * @param {Object[]} consumers - the supplier's teammates
 * @returns {Array<{key: string, bw: number, rel: number}>} the arms to charge
 */
export function chargeableElementArms(elementMenu, consumers) {
    const hasDPS = consumers.some(c => isDPS(c));
    const arms = elementMenu.map(([key, bw]) => {
        let dpsRelevance = 0;
        let otherRelevance = 0;
        for (const consumer of consumers) {
            const rel = getBuffRelevance(key, consumer);
            if (isDPS(consumer)) dpsRelevance = Math.max(dpsRelevance, rel);
            else otherRelevance = Math.max(otherRelevance, rel);
        }
        // `dpsRel` is the arm's reach to an actual DAMAGE DEALER, no half-credit — the flagship
        // test needs it, since buffing the ice STUNNER's element is not buffing the carry's.
        return { key, bw, rel: Math.max(dpsRelevance, otherRelevance * (hasDPS ? 0.5 : 1.0)), dpsRel: dpsRelevance };
    });
    const live = arms.filter(a => a.rel > 0);
    if (live.length > 0) return live;
    return [arms.reduce((biggest, a) => (a.bw > biggest.bw ? a : biggest))];
}

/**
 * What a quick-assist provision is worth to a team's cohesion — charged and credited alike,
 * since it is a small benefit that ALWAYS lands. See documentation/data-model/utility.md.
 *
 * @param {number} uv - the provider's annotated `utility['quick-assists']` weight
 * @param {Object[]} consumers - the provider's teammates
 * @returns {number} weight to charge, which is also the weight to credit
 */
export function quickAssistCohesionWeight(uv, consumers) {
    // The floor is the standard bonus everyone takes. A consumer who declares a real need is
    // worth more, and the provider must still be credited for it — which the old
    // declared-need lookup got right and which must not be lost.
    let landed = QUICK_ASSIST_VALUE;
    for (const consumer of consumers) {
        landed = Math.max(landed, Math.min(1, w(getEffectiveScaling(consumer)['quick-assists'])));
    }
    return uv * landed;
}

/**
 * The cohesion measure for one supplier on one team, with its parts exposed.
 *
 *   delivered       damage-weighted contribution that actually arrived (no denominator)
 *   flagship        magnitude of this unit's largest single offering
 *   flagshipLanded  did that offering, or one within FLAGSHIP_BAND of it, find a target
 *   util            what computeBuffUtilization returns
 *
 * Exported so the model can be asserted directly and so DELIVERY_REFERENCE can be derived
 * from the roster rather than guessed.
 */
export function cohesionBreakdown(supplier, team) {
    const out = {};
    out.util = computeBuffUtilization(supplier, team, out);
    return out;
}

// How much of a defining anomaly crit the team uses, 0 to 1. [COH-05] [BUFF-10]
function anomalyCritReach(key, consumers, team) {
    const procsCleared = computeProcPersistence(team, null) < 1;
    let reached = 0;
    let total = 0;
    for (const consumer of consumers) {
        const dealer = isDPS(consumer) || hasSubDPSRole(consumer);
        const share = dealer ? 1 : CRIT_SUPPORT_SHARE;
        const cut = dealer && procsCleared && !isNativeLumen(consumer) ? CRIT_DISORDER_REACH : 1;
        reached += share * cut * getBuffRelevance(key, consumer, team);
        total += share;
    }
    return total > 0 ? reached / total : 0;
}

function computeBuffUtilization(supplier, team, out = null) {
    const scalingBuffs = getScalingBuffs(supplier, team);
    if (scalingBuffs === 0) return 1.0;

    const consumers = team.filter(t => t !== supplier);
    const nConsumers = consumers.length;

    // A unit that is PLAYING support is judged as one, even when it also carries a DPS tag —
    // Remielle is tagged anomaly but is the support slot on a triple-anomaly team. isSupport()
    // reads ACTIVATED roles, so a conditional support pseudo-role only counts when its predicate
    // holds (Cissia routes here only on a team with Seed). Affects Remielle, Orphie, and
    // Cissia-with-Seed. [COH-01]
    if (isDPS(supplier) && !isSupport(supplier)) {
        const buffs = resolveMapForUtil(supplier.mechanics?.buffs, supplier, team);
        const debuffs = resolveMapForUtil(supplier.mechanics?.debuffs, supplier, team);
        // vortex is a contextual situational bonus, not a must-use designed mechanic.
        // Exclude it from cohesion evaluation; the positive signal comes from L4 baseline affinity.
        const GENERIC_DPS_BUFFS = new Set(['atk', 'cr', 'cd', 'pen', 'stun-multiplier', 'vortex', 'dmg']);
        const evaluatableBuffs = Object.entries(buffs).filter(
            ([key, value]) => !GENERIC_DPS_BUFFS.has(key) && w(value) >= 2
        );
        const evaluatableDebuffs = Object.entries(debuffs).filter(
            ([key, value]) => !COHESION_EXCLUDED_BUFFS.has(key) && w(value) >= 2
        );
        if (evaluatableBuffs.length === 0 && evaluatableDebuffs.length === 0) return 1.0;
        let totalWeight = 0;
        let effectiveWeight = 0;
        for (const [key, value] of evaluatableBuffs) {
            const bw = w(value) * buffImpact(key);
            totalWeight += bw;
            // Defining (3): every teammate must use it, support slot included. Below that: did any damage dealer? [COH-05]
            let relevance = 0;
            if (scalingBuffs >= 3 && parseAnomalyBuffKey(key)?.crit) {
                relevance = anomalyCritReach(key, consumers, team);
            } else if (scalingBuffs >= 3) {
                for (const consumer of consumers) relevance += getBuffRelevance(key, consumer, team);
                relevance = nConsumers > 0 ? relevance / nConsumers : 0;
            } else {
                for (const consumer of consumers) {
                    if (isDPS(consumer) || hasSubDPSRole(consumer)) {
                        relevance = Math.max(relevance, getBuffRelevance(key, consumer, team));
                    }
                }
            }
            effectiveWeight += bw * relevance;
        }
        for (const [key, value] of evaluatableDebuffs) {
            const dw = w(value) * debuffImpact(key);
            totalWeight += dw;
            let maxRelevance = 0;
            for (const consumer of consumers) {
                if (isDPS(consumer) || hasSubDPSRole(consumer)) {
                    maxRelevance = Math.max(maxRelevance, getDebuffRelevance(key, consumer));
                }
            }
            effectiveWeight += dw * maxRelevance;
        }
        if (totalWeight === 0) return 1.0;
        const rawUtil = effectiveWeight / totalWeight;
        const baseUtil = floored(rawUtil, DPS_BUFF_UTIL_FLOOR, DPS_BUFF_UTIL_SPAN);
        return 1 - (1 - baseUtil) * (scalingBuffs / 3);
    }

    const buffs = resolveMapForUtil(supplier.mechanics?.buffs, supplier, team);
    const debuffs = resolveMapForUtil(supplier.mechanics?.debuffs, supplier, team);
    const utility = resolveMapForUtil(supplier.mechanics?.utility, supplier, team);
    let totalWeight = 0;
    let effectiveWeight = 0;
    // Every distinct thing this unit offers, as {magnitude, landed}. Used ONLY for the
    // flagship test — how much arrived is `effectiveWeight`.
    const offerings = [];
    // `declared` marks an offering the unit is BUILT around — see the flagship test below.
    // `relevance` is what actually arrived; `achievable` is what COULD have arrived on this team
    // — the same relevance before any CONDITIONAL GATE (Remielle's ATK curve). They are equal for
    // every offering except a gated one, and the gap between the two is the only thing `fit`
    // charges. See the fit computation for why.
    const offer = (magnitude, relevance, declared = false, baseline = false, achievable, dpsRel) => {
        if (magnitude > 0) offerings.push({
            magnitude, relevance, declared, baseline,
            achievable: achievable === undefined ? relevance : achievable,
            // Reach to an actual DAMAGE DEALER, with NO half-credit for a non-carry teammate. Only
            // the flagship test consults it: a buff that "lands" on the stunner is not this support
            // doing its job for the carry. Defaults to `relevance` for offerings with no separate
            // carry reach (provisions, quick assists).
            dpsRel: dpsRel === undefined ? relevance : dpsRel,
        });
    };
    let coreWeight = 0;
    let coreEffective = 0;
    let coreImpact = 0;

    // Element buffs are a MENU, not separate offerings. Lighter carries fire AND ice so that
    // one of them matches whatever the team runs; charging him for the arm with no target
    // penalises the exact thing that makes him flexible. They are collected here and settled
    // together below, after the ordinary buffs.
    const elementMenu = [];

    // A team-scoped conditional that has not been unlocked is a MISS, not a smaller offering —
    // measure the buff at its FULL size and treat the shortfall as relevance that never arrived.
    // Team-scoped only: a recipient-scoped conditional is already routed to its best consumer by
    // `resolveMapForUtil` and is a buff correctly aimed elsewhere, not a shortfall. [COH-01]
    const conditionalReach = {};
    for (const [key, spec] of Object.entries(supplier.mechanics?.buffs ?? {})) {
        if (!isTeamScopedConditional(spec)) continue;
        // An `optional` conditional is measured at what it RESOLVED to, not at its maximum, so a
        // team that cannot trigger it does not read it as a buff that failed to land. Without
        // this the unmet buff becomes the unit's flagship offering and misses, which costs far
        // more than the penalty the flag already waives. [PRED-01]
        if (spec.optional === true) continue;
        const full = maxConditionalValue(spec);
        if (full <= 0) continue;
        conditionalReach[key] = { full, ratio: Math.min(1, w(buffs[key]) / full) };
    }

    for (const [key, value] of Object.entries(buffs)) {
        if (COHESION_EXCLUDED_BUFFS.has(key)) continue; // dmg/vortex: flat L4 only, not cohesion
        const reach = conditionalReach[key];
        const bw = reach ? reach.full : w(value);
        // How much of a locked conditional actually reaches the team. 1 for everything else.
        const reachFactor = reach ? reach.ratio : 1;
        if (bw <= 0) continue;
        // Weight-1 element buffs (Nicole's ether) stay on the auto-credit path below, which
        // never consults relevance — routing them through the menu would change a unit this
        // phase is not about.
        if (bw >= 2 && ELEMENTS.includes(key) && !reach) {
            elementMenu.push([key, bw]);
            continue;
        }
        // Weighted by how much damage this buff is actually worth, not by its annotation
        // weight. Wasting a point of sheer (4.5) costs far more than wasting a point of ATK
        // (0.35), which is the whole of the Lucia/YSG case: her defining buff is a rupture
        // stat and YSG is an attack unit, so she is the wrong tool for the job even though
        // her annotation weights look respectable.
        const impact = buffImpact(key);
        totalWeight += bw * impact;
        if (bw < 2) {
            effectiveWeight += bw * impact * reachFactor;
            // Auto-credited, so conversion is full (1); only the gate limits delivery. achievable
            // is 1, delivered is reachFactor — the gap is the gated shortfall.
            offer(bw * impact, reachFactor, !!reach, false, 1);
            continue;
        }

        // "Did this buff find a user?" — a MAX over the team, never an average (a buff landing
        // only on a non-carry is still worth half, via the DPS/other split below). See
        // documentation/data-model/buffs-and-debuffs.md ("Relevance is combined ... as a MAX").
        let dpsRelevance = 0;
        let otherRelevance = 0;
        for (const consumer of consumers) {
            const rel = getBuffRelevance(key, consumer, team);
            if (isDPS(consumer)) dpsRelevance = Math.max(dpsRelevance, rel);
            else otherRelevance = Math.max(otherRelevance, rel);
        }
        const hasDPS = consumers.some(c => isDPS(c));
        // conversionRel = how well this buff converts on this carry (the Fiona/screwdriver
        // question, no gate). maxRelevance = that, gated. achievable is conversionRel, delivered
        // is maxRelevance, so a partly-CONVERTING buff (Astra's cd at 0.30 on anomaly) contributes
        // equally to both sums and does not drag fit, while a partly-GATED buff still does.
        const conversionRel = Math.max(dpsRelevance, otherRelevance * (hasDPS ? 0.5 : 1.0));
        const maxRelevance = conversionRel * reachFactor;
        effectiveWeight += bw * impact * maxRelevance;
        offer(bw * impact, maxRelevance, !!reach,
              BASELINE_BUFF_KEYS.has(key) && bw >= BASELINE_BUFF_MIN_WEIGHT, conversionRel,
              dpsRelevance * reachFactor);
        // Only the stat keys feed the "core" accumulators; that distinction is about which buffs
        // constitute a support's central stat package, not about how relevance is measured.
        if (STAT_BUFF_KEYS.has(key)) {
            coreWeight += bw;
            coreEffective += bw * maxRelevance;
            coreImpact += bw * maxRelevance * BUFF_IMPACT[key];
        }
    }

    // Settle the element menu: charge only the arms that LAND, crediting each in full; if NONE
    // land, the largest is charged as dead weight. For a single-element-buff unit this is
    // identical to charging it directly (Soukaku's lone ice buff still takes its hit). Lighter
    // is the only unit with more than one element buff, so he is the only one this can move.
    // [COH-02]
    if (elementMenu.length > 0) {
        for (const arm of chargeableElementArms(elementMenu, consumers)) {
            const armImpact = buffImpact(arm.key);
            totalWeight += arm.bw * armImpact;
            effectiveWeight += arm.bw * armImpact * arm.rel;
            offer(arm.bw * armImpact, arm.rel, false, false, undefined, arm.dpsRel);
            coreWeight += arm.bw;
            coreEffective += arm.bw * arm.rel;
            coreImpact += arm.bw * arm.rel * BUFF_IMPACT[arm.key];
        }
    }

    for (const [key, value] of Object.entries(debuffs)) {
        if (COHESION_EXCLUDED_BUFFS.has(key)) continue; // dmg: flat L4 only, not cohesion
        const dw = w(value);
        if (dw <= 0) continue;
        const impact = debuffImpact(key);
        totalWeight += dw * impact;
        if (dw < 2) {
            effectiveWeight += dw * impact;
            offer(dw * impact, 1);
            continue;
        }
        let maxRelevance = 0;
        for (const consumer of consumers) {
            maxRelevance = Math.max(maxRelevance, getDebuffRelevance(key, consumer));
        }
        effectiveWeight += dw * impact * maxRelevance;
        offer(dw * impact, maxRelevance);
    }

    if (!isDPS(supplier)) {
        for (const key of NEED_FULFILLMENT_KEYS) {
            const uv = w(utility[key]);
            if (uv <= 0) continue;

            // Quick assists are a SMALL benefit that ALWAYS lands — charge the SIZE, not the
            // declared need, or offering one reads as a phantom shortfall. See
            // documentation/data-model/utility.md.
            if (key === 'quick-assists') {
                const qw = quickAssistCohesionWeight(uv, consumers);
                totalWeight += qw;
                effectiveWeight += qw;
                offer(qw, 1);
                continue;
            }

            if (DEFENSIVE_PROVISIONS.has(key)) continue;
            const impact = provisionImpact(key);
            totalWeight += uv * impact;
            let maxRelevance = 0;
            for (const consumer of consumers) {
                // `ultimates` and `chains` are paid through the PROVISION channel, which lands on
                // any carry who can use one at all, not only on units that declare the matching
                // `scaling` need (which already earn extra through the L4 need channel). See
                // documentation/data-model/utility.md and
                // documentation/engine/deliberately-unmodeled.md (relayed provision, e.g.
                // Dialyn -> Astra -> Sigrid).
                const rel = key === 'ultimates'
                    ? (isDPS(consumer) && !hasSubDPSRole(consumer) ? Math.min(1, getUltimateMagnitude(consumer)) : 0)
                    : key === 'chains'
                    ? (isDPS(consumer) && !hasSubDPSRole(consumer) ? 1 : 0)
                    : Math.min(1, w(getEffectiveScaling(consumer)[key]));
                maxRelevance = Math.max(maxRelevance, rel);
            }
            effectiveWeight += uv * impact * maxRelevance;
            offer(uv * impact, maxRelevance);
        }
    }

    // Daze: a stunner gets a flat 3 for opening the window, plus whatever daze it annotates. A
    // NON-stunner who annotates daze (Sunna) gets only the annotated part.
    if (!isDPS(supplier)) {
        const opensWindow = isStun(supplier);
        const dazeContribution = (opensWindow ? 3 : 0) + w(utility.daze);
        if (dazeContribution > 0) {
            const hasBeneficiary = consumers.some(c => isDPS(c) && !isStunlessUnit(c));
            // A stunless carry does not make the stunner a bad fit — that is the carry's
            // property, not the stunner's mismatch. See documentation/notes/adjudications.md
            // ("Qingyi on YSG/Sunna").
            const noOneCanUseStuns = consumers.some(isDPS)
                && consumers.filter(isDPS).every(isStunlessUnit);
            if (!noOneCanUseStuns) {
                totalWeight += dazeContribution;
                effectiveWeight += dazeContribution * (hasBeneficiary ? 1 : 0);
                offer(dazeContribution, hasBeneficiary ? 1 : 0);
            }
        }
    }

    if (totalWeight === 0) return 0.0;

    // Cohesion asks ONE question — IS THIS UNIT DOING ITS JOB ON THIS TEAM? — not "what fraction
    // of your kit was wasted". `fit` is the kit this team can use, how much of it is actually
    // arriving; `flagship` (below) is whether the thing that DEFINES this unit found a home. A
    // plain fraction answers neither and always rewards deleting a mismatched buff. `fit` is
    // measured against what was ACHIEVABLE, not what was brought, so a partly-CONVERTING buff
    // (Aria's crit damage) is not charged for its ceiling while a partly-GATED one (Remielle's
    // ATK) still is. See documentation/notes/known-pitfalls.md ("The Fiona and Marissa cases").
    const chargedAchievable = offerings.reduce((sum, o) => sum + o.magnitude * o.achievable, 0);
    const chargedDelivered = offerings.reduce((sum, o) => sum + o.magnitude * o.relevance, 0);
    const fit = chargedAchievable > 0 ? chargedDelivered / chargedAchievable : 1;

    // A flagship has to SUBSTANTIALLY land, not merely be nonzero (strictly above
    // FLAGSHIP_LAND_THRESHOLD). A DECLARED offering (a team-scoped conditional, e.g. Remielle's
    // gated ATK) overrides the size test entirely — the designer is saying "this unit is built
    // around this" — since a cheaply-priced stat like ATK would otherwise look like a small
    // offering next to a flashier buff. See documentation/data-model/buffs-and-debuffs.md
    // ("Baseline buffs" and "Two things the flagship test requires").
    const declaredOfferings = offerings.filter(o => o.declared);
    const flagship = offerings.reduce((m, o) => Math.max(m, o.magnitude), 0);
    // Otherwise the flagship has landed if EITHER the unit's baseline buff landed (see
    // BASELINE_BUFF_KEYS) OR something within the damage-weighted band did — a dead second arm
    // (Soukaku's ice with no ice consumer) is the Fiona case and is not punished on its own.
    // BOTH clauses require reaching an actual DAMAGE DEALER (dpsRel): a support's strongest
    // relationship can be with the STUNNER rather than the carry, and that is not the support
    // fitting the team.
    const baselineLanded = offerings.some(
        o => o.baseline && o.dpsRel >= FLAGSHIP_LAND_THRESHOLD);
    const flagshipLanded = declaredOfferings.length > 0
        ? declaredOfferings.every(o => o.relevance > FLAGSHIP_LAND_THRESHOLD)
        : (baselineLanded || flagship === 0 || offerings.some(
            o => o.magnitude >= FLAGSHIP_BAND * flagship && o.dpsRel >= FLAGSHIP_LAND_THRESHOLD));

    let baseUtil = fit;
    if (!flagshipLanded) baseUtil *= FLAGSHIP_MISS_PENALTY;
    const delivered = effectiveWeight;   // retained for the breakdown; no longer scores anything
    if (out) {
        out.delivered = delivered;
        out.fit = fit;
        out.flagship = flagship;
        out.flagshipLanded = flagshipLanded;
    }

    // Provision side: a free ultimate is wasted only when no carry can use one at all. A weak
    // ultimate still uses it, at a fraction. [ULT-02] See documentation/data-model/utility.md.
    if (w(utility.ultimates) >= 3) {
        const anyUsableUltimate = consumers.some(c =>
            isDPS(c) && !hasSubDPSRole(c) && getUltimateMagnitude(c) > 0);
        if (!anyUsableUltimate) baseUtil *= PROVISION_WHIFF_PENALTY;
    }
    // KNOWN GAP: a partially-landing stat buff is not charged — Sunna's atk:3 reaches a rupture
    // carry at relevance 0.33, so carrying it can lower utilization below not having it at all.
    // Proportional charging was tried and breaks the calibrated support ordering (RP07); the
    // real fix needs the fit ratio to become authoritative over the absolute-supply threshold.
    return 1 - (1 - baseUtil) * (scalingBuffs / 3);
}

// LAYER 1: DISQUALIFICATIONS

// Sanity check: teams fed to the scorer should normally already be legal
// (produced by getTeams or extendTeamsWithUniversalUnits), but command-line
// and test usage can pass arbitrary compositions. This guard prevents
// illegal teams from receiving a score.
// Returns `{ disqualified, penalty }`. Strict mode only ever disqualifies. Lenient mode turns a
// DPS the boss resists or is anti-typed against into a penalty instead. [LEN-03]
function checkDisqualifications(team, boss, debug, lenient = false) {
    const DQ = { disqualified: true, penalty: 0 };
    let penalty = 0;
    const [a, b, c] = team;
    // A trio is legal if all three joins are mutually satisfied, OR if any
    // pair forms a mutual join — the odd unit out is treated as a flex slot.
    const isLegal = c
        ? isValidTeam(a, b, c) || isValidTeam(a, b) || isValidTeam(a, c) || isValidTeam(b, c)
        : isValidTeam(a, b);
    if (!isLegal) {
        if (debug) console.log('  DISQUALIFIED: Illegal team — no valid join arrangement');
        return DQ;
    }

    const dpsUnits = team.filter(isDPS);

    if (dpsUnits.length === 0) {
        if (debug) console.log('  DISQUALIFIED: No DPS unit');
        return DQ;
    }

    const pureDpsCount = dpsUnits.filter(u => !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u)).length;
    if (pureDpsCount >= 3) {
        if (debug) console.log('  DISQUALIFIED: Triple DPS');
        return DQ;
    }

    // A DPS whose archetype the boss rates -2 is disqualified (lenient: penalised). [SHILL-01]
    const barredArchetypes = getShillKeysRated(boss, -2).filter(k => DPS_ROLES.includes(k));
    if (barredArchetypes.length > 0) {
        for (const antiType of barredArchetypes) {
            for (const unit of dpsUnits.filter(u => u.tags.includes(antiType))) {
                if (!lenient) {
                    if (debug) console.log(`  DISQUALIFIED: DPS matches boss anti-type ${antiType}`);
                    return DQ;
                }
                penalty += LENIENT_BLOCKED_DPS_PENALTY;
                if (debug) console.log(`  ${unit.name} matches boss anti-type ${antiType} (lenient): ${LENIENT_BLOCKED_DPS_PENALTY}`);
            }
        }
    }

    // A DPS barred by defense needs its own bypass to reach the floor. [SHILL-06]
    for (const unit of dpsUnits) {
        if (!isDefenseBarred(unit, boss)) continue;
        const bypass = defenseBypassOf(unit, team);
        if (bypass >= PSEUDORUPTURE_FLOOR) continue;
        if (!lenient) {
            if (debug) console.log(`  DISQUALIFIED: ${unit.name} is barred by defense and bypasses only ${bypass}%`);
            return DQ;
        }
        penalty += LENIENT_BLOCKED_DPS_PENALTY;
        if (debug) console.log(`  ${unit.name} barred by defense, ${bypass}% bypass (lenient): ${LENIENT_BLOCKED_DPS_PENALTY}`);
    }

    // Resistance reads DAMAGE DEALERS, not just DPS-role units, so a subdps whose element the
    // boss resists is disqualified alongside a primary carry. `isEffectiveSupport` still
    // exempts Remielle and Orphie, who carry a subdps pseudo-role but play as supports.
    const bossResistances = getBossResistances(boss);
    for (const unit of team.filter(isDamageDealer)) {
        if (isEffectiveSupport(unit) || isEffectiveDefense(unit)) continue;
        const morphOptions = getPossibleMorphElements(unit, team);
        if (morphOptions !== null) {
            // Lumen unit: DQ only if ALL morph targets are resisted — if any target is
            // unresisted the player will morph to it instead. Unreachable in practice (L1 runs
            // inside a morph pass, where the sentinel is already false); kept as redundant, not
            // wrong.
            const hasValidMorph = morphOptions.length === 0 ||
                morphOptions.some(e => !bossResistances.includes(e));
            if (!hasValidMorph) {
                if (!lenient) {
                    if (debug) console.log(`  DISQUALIFIED: ${unit.name} (lumen) — all morph targets resisted`);
                    return DQ;
                }
                penalty += LENIENT_BLOCKED_DPS_PENALTY;
                if (debug) console.log(`  ${unit.name} (lumen) all morph targets resisted (lenient): ${LENIENT_BLOCKED_DPS_PENALTY}`);
            }
        } else {
            if (bossResistances.includes(getElement(unit))) {
                if (!lenient) {
                    if (debug) console.log(`  DISQUALIFIED: ${unit.name} element resisted by boss`);
                    return DQ;
                }
                penalty += LENIENT_BLOCKED_DPS_PENALTY;
                if (debug) console.log(`  ${unit.name} element resisted by boss (lenient): ${LENIENT_BLOCKED_DPS_PENALTY}`);
            }
        }
    }

    const { required, reliable } = getDefensiveAssistRotation(boss, team);
    // Lenient mode forgives exactly one missing assist (2 of 3, 1 of 2, 0 of 1). [LEN-02]
    const requiredAssists = lenient ? Math.max(0, required - 1) : required;
    if (reliable < requiredAssists) {
        if (debug) console.log(`  DISQUALIFIED: ${reliable}/${required} reliable defensive assists${lenient ? ' (lenient allows one fewer)' : ''}`);
        return DQ;
    }

    return { disqualified: false, penalty };
}

// LAYER 1.5: TEAM STRUCTURE

const STRUCTURE = {
    CONVENTIONAL_BONUS: 35,
    // A stunless carry with a stunner and a support: the stunner holds a second support's slot. A map key only. [PIPE-05]
    STUNLESS_WITH_STUNNER: 30,
    UNCONVENTIONAL_VIABLE: 0,
    // A team with NO support/defense agent at all — a different, worse failure than merely
    // being unconventional. A MAP KEY only: structureScore feeds the teamwork multiplier and is
    // never added to the raw score, so the harsher STRUCTURE_FACTOR entry is the whole effect.
    // See documentation/engine/layers.md ("No support or defense is its own tier").
    NO_SUPPORT: -1,
    // A team with a carry but NO STUNNER, graded by carry role — two tiers, not one. See
    // documentation/engine/layers.md ("No stunner is its own tier too").
    NO_STUN_RUPTURE: -2,
    NO_STUN_ATTACK: -3,
    NO_STUN_ARMORER: -4,
    UNCONVENTIONAL_NO_INTERACTION: -50,
    WILDLY_UNCONVENTIONAL: -150,
};

// Sized so the field-time economy cannot outweigh the mechanics it sits beside. [PIPE-01]
const FIELD_TIME = {
    SOLO_CARRY_BONUS: 10,
    TRIPLE_ONFIELD_PENALTY: -25,
    ZERO_ONFIELD_PENALTY: -30,
};

// A composition with NO support or defense agent is a real teambuilding failure, not a stylistic
// choice. `isEffectiveSupport || isEffectiveDefense` reads activated pseudo-roles, so Orphie,
// Remielle, and Cissia-alongside-Seed all count as the team's support. See
// documentation/engine/layers.md ("No support or defense is its own tier").
function scoreTeamStructure(team, debug) {
    let classified = classifyTeamStructure(team, debug);
    // No carry holds the field, so there is no primary. [PIPE-04]
    if ((classified === STRUCTURE.CONVENTIONAL_BONUS || classified === STRUCTURE.STUNLESS_WITH_STUNNER) && !hasOnFieldPrimary(team)) {
        if (debug) console.log('    Structure: ^ DEMOTED to UNCONVENTIONAL viable — no on-field primary carry');
        classified = STRUCTURE.UNCONVENTIONAL_VIABLE;
    }
    if (team.some(u => isEffectiveSupport(u) || isEffectiveDefense(u))) return classified;
    // Exemption: in a totalize + double-stun comp the SECOND STUNNER *is* the support. Totalize
    // damage is stun uptime, so a second stunner is feeding the carry's damage the way a support
    // otherwise would. Deliberate, not an oversight.
    if (secondStunnerActsAsSupport(team)) {
        if (debug) console.log('    Structure: ^ kept — no support, but the second stunner serves as one (totalize)');
        return classified;
    }
    // Exemption: a unit whose `join` mandates a second carry (Seed) has no composition where a
    // support fits over the stunner. It WAIVES the penalty, it never grants anything — a Seed team
    // that HAS a support returned above, at the isEffectiveSupport check. [PIPE-03]
    if (team.some(mandatesDualCarry)) {
        if (debug) console.log(`    Structure: ^ kept — no support, but a member's join mandates a second carry`);
        return classified;
    }
    // Take the HARSHER of the two factors rather than overriding, so a supportless
    // WILDLY_UNCONVENTIONAL team is not PROMOTED up to the no-support tier. See
    // documentation/engine/layers.md ("No support or defense is its own tier").
    if ((STRUCTURE_FACTOR.get(classified) ?? 0.35) <= STRUCTURE_FACTOR.get(STRUCTURE.NO_SUPPORT)) {
        if (debug) console.log('    Structure: ^ kept — no support, but the classified tier is already harsher');
        return classified;
    }
    if (debug) console.log('    Structure: ^ DEMOTED to NO-SUPPORT tier — no support or defense agent');
    return STRUCTURE.NO_SUPPORT;
}

// A carry whose `join` offers NO alternative to a second carry: Seed joins on "attack" and
// nothing else, so every legal Seed team has two attack agents in it. The second carry is
// mandated by the kit, not chosen, which is interaction rather than a doubled-up mistake. Only
// ATTACK and RUPTURE qualify as the base unit — they are the classes that assume a solo carry, so
// a forced second DPS costs them the stunner or the support slot. Anomaly and armorer assume a
// DPS partner already and have nothing to be excused for. [PIPE-03]
//
// Reads RAW tags and RAW `join`, never effective roles: `join` legality (team-builder.js) matches
// raw tags, so a role-reading version would claim a mandate the legality check does not enforce.
const DUAL_CARRY_BASE_ROLES = ['attack', 'rupture'];
const DUAL_CARRY_JOIN_ROLES = ['attack', 'rupture', 'armorer', 'anomaly'];
function mandatesDualCarry(unit) {
    if (!DUAL_CARRY_BASE_ROLES.some(r => unit.tags.includes(r))) return false;
    const join = unit.join;
    if (!Array.isArray(join) || join.length === 0) return false;
    return join.every(j => DUAL_CARRY_JOIN_ROLES.includes(j));
}

// A carry who cedes the field is not a primary; totalize >= 2 converts stun time instead. [PIPE-04]
const OFFFIELD_PRIMARY_TOTALIZE = 2;
function hasOnFieldPrimary(team) {
    const carries = team.filter(u => isDPS(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    return carries.some(u => isOnField(u) || w(u.mechanics?.damage?.totalize) >= OFFFIELD_PRIMARY_TOTALIZE);
}

function secondStunnerActsAsSupport(team) {
    const stunners = team.filter(isStun);
    if (stunners.length < 2) return false;
    return team.filter(isDPS).some(u => w(u.mechanics?.damage?.totalize) > 0);
}

// The attacker + stunner + support/defense shape, or null. Shared by the classifier and
// [COMP-01] so the two cannot disagree about what "conventional" means.
function conventionalAttackParts(team) {
    const carryOnly = u => !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u);
    const attackers = team.filter(u => isAttacker(u) && carryOnly(u));
    const stunners = team.filter(isStun);
    const supports = team.filter(u => isEffectiveSupport(u) || isEffectiveDefense(u));
    const otherCarries = team.filter(u => (isAnomaly(u) || isRupture(u) || isArmorer(u)) && carryOnly(u));
    if (attackers.length !== 1 || stunners.length === 0 || supports.length === 0 || otherCarries.length > 0) return null;
    return { carry: attackers[0], stunners, supports };
}

function classifyTeamStructure(team, debug) {
    const attackers = team.filter(u => isAttacker(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const anomalyUnits = team.filter(u => isAnomaly(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const ruptureUnits = team.filter(u => isRupture(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const armorerUnits = team.filter(u => isArmorer(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const stunUnits = team.filter(isStun);
    const supportLike = team.filter(u => isEffectiveSupport(u) || isEffectiveDefense(u));
    const dpsUnits = team.filter(isDPS);

    const nAtk = attackers.length;
    const nAno = anomalyUnits.length;
    const nRup = ruptureUnits.length;
    const nArm = armorerUnits.length;
    const nStun = stunUnits.length;
    const nSup = supportLike.length;

    // A CARRY THAT DOES NOT WANT THE STUN WINDOW AT ALL — read off the carry lists (role-
    // agnostic), not assumed to be an attacker. Anomaly is deliberately excluded: it has no
    // no-stun tier to be exempted from. See documentation/engine/layers.md ("No stunner is its
    // own tier too").
    const stunlessCarry = [...attackers, ...ruptureUnits, ...armorerUnits].some(isStunlessUnit);

    // --- CONVENTIONAL COMPOSITIONS ---

    // Attacker + Stunner + Support/Defense
    const attackParts = conventionalAttackParts(team);
    if (attackParts) {
        if (isStunlessUnit(attackParts.carry)) {
            if (debug) console.log('    Structure: STUNLESS WITH STUNNER (stunless attacker + stunner + support)');
            return STRUCTURE.STUNLESS_WITH_STUNNER;
        }
        if (debug) console.log('    Structure: CONVENTIONAL (attacker + stunner + support)');
        return STRUCTURE.CONVENTIONAL_BONUS;
    }

    // Armorer hypercarry: Armorer + Stunner + Support/Defense
    if (nArm === 1 && nStun >= 1 && nSup >= 1 && nAtk === 0 && nAno === 0 && nRup === 0) {
        if (debug) console.log('    Structure: CONVENTIONAL (armorer + stunner + support)');
        return STRUCTURE.CONVENTIONAL_BONUS;
    }

    // 2x Armorer + Stunner (dual gash meters, Maim-driven). Unlike double anomaly, no subdps
    // is required — Maim is the shared-resource payoff.
    if (nArm >= 2 && nStun >= 1) {
        if (debug) console.log('    Structure: CONVENTIONAL (double armorer + stunner)');
        return STRUCTURE.CONVENTIONAL_BONUS;
    }

    // 2x Armorer + Support/Defense, no stunner: Maim is stun-assisted. [ARM-06]
    if (nArm >= 2 && nSup >= 1) {
        if (stunlessCarry) {
            if (debug) console.log('    Structure: CONVENTIONAL (stunless double armorer + support)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: NO-STUN armorer (double armorer + support, no stunner)');
        return STRUCTURE.NO_STUN_ARMORER;
    }

    // Lone armorer + 2x Support/Defense (wheelchair — no strong Maim enabler beyond self)
    if (nArm === 1 && nSup >= 2 && nAtk === 0 && nAno === 0 && nRup === 0) {
        if (debug) console.log('    Structure: UNCONVENTIONAL viable (armorer wheelchair)');
        return STRUCTURE.UNCONVENTIONAL_VIABLE;
    }

    // 2x Anomaly + Support/Defense
    if (nAno >= 2 && nSup >= 1) {
        const hasAnoSubDPS = anomalyUnits.some(hasSubDPSRole);
        if (hasAnoSubDPS) {
            if (debug) console.log('    Structure: CONVENTIONAL (double anomaly + support, has subdps)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: UNCONVENTIONAL viable (double anomaly + support, no subdps)');
        return STRUCTURE.UNCONVENTIONAL_VIABLE;
    }

    // 2x Anomaly + Stunner
    if (nAno >= 2 && nStun >= 1) {
        const hasAnoSubDPS = anomalyUnits.some(hasSubDPSRole);
        if (hasAnoSubDPS) {
            if (debug) console.log('    Structure: CONVENTIONAL (double anomaly + stunner, has subdps)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: UNCONVENTIONAL viable (double anomaly + stunner, no subdps)');
        return STRUCTURE.UNCONVENTIONAL_VIABLE;
    }

    // Anomaly hypercarry: Anomaly + Stunner + Support/Defense
    if (nAno === 1 && nStun >= 1 && nSup >= 1 && nAtk === 0 && nRup === 0) {
        if (debug) console.log('    Structure: CONVENTIONAL (anomaly hypercarry)');
        return STRUCTURE.CONVENTIONAL_BONUS;
    }

    // Rupture + Stunner + Support/Defense.
    // `nRup === 1`, not `>= 1`: rupture NEVER accepts a second rupture carry (owner ruling —
    // unlike anomaly, which wants two bodies). Both of these branches used `>= 1`, so two
    // rupture carries plus a stunner plus a support scored a full CONVENTIONAL 1.0.
    if (nRup === 1 && nStun >= 1 && nSup >= 1 && nAtk === 0 && nAno === 0) {
        if (debug) console.log('    Structure: CONVENTIONAL (rupture + stunner + support)');
        return STRUCTURE.CONVENTIONAL_BONUS;
    }

    // Rupture + 2x Support/Defense — reached only when nStun === 0, because the branch above
    // already claims any rupture team that has a stunner AND a support. So this IS the
    // stunnerless rupture shape, and it must not be CONVENTIONAL: see STRUCTURE.NO_STUN_RUPTURE.
    if (nRup === 1 && nSup >= 2 && nAtk === 0 && nAno === 0) {
        if (stunlessCarry) {
            if (debug) console.log('    Structure: CONVENTIONAL (stunless rupture + double support)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: NO-STUN rupture (rupture + double support, no stunner)');
        return STRUCTURE.NO_STUN_RUPTURE;
    }

    // --- UNCONVENTIONAL BUT VIABLE ---

    // DPS + 2x Stunner: conventional for totalize units (stun uptime IS their damage),
    // unconventional-viable for others
    if (dpsUnits.length >= 1 && nStun >= 2) {
        const hasTotalize = dpsUnits.some(u => w(u.mechanics?.damage?.totalize) > 0);
        if (hasTotalize) {
            if (debug) console.log('    Structure: CONVENTIONAL (totalize + double stun)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: UNCONVENTIONAL viable (DPS + double stun)');
        return STRUCTURE.UNCONVENTIONAL_VIABLE;
    }

    // Solo Anomaly + 2x Support/Defense (wheelchair)
    if (nAno === 1 && nSup >= 2 && nAtk === 0 && nRup === 0) {
        if (anomalyUnits.some(u => isTitled(u))) {
            if (debug) console.log('    Structure: CONVENTIONAL (titled anomaly wheelchair)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: UNCONVENTIONAL viable (anomaly wheelchair)');
        return STRUCTURE.UNCONVENTIONAL_VIABLE;
    }

    // Stunless attacker + 2x Support/Defense (YSG-type compositions).
    // Also reached only when nStun === 0 — the attacker + stunner + support branch at the top
    // claims the rest. A stunless carry is CONVENTIONAL because she does not need the window;
    // an ordinary attacker without one has lost what she scales on, hence NO_STUN_ATTACK
    // rather than the merely-unconventional 0.85 this used to hand out.
    if (nAtk === 1 && nSup >= 2) {
        if (stunlessCarry) {
            if (debug) console.log('    Structure: CONVENTIONAL (stunless attacker + double support)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        if (debug) console.log('    Structure: NO-STUN attacker (attacker + double support, no stunner)');
        return STRUCTURE.NO_STUN_ATTACK;
    }

    // Anomaly + Attacker + (Stun|Support) — Monoshock variant
    // Valid if the attacker has anomaly scaling; boss matchup (Layer 3) handles
    // whether both DPS agents align with weaknesses
    if (nAno >= 1 && nAtk >= 1 && (nStun >= 1 || nSup >= 1) && nRup === 0) {
        // `scaling.anomaly` ONLY — `am`/`ap` are stats, not a statement the kit runs on anomaly
        // mechanics. See documentation/engine/layers.md ("Which compositions accept a second
        // carry", monoshock row).
        const attackerHasAnomalyScaling = attackers.some(u => {
            const scaling = u.mechanics?.scaling || {};
            return !!scaling.anomaly;
        });
        if (attackerHasAnomalyScaling) {
            if (debug) console.log('    Structure: UNCONVENTIONAL viable (monoshock)');
            return STRUCTURE.UNCONVENTIONAL_VIABLE;
        }
        if (debug) console.log('    Structure: WILDLY UNCONVENTIONAL (anomaly+attacker, no anomaly scaling)');
        return STRUCTURE.WILDLY_UNCONVENTIONAL;
    }

    // 2x Attacker + (Stun|Support) — Seed-like variant
    if (nAtk >= 2 && (nStun >= 1 || nSup >= 1) && nAno === 0 && nRup === 0) {
        const hasSubDPS = attackers.some(hasSubDPSRole);
        if (hasSubDPS && nStun >= 1) {
            if (debug) console.log('    Structure: CONVENTIONAL (attacker + subdps + stunner)');
            return STRUCTURE.CONVENTIONAL_BONUS;
        }
        // SAME ELEMENT IS NOT INTERACTION: a second attacker is legitimate only as an explicit
        // subdps or pseudo-support, unlike anomaly, which genuinely wants two bodies. See
        // documentation/engine/layers.md ("Which compositions accept a second carry").
        if (hasSubDPS) {
            if (debug) console.log('    Structure: UNCONVENTIONAL viable (double attacker, second is a subdps)');
            return STRUCTURE.UNCONVENTIONAL_VIABLE;
        }
        // The third declaration form: a `join` with no non-carry activation at all. Same-element
        // is still not interaction (rankings RS22) — this reads one declared array, never the
        // pair. Rupture has no equivalent branch because it never accepts a second rupture carry;
        // a rupture-mandating unit would need one adding here. [PIPE-03]
        if (attackers.some(mandatesDualCarry)) {
            if (debug) console.log('    Structure: UNCONVENTIONAL viable (double attacker, one mandates a dual carry)');
            return STRUCTURE.UNCONVENTIONAL_VIABLE;
        }
        if (debug) console.log('    Structure: UNCONVENTIONAL (double attacker, no interaction)');
        return STRUCTURE.UNCONVENTIONAL_NO_INTERACTION;
    }

    // Pseudo-DPS-support provides hidden DPS capability (e.g. Ramiel: anomaly DPS with support pseudo-role)
    if (supportLike.some(u => getEffectiveRoles(u).includes('dps'))) {
        if (nStun >= 1 || nSup >= 2) {
            if (debug) console.log('    Structure: UNCONVENTIONAL viable (pseudo-DPS-support team)');
            return STRUCTURE.UNCONVENTIONAL_VIABLE;
        }
    }

    // --- EVERYTHING ELSE: PENALTY ---
    if (debug) console.log(`    Structure: WILDLY UNCONVENTIONAL (atk=${nAtk} ano=${nAno} rup=${nRup} stun=${nStun} sup=${nSup})`);
    return STRUCTURE.WILDLY_UNCONVENTIONAL;
}

// LAYER 2: INHERENT QUALITY

// Score terms are never rounded mid-calculation; debug output shows one decimal.
const fmtPts = v => (Number.isInteger(v) ? String(v) : v.toFixed(1));

// Tier credit by tier, as [strict, lenient]. Tiers are half-steps 0..4. [PIPE-07]
// A carry's positive credit is scaled by its credit share; penalties never are.
const CARRY_TIER_CREDIT = {
    0:   [  40,  40], 
    0.5: [  35,  35], 
    1:   [  18,  18], 
    1.5: [  15,  15],
    2:   [ -10,  -5], 
    2.5: [ -25, -10], 
    3:   [ -65, -25], 
    3.5: [ -90, -35], 
    4:   [-120, -50]
};
const SUPPORT_TIER_CREDIT = {   // supports, stunners and defense
    0:   [  15,  15], 
    0.5: [  13,  13], 
    1:   [   7,   7], 
    1.5: [   5,   5],
    2:   [   0,   0], 
    2.5: [ -20,  -8], 
    3:   [ -35, -15], 
    3.5: [ -35, -15], 
    4:   [ -35, -15]
};
function tierCredit(table, tier, lenient) {
    const row = table[tier];
    if (!row) throw new Error(`tierCredit: tier ${tier} is not a half-step from 0 to 4`);
    return row[lenient ? 1 : 0];
}
const TITLED_CREDIT = 15;
const DPS_RANK_CREDIT = { sRank: 12, limited: 10, aRankLowTier: [-30, -12], aRank: -10 }; // aRankLowTier: tier >= 2
const NONDPS_RANK_CREDIT = {
    stun:    { sRank: 6, limited: 5, aRank: -5 },
    support: { sRank: 6, limited: 8, aRank: -5 },
};
const WASTED_DPS_BUFF_PER_WEIGHT = 15;
// Totalize stun demand grows faster than linearly with the stun deficit.
const totalizeDeficitShape = deficit => deficit * (1 + deficit);

// What share of its tier, titled and rank credit a DPS unit keeps. [PIPE-08]
// Rank shares apply one after another, each rounded.
const DPS_CREDIT_SHARE = { secondary: 0.5, reactionDisabled: 0.5, forcedSecondaryRank: 0.5 };
function dpsCreditShares({ secondary, forcedSecondary, reactionDisabled }) {
    let tier = (secondary || forcedSecondary) ? DPS_CREDIT_SHARE.secondary : 1;
    if (reactionDisabled) tier *= DPS_CREDIT_SHARE.reactionDisabled;
    const rank = [];
    if (forcedSecondary) rank.push(DPS_CREDIT_SHARE.forcedSecondaryRank);
    if (reactionDisabled) rank.push(DPS_CREDIT_SHARE.reactionDisabled);
    return { tier, titled: forcedSecondary ? tier : 1, rank };
}

function scoreInherentQuality(team, { lenient = false, debug = false, boss = null } = {}) {
    let score = 0;
    const reactions = computeAnomalyReactions(team, boss);

    const dpsUnits = team.filter(u => {
        if (!isDPS(u)) return false;
        if (getEffectiveRoles(u).includes('dps')) return true;
        return !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u);
    });
    const attackers = team.filter(u => isAttacker(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const anomalyUnits = team.filter(u => isAnomaly(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const armorerUnits = team.filter(u => isArmorer(u) && !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u));
    const supportUnits = team.filter(isEffectiveSupport);
    const stunUnits = team.filter(isStun);
    const defenseUnits = team.filter(isEffectiveDefense);

    if (debug) console.log('\n  LAYER 2: INHERENT QUALITY');

    // --- DPS Tier ---
    if (debug) console.log('    DPS Tier:');
    const forcedSecondaryUnits = new Set();
    const reactionDisabledUnits = new Set();
    const creditShares = new Map();
    for (const unit of dpsUnits) {
        const tier = scoringTier(unit);

        const isSubDPS = hasSubDPSRole(unit);
        const isSecondaryAttacker = isSubDPS && isAttacker(unit) &&
            attackers.filter(a => a !== unit).length > 0;
        const isSecondaryAnomaly = isSubDPS && isAnomaly(unit) &&
            anomalyUnits.filter(a => a !== unit).length > 0;
        const hasDualDPSSupport = (() => {
            const pr = unit.mechanics?.pseudoRole;
            if (!Array.isArray(pr)) return false;
            const names = pr.map(pseudoRoleName);
            return names.includes('dps') && (names.includes('support') || names.includes('defense'));
        })();
        const forcedSecondary =
            hasDualDPSSupport ||
            (isAttacker(unit) && isForcedSecondaryDPS(unit, attackers)) ||
            (isAnomaly(unit) && isForcedSecondaryDPS(unit, anomalyUnits)) ||
            (isRupture(unit) && isForcedSecondaryDPS(unit, team.filter(isRupture))) ||
            (isArmorer(unit) && isForcedSecondaryDPS(unit, armorerUnits));
        if (forcedSecondary) forcedSecondaryUnits.add(unit);
        const unitReaction = reactions.get(unit);
        const onElementWeakness = bossWeaknessFactor(getBossWeaknesses(boss), unit) > 0; // [WEAK-01]
        // Native lumen is exempt: it CANNOT produce a reaction (Attribute Mutation fills no
        // gauge), so the absence is what lumen is rather than a defect of the team. Same
        // reasoning as the L5 carve-out below.
        const reactionDisabled = isSubDPS && isAnomaly(unit) && !isNativeLumen(unit) &&
            !(unitReaction?.vortexTier > 0 || unitReaction?.hasDisorder) &&
            !onElementWeakness;
        if (reactionDisabled) reactionDisabledUnits.add(unit);
        const shares = dpsCreditShares({
            secondary: isSecondaryAttacker || isSecondaryAnomaly, forcedSecondary, reactionDisabled,
        });
        creditShares.set(unit, shares);
        const tierMult = shares.tier;

        const baseTierCredit = tierCredit(CARRY_TIER_CREDIT, tier, lenient);
        const tierBonus = baseTierCredit > 0 ? baseTierCredit * tierMult : baseTierCredit;
        score += tierBonus;

        if (isTitled(unit)) {
            const titledBonus = (TITLED_CREDIT * shares.titled);
            score += titledBonus;
            if (debug) console.log(`      ${unit.name}: T${tier} → ${tierBonus >= 0 ? '+' : ''}${fmtPts(tierBonus)}${tierMult < 1 ? ` (${forcedSecondary ? 'forced' : 'subdps'} x0.5)` : ''}, +${fmtPts(titledBonus)} titled`);
        } else if (debug) {
            console.log(`      ${unit.name}: T${tier} → ${tierBonus >= 0 ? '+' : ''}${fmtPts(tierBonus)}${tierMult < 1 ? ` (${forcedSecondary ? 'forced' : 'subdps'} x0.5)` : ''}`);
        }

        const dpsBuffUtil = computeBuffUtilization(unit, team);
        if (dpsBuffUtil < 1.0) {
            const buffs = unit.mechanics?.buffs || {};
            const totalBuffWeight = Object.values(buffs).reduce((sum, v) => sum + w(v), 0);
            if (totalBuffWeight > 0) {
                const wastedWeight = totalBuffWeight * (1 - dpsBuffUtil);
                const penalty = (wastedWeight * WASTED_DPS_BUFF_PER_WEIGHT);
                score -= penalty;
                if (debug) console.log(`      ${unit.name}: wasted DPS buff penalty -${fmtPts(penalty)} (util ${Math.round(dpsBuffUtil * 100)}%, wasted ${wastedWeight.toFixed(1)})`);
            }
        }

        const totalizeWeight = w(unit.mechanics?.damage?.totalize);
        if (totalizeWeight > 1) { //totalize penalty is only relevant if that is the key component of the kit. If it's only a small portion of the output, no need to penalize so heavily.
            const teammates = team.filter(t => t !== unit);
            let stunInfra = 0;
            for (const t of teammates) {
                const tRoles = getEffectiveRoles(t);
                if (tRoles.includes('stun')) {
                    stunInfra += 1;
                } else {
                    const hasHighDaze = w(t.mechanics?.utility?.daze) >= 2;
                    if (hasHighDaze) stunInfra += 0.2;
                }
            }

            if (stunInfra < 2) { 
                const deficit = 2 - stunInfra;
                const penalty = (totalizeWeight * MULT.TOTALIZE_PENALTY * totalizeDeficitShape(deficit));
                score -= penalty;
                if (debug) console.log(`      ${unit.name}: totalize stun demand -${fmtPts(penalty)} (stun infra ${stunInfra.toFixed(1)}, need 2)`);
            }
        }
    }

    // --- Non-DPS Tier + Rank (gated by buff utilization) ---
    const dpsSet = new Set(dpsUnits);
    for (const unit of [...supportUnits, ...defenseUnits, ...stunUnits].filter(u => !dpsSet.has(u))) {
        const tier = scoringTier(unit);
        let tierBonus = tierCredit(SUPPORT_TIER_CREDIT, tier, lenient);

        const rankTable = isStun(unit) ? NONDPS_RANK_CREDIT.stun : NONDPS_RANK_CREDIT.support;
        let rankBonus = 0;
        if (isSRank(unit)) { rankBonus += rankTable.sRank; if (isLimited(unit)) rankBonus += rankTable.limited; }
        else if (isARank(unit)) rankBonus = rankTable.aRank;

        if (tier >= 2 && tierBonus < 0 && rankBonus > 0) {
            rankBonus = Math.min(rankBonus, Math.abs(tierBonus) / 2);
        }

        const utilization = computeBuffUtilization(unit, team);
        const relevanceMult = Math.max(BUFF_UTIL_FLOOR, utilization * utilization);
        if (tierBonus > 0) tierBonus = (tierBonus * relevanceMult);
        if (rankBonus > 0) rankBonus = (rankBonus * relevanceMult);

        // A codependent unit whose composition need is unmet is not the tier it says it is.
        const codepFactor = codependencyFactor(unit, team);
        if (codepFactor < 1) {
            tierBonus = (tierBonus * codepFactor);
            rankBonus = (rankBonus * codepFactor);
        }
        score += tierBonus + rankBonus;
        if (debug) {
            const role = isStun(unit) ? 'stun' : 'support/def';
            const utilPct = Math.round(utilization * 100);
            console.log(`      ${unit.name}: T${tier} → tier ${tierBonus >= 0 ? '+' : ''}${fmtPts(tierBonus)}, rank ${rankBonus >= 0 ? '+' : ''}${fmtPts(rankBonus)} (${role}, util ${utilPct}%)`);
        }
    }

    // --- Damage output beyond what the role already implies ---
    // `basic` is inherited from role (BASIC_DAMAGE_BY_ROLE); paying that baseline again here
    // would double-count tier/rank/burst credit. What is NEWS is a unit whose damage EXCEEDS
    // its role — Sunna (support baseline 0) attacks off-field, so `damage.basic: 1` is the one
    // point of difference paid here.
    for (const unit of team) {
        const excess = getBasicDamage(unit) - getBasicDamageBaseline(unit);
        if (excess <= 0) continue;
        const credit = (excess * MULT.BASIC_DAMAGE_CREDIT);
        score += credit;
        if (debug) console.log(`      ${unit.name}: basic damage +${fmtPts(credit)} (${getBasicDamage(unit)} vs role baseline ${getBasicDamageBaseline(unit)})`);
    }

    // --- DPS Rank ---
    if (debug) console.log('    Rank:');
    for (const unit of dpsUnits) {
        let rankBonus = 0;
        if (isSRank(unit)) {
            rankBonus += DPS_RANK_CREDIT.sRank;
            // The title is paid once, in the tier block above, not again here. [PIPE-06]
            if (isLimited(unit)) rankBonus += DPS_RANK_CREDIT.limited;
        } else if (isARank(unit)) {
            const tier = scoringTier(unit);
            rankBonus = (tier >= 2) ? DPS_RANK_CREDIT.aRankLowTier[lenient ? 1 : 0] : DPS_RANK_CREDIT.aRank;
        }
        // A plain secondary keeps its full rank; see known-pitfalls ("Do not halve sub-DPS rank"). [PIPE-08]
        if (rankBonus > 0) {
            for (const share of creditShares.get(unit).rank) rankBonus = (rankBonus * share);
        }
        score += rankBonus;
        if (debug) console.log(`      ${unit.name} (DPS): ${rankBonus >= 0 ? '+' : ''}${fmtPts(rankBonus)}${forcedSecondaryUnits.has(unit) ? ' (forced x0.5)' : ''}${reactionDisabledUnits.has(unit) ? ' (reaction-disabled x0.5)' : ''}`);
    }

    return score;
}

// LAYER 3: BOSS MATCHUP

function scoreBossMatchup(team, boss, { lenient = false, debug = false } = {}) {
    const ctx = {
        lenient, debug,
        // Hoisted: the weakness mechanics and the element terms both need reactions.
        l3Reactions: computeAnomalyReactions(team, boss),
        bossWeaknesses: getBossWeaknesses(boss),
        bossResistances: getBossResistances(boss),
        shillIntensity: getBossShillIntensity(boss),
        // mechanics.weak is an array; legacy single-string entries are accepted.
        weakMechanics: [].concat(boss.mechanics?.weak ?? []),
        cdDebuffVal: w(boss.mechanics?.debuffs?.cd),
        buildupDebuffVal: w(boss.mechanics?.debuffs?.buildup),
        dpsUnits: team.filter(isDPS),
        stunUnits: team.filter(isStun),
        defenseUnits: team.filter(isEffectiveDefense),
    };
    if (debug) console.log('\n  LAYER 3: BOSS MATCHUP');

    const shill = scoreShillPreference(team, boss, ctx);
    if (shill === null) return { score: -1, disqualified: true };
    let score = shill;
    score += scoreFavoredUnits(team, boss, ctx);
    score += scoreWeaknessMechanics(team, boss, ctx);
    score += scoreContentDebuffs(team, boss, ctx);
    score += scoreControlSkills(team, boss, ctx);
    score += scoreCarryElementTerms(team, boss, ctx);
    score += scoreStunnerElement(team, boss, ctx);
    score += scorePseudoRoleAnti(team, boss, ctx);
    score += scoreSupportSide(team, boss, ctx);
    return { score, disqualified: false };
}

// L3: role ratings at +2 are requirements and at -2 bans. Returns null when disqualified. [SHILL-01]
// The ratings' proportional credit is the shill factor, applied with the element factor. [SHILL-02]
function scoreShillPreference(team, boss, ctx) {
    const { lenient, debug } = ctx;
    let score = 0;

    for (const [bossShill, rating] of Object.entries(getBossShillRatings(boss))) {
        if (DPS_ROLES.includes(bossShill) || Math.abs(rating) !== 2) continue;
        const { full, pseudo } = roleHolders(team, bossShill);
        if (rating === -2) {
            if (full.length + pseudo.length === 0) continue;
            if (!lenient) {
                if (debug) console.log(`    DISQUALIFIED: boss bars role ${bossShill}`);
                return null;
            }
            score += LENIENT_BLOCKED_DPS_PENALTY;
            if (debug) console.log(`    Barred role ${bossShill} fielded (lenient): ${LENIENT_BLOCKED_DPS_PENALTY}`);
            continue;
        }
        {
            // A stun requirement exists because damage only lands in stun windows. A stunless DPS
            // holds the stun multiplier permanently, so it meets the requirement on its own.
            const hasShillRole = full.length + pseudo.length > 0;
            const stunlessException = !hasShillRole && bossShill === 'stun'
                && team.some(u => isDPS(u) && isStunlessUnit(u));
            if (!hasShillRole && !stunlessException) {
                // Lenient keeps the team in play at a small cost. [LEN-01]
                if (!lenient) {
                    if (debug) console.log(`    DISQUALIFIED: Missing required role ${bossShill}`);
                    return null;
                }
                score += LENIENT_MISSING_SHILL_PENALTY;
                if (debug) console.log(`    Missing required role ${bossShill} (lenient): ${LENIENT_MISSING_SHILL_PENALTY}`);
            } else if (stunlessException) {
                // The stunless carry meets the requirement AND keeps the slot for a second support. [ARCH-01]
                score += STUNLESS_SHILL_CREDIT;
                if (debug) console.log(`    Stun requirement met by a stunless DPS — stunner slot not spent: +${STUNLESS_SHILL_CREDIT}`);
            }
        }
    }

    return score;
}

// Who fields a role: native holders, and units that only activate it as a pseudo-role.
function roleHolders(team, role) {
    const fields = u => role === 'stun' ? isStun(u)
        : role === 'support' ? isEffectiveSupport(u)
        : role === 'defense' ? isEffectiveDefense(u) : false;
    const full = team.filter(u => u.tags.includes(role));
    const pseudo = team.filter(u => !u.tags.includes(role) && fields(u));
    return { full, pseudo };
}

// The team's shill factor: the primary carry's archetype rating, times one term per rated role
// the team fields. Applied to the same part of the score as the element factor. [SHILL-02]
// On a wind-state boss the anomaly rating rewards vortex: an anomaly carry whose own element makes a
// sub-threshold vortex is rated this instead. Wind and lumen don't react with the state. [SHILL-04]
const OFF_STATE_ANOMALY_RATING = -1;
function isOffStateAnomalyCarry(carry, boss) {
    if (!isVortexBoss(boss) || !carryArchetypes(carry).includes('anomaly')) return false;
    if (getElement(carry) === 'wind' || isNativeLumen(carry)) return false;
    return getVortexTierForVariant(getElementVariant(carry)) < VORTEX_PRIMARY_MIN;
}

export function computeShillFactor(team, boss, debug = false) {
    const ratings = getBossShillRatings(boss);
    let factor = 1;
    const carry = getPrimaryCarry(team);
    if (carry) {
        const rated = carryArchetypes(carry).map(a => ratings[a] ?? 0);
        let r = rated.length ? Math.max(...rated) : 0;
        if (r > OFF_STATE_ANOMALY_RATING && isOffStateAnomalyCarry(carry, boss)) {
            r = OFF_STATE_ANOMALY_RATING;
            if (debug) console.log(`  Shill: ${carry.name}'s element can't use the boss's anomaly state → rated ${r}`);
        }
        if (r === DEFENSE_BARRED_RATING) {
            const bypass = defenseBypassOf(carry, team);
            const relief = pseudoruptureFactor(bypass);
            factor *= 1 + relief;
            if (debug) console.log(`  Shill factor: ${carry.name} is barred by defense, ${bypass}% bypass (pseudorupture) → ×${(1 + relief).toFixed(3)}`);
        } else if (r !== 0) {
            factor *= 1 + ARCHETYPE_SHILL_FACTOR[r];
            if (debug) console.log(`  Shill factor: ${carry.name}'s archetype rated ${r} → ×${(1 + ARCHETYPE_SHILL_FACTOR[r]).toFixed(3)}`);
        }
    }
    for (const [role, r] of Object.entries(ratings)) {
        if (DPS_ROLES.includes(role) || r === 0) continue;
        const table = ROLE_SHILL_FACTOR[role];
        const { full, pseudo } = roleHolders(team, role);
        let term = 0;
        if (full.length > 0) term = table[r];
        else if (pseudo.length > 0) term = r < 0 ? table[r] : r === 2 ? table[1] : table[1] * PSEUDO_ROLE_PLUS_ONE_SHARE;
        if (term === 0) continue;
        factor *= 1 + term;
        if (debug) console.log(`  Shill factor: role ${role} rated ${r}, fielded${full.length ? '' : ' by a pseudo-role'} → ×${(1 + term).toFixed(3)}`);
    }
    return factor;
}

// L3: the flat bonus for a boss's `favored` units, scaled by `shillIntensity`.
// The 1st, 2nd and 3rd favored unit on one team earn diminishing bonuses (owner). [SHILL-05]
const FAVORED_BONUS_BY_ORDER = [22, 6, 2];
function scoreFavoredUnits(team, boss, ctx) {
    const { debug, shillIntensity } = ctx;
    let score = 0;

    if (boss.favored && boss.favored.length > 0) {
        let favoredCount = 0;
        for (const unit of team) {
            if (boss.favored.includes(unit.name)) {
                favoredCount++;
                const multiplier = favoredCount === 1
                    ? shillIntensity
                    : 1 + (shillIntensity - 1) * 0.5;
                const base = FAVORED_BONUS_BY_ORDER[Math.min(favoredCount, FAVORED_BONUS_BY_ORDER.length) - 1];
                const bonus = base * multiplier;
                score += bonus;
                if (debug) console.log(`    Favored: ${unit.name} +${fmtPts(bonus)} (intensity ${shillIntensity}, #${favoredCount})`);
            }
        }
    }

    return score;
}

// L3: the boss's mechanic weaknesses (`weak`) and freezability.
function scoreWeaknessMechanics(team, boss, ctx) {
    const { debug, l3Reactions, weakMechanics } = ctx;
    let score = 0;


    // Disorders weakness (e.g. Butcher): bonus scales with team disorder generation and
    // saturates, sharing `getTeamDisorderSupply` with the rest of the engine (hard cap of 5
    // sources). See documentation/concepts/disorder-supply.md.
    if (weakMechanics.includes('disorders')) {
        const supply = getTeamDisorderSupply(team, l3Reactions);
        if (supply > 0) {
            const effective = effectiveDisorderWeakSupply(supply);
            const bonus = (effective * BOSS_WEAK.DISORDER_PER_UNIT);
            score += bonus;
            if (debug) console.log(`    Boss weak(disorders): supply ${supply} → ${effective.toFixed(2)} effective → +${fmtPts(bonus)}`);
        }
    }

    // Veils weakness (e.g. Vesper): bonus scales with total veil supply on team
    if (weakMechanics.includes('veils')) {
        let totalVeils = 0;
        for (const unit of team) {
            totalVeils += w(unit.mechanics?.utility?.veils);
        }
        if (totalVeils > 0) {
            const bonus = (totalVeils * BOSS_WEAK.VEIL_PER_UNIT);
            score += bonus;
            if (debug) console.log(`    Boss weak(veils): total=${totalVeils} → +${fmtPts(bonus)}`);
        }
    }

    // Lumenize weakness (Stagnant Aberrant): bonus scales with the team's Luminize output.
    // Spelled to match `damage.luminize`, the key it reads — the issue that specified this wrote
    // it "lumenize", and one spelling in the data beats two.
    if (weakMechanics.includes('luminize')) {
        let totalLuminize = 0;
        for (const unit of team) totalLuminize += damageOfClass(unit, 'luminize');
        if (totalLuminize > 0) {
            const bonus = (totalLuminize * BOSS_WEAK.LUMINIZE_PER_UNIT);
            score += bonus;
            if (debug) console.log(`    Boss weak(luminize): total=${totalLuminize} → +${fmtPts(bonus)}`);
        }
    }

    // A stun weakness is now a stun rating. [SHILL-01]
    if (weakMechanics.includes('stun')) throw new Error(`${boss.name}: weak "stun" is retired; rate shill.stun instead`);

    // Abloom weakness (e.g. Scorched Horizon): bonus scales with total abloom output on team
    if (weakMechanics.includes('abloom')) {
        let totalAbloom = 0;
        for (const unit of team) {
            // Proc-dependent abloom is discounted by how often a proc is actually standing;
            // `abloom:free` (Velina's expiring cyclones) needs no proc and is paid in full.
            const damage = unit._resolvedDamage || unit.mechanics?.damage || {};
            for (const [key, val] of Object.entries(damage)) {
                if (classifierBase(key) !== 'abloom') continue;
                totalAbloom += (key === 'abloom:free')
                    ? w(val)
                    : w(val) * computeProcPersistence(team, boss);
            }
        }
        if (totalAbloom > 0) {
            const bonus = (totalAbloom * BOSS_WEAK.ABLOOM_PER_UNIT);
            score += bonus;
            if (debug) console.log(`    Boss weak(abloom): total=${totalAbloom} → +${fmtPts(bonus)}`);
        }
    }

    // Freezable boss (e.g. Sacrifice Bringer): ice anomaly agents get a large bonus.
    // Applies to any ice anomaly agent regardless of elemental variant.
    // Pseudo-anomaly agents (e.g. Soukaku) receive half the bonus.
    if (boss.mechanics?.freezable) {
        for (const unit of team) {
            if (isAnomaly(unit) && getElement(unit) === 'ice') {
                const isPseudo = !unit.tags.includes('anomaly');
                const bonus = isPseudo ? (BOSS_WEAK.FREEZE_BONUS * 0.5) : BOSS_WEAK.FREEZE_BONUS;
                score += bonus;
                if (debug) console.log(`    Boss freezable: ${unit.name}${isPseudo ? ' (pseudo, ×0.5)' : ''} → +${fmtPts(bonus)}`);
            }
        }
    }

    // Crit-damage weakness (e.g. Infernal Revenant): every damage dealer, by crit exposure. [WEAK-02]
    if (weakMechanics.includes('cd')) {
        const dealers = team.filter(isDamageDealer)
            .map(unit => ({ unit, exposure: critDamageExposure(unit) }))
            .sort((a, b) => b.exposure - a.exposure);
        let stunners = 0;
        for (const { unit, exposure: full } of dealers) {
            const exposure = unit.tags.includes('stun') ? full * (CD_WEAK_STUN_FALLOFF[stunners++] ?? 0) : full;
            if (exposure <= 0) continue;
            const bonus = (exposure * BOSS_WEAK.CD_WEAK_PER_UNIT);
            score += bonus;
            if (debug) console.log(`    Boss weak(cd): ${unit.name} exposure=${exposure.toFixed(2)} → +${fmtPts(bonus)}`);
        }
    }

    return score;
}

// L3: the boss's debuffs on the team, and the [WEAK-04] blanket on the targeted archetype.
function scoreContentDebuffs(team, boss, ctx) {
    const { debug, dpsUnits, cdDebuffVal, buildupDebuffVal } = ctx;
    let score = 0;

    // CD debuff (e.g. Scorched Horizon): each DPS unit with non-zero CD scaling is penalized
    // when the boss's CD debuff exceeds the team's total CD buff supply.
    // Penalty = shortfall × CD_DEBUFF_PER_UNIT, where shortfall = max(0, cdBaseline - effectiveCd).
    // effectiveCd = cdBaseline + teamCdSupply - cdDebuff.
    if (cdDebuffVal > 0) {
        const teamCdSupply = team.reduce((sum, u) =>
            sum + resolveConditionalValue(u.mechanics?.buffs?.cd, { team, self: u, consumer: null }), 0);
        for (const unit of dpsUnits) {
            const cdBaseline = w(getEffectiveScaling(unit).cd);
            if (cdBaseline > 0) {
                const effectiveCd = cdBaseline + teamCdSupply - cdDebuffVal;
                const shortfall = Math.max(0, cdBaseline - effectiveCd);
                if (shortfall > 0) {
                    const penalty = (shortfall * BOSS_WEAK.CD_DEBUFF_PER_UNIT);
                    score -= penalty;
                    if (debug) console.log(`    Boss CD debuff: ${unit.name} baseline=${cdBaseline} supply=${teamCdSupply} effective=${effectiveCd.toFixed(1)} shortfall=${shortfall.toFixed(1)} → -${fmtPts(penalty)}`);
                }
            }
        }
    }

    // Daze debuff (e.g. Notorious Dead End Butcher): penalizes attack/rupture teams whose
    // stun windows are harder to trigger. High-daze stunners mitigate the effect. Anomaly
    // teams are not penalized — their damage is less window-dependent. The penalty is not a
    // hard anti-shill and can be fully mitigated by bringing a high-daze stunner.
    const dazeDebuffVal = w(boss.mechanics?.debuffs?.daze);
    if (dazeDebuffVal > 0) {
        const teamDazeSupply = team.reduce((sum, u) => sum + getSupplierDaze(u), 0);
        const shortfall = Math.max(0, dazeDebuffVal - teamDazeSupply);
        if (shortfall > 0) {
            for (const unit of dpsUnits) {
                const roles = getEffectiveRoles(unit);
                // Attack/rupture/armorer want stun windows (armorer's Maim is stun-assisted);
                // anomaly damage is less window-dependent and is not penalized.
                const isWindowDependent = roles.includes('attack') || roles.includes('rupture') || roles.includes('armorer');
                if (!isWindowDependent || isStunlessUnit(unit)) continue;
                const penalty = (shortfall * BOSS_WEAK.DAZE_DEBUFF_PER_UNIT);
                score -= penalty;
                if (debug) console.log(`    Boss daze debuff: ${unit.name} supply=${teamDazeSupply} shortfall=${shortfall.toFixed(1)} → -${fmtPts(penalty)}`);
            }
        }
    }

    // Buildup debuff (e.g. Infernal Revenant): each proccing anomaly carry pays for what its
    // teammates' buildup buffs leave unoffset. Its own buff does not count; a pseudo-anomaly
    // stunner (Nangong) is not a carry. [WEAK-03]
    if (buildupDebuffVal > 0) {
        for (const unit of dpsUnits) {
            if (!unit.tags.includes('anomaly') || getBuffRelevance('buildup', unit) <= 0) continue;
            const shortfall = buildupShortfall(unit, team, buildupDebuffVal);
            if (shortfall <= 0) continue;
            const penalty = (shortfall * BOSS_WEAK.BUILDUP_DEBUFF_PER_UNIT);
            score -= penalty;
            if (debug) console.log(`    Boss buildup debuff: ${unit.name} shortfall=${shortfall.toFixed(1)} → -${fmtPts(penalty)}`);
        }
    }


    return score;
}

// L3: counter-assist value against the boss's control skills. [CTR-01]
function scoreControlSkills(team, boss, ctx) {
    const { debug } = ctx;
    let score = 0;

    // Control skills (e.g. Discordant Solo): a Counter Assist intercepts a control skill and turns
    // it into a simple quicktime event, so its value rises with how many the boss uses. Scales
    // per counter-assister with a steep falloff — a second interceptor helps a little, a third
    // not at all. Pure bonus: teams without one are unaffected. [CTR-01]
    const controlCount = getBossControl(boss);
    if (controlCount > 0) {
        const counterAssisters = team.filter(hasCounterAssist);
        counterAssisters.forEach((unit, i) => {
            const falloff = COUNTER_ASSIST_FALLOFF[i] ?? 0;
            if (falloff === 0) return;
            const bonus = (controlCount * BOSS_WEAK.CONTROL_QUICKTIME * falloff);
            score += bonus;
            if (debug) console.log(`    Boss control skills (${controlCount}): ${unit.name} quicktime intercept → +${fmtPts(bonus)}${i > 0 ? ` (×${falloff})` : ''}`);
        });
    }

    return score;
}

// L3: carry terms that sit beside the element factor: variant premium and titled off-shill.
function scoreCarryElementTerms(team, boss, ctx) {
    const { debug, bossWeaknesses, dpsUnits } = ctx;
    let score = 0;

    // DPS element is the team element factor, applied to the total, not an L3 points term. [ELEM-01]
    for (const unit of dpsUnits) {
        // A full variant match on a primary carry earns the flat premium. [WEAK-01]
        if (isVariantWeaknessMatch(bossWeaknesses, unit) && !hasSubDPSRole(unit)) {
            score += VARIANT_WEAKNESS_PREMIUM;
            if (debug) console.log(`    ${unit.name} variant match (${getElementVariant(unit)}): +${VARIANT_WEAKNESS_PREMIUM}`);
        }
    }

    return score;
}

// L3: a stunner's element against the boss.
function scoreStunnerElement(team, boss, ctx) {
    const { debug, bossWeaknesses, bossResistances, stunUnits } = ctx;
    let score = 0;

    for (const unit of stunUnits) {
        const element = getElement(unit);
        if (bossResistances.includes(element)) {
            score -= 80;
            if (debug) console.log(`    ${unit.name} stun element resisted: -80`);
        }
        const stunWkFactor = bossWeaknessFactor(bossWeaknesses, unit); // [WEAK-01]
        if (stunWkFactor > 0) {
            const util = computeBuffUtilization(unit, team);
            const scaledBonus = (15 * util * stunWkFactor);
            score += scaledBonus;
            if (debug) console.log(`    ${unit.name} stun on-element: +${fmtPts(scaledBonus)} (util ${Math.round(util * 100)}%)`);
        } else if (!bossResistances.includes(element) && bossWeaknesses.length > 0) {
            // NO PENALTY for an off-element stunner: an on-element stunner's damage is amplified
            // by the boss's weakness, but the absence of that bonus is not a loss to charge for.
            // See documentation/notes/adjudications.md ("The Evelyn stunner ladder on fire-weak
            // Pompey"). A resisted element still costs 80 above — that is a real damage loss.
            const penalty = 0;
            score -= penalty;
            if (debug) console.log(`    ${unit.name} stun off-element: no penalty`);
        }
    }

    return score;
}

// L3: a non-DPS unit whose activated pseudo-role the boss rates below 0.
const PSEUDO_ROLE_DISFAVOR_PER_POINT = 15;
function scorePseudoRoleAnti(team, boss, ctx) {
    const { debug } = ctx;
    let score = 0;

    const disfavored = Object.entries(getBossShillRatings(boss)).filter(([, r]) => r < 0);
    for (const unit of team) {
        if (isDPS(unit)) continue;
        const activatedRoles = unit._activatedRoles || [];
        for (const [antiType, rating] of disfavored) {
            if (activatedRoles.includes(antiType) && !unit.tags.includes(antiType)) {
                const penalty = PSEUDO_ROLE_DISFAVOR_PER_POINT * -rating;
                score -= penalty;
                if (debug) console.log(`    ${unit.name} pseudo-role '${antiType}' rated ${rating} by the boss: -${penalty}`);
            }
        }
    }

    return score;
}

// L3: defense on-element, support/defense damage resisted, and extra defensive assists.
function scoreSupportSide(team, boss, ctx) {
    const { debug, bossWeaknesses, bossResistances, defenseUnits } = ctx;
    let score = 0;

    for (const unit of defenseUnits) {
        const element = getElement(unit);
        const defWkFactor = bossWeaknessFactor(bossWeaknesses, unit); // [WEAK-01]
        if (defWkFactor > 0) {
            const defBonus = (3 * defWkFactor);
            score += defBonus;
            if (debug) console.log(`    ${unit.name} defense on-element: +${fmtPts(defBonus)}`);
        }
    }

    // --- Damage-relevant resistance for support/defense units ---
    for (const unit of team) {
        const element = getElement(unit);
        if (!bossResistances.includes(element)) continue;
        if (!isEffectiveSupport(unit) && !isEffectiveDefense(unit)) continue;
        const damage = unit.mechanics?.damage || {};
        const maxDamage = Math.max(0, ...Object.values(damage).map(v =>
            typeof v === 'object' ? Math.max(...Object.values(v).map(Number)) : Number(v) || 0
        ));
        if (maxDamage > 1) {
            const penalty = (maxDamage * 8);
            score -= penalty;
            if (debug) console.log(`    ${unit.name} damage-relevant resistance: -${fmtPts(penalty)} (damage ${maxDamage})`);
        }
    }

    // --- Defensive assist bonus ---
    const { required, defensive } = getDefensiveAssistRotation(boss, team);
    if (required >= 2) {
        const extra = defensive - required;
        if (extra > 0) {
            score += extra * 3;
            if (debug) console.log(`    Extra defensive assists: +${extra * 3}`);
        }
    }

    return score;
}

// LAYER 4: MECHANICAL SYNERGY

// --- Baseline Affinity ---

// One price for a crit or generic-damage buff, whoever supplies it — a teammate or the unit's own kit. [BUFF-09]
const STAT_BUFF_MULT = { cr: MULT.CR_BUFF, cd: MULT.CD_BUFF };
const SELF_BUFF_KEYS = new Set([...Object.keys(STAT_BUFF_MULT), 'dmg']);

// Generic damage lands on any DPS, never misses.
function priceDmgBuff(weight, consumer) {
    return isDPSByRoles(getEffectiveRoles(consumer)) ? w(weight) * MULT.DMG_BUFF : 0;
}

function priceStatBuff(key, weight, consumer) {
    if (key === 'dmg') return priceDmgBuff(weight, consumer);
    const cw = resolveBaselineWeight(consumer, key);
    return cw > 0 ? w(weight) * cw * STAT_BUFF_MULT[key] : 0;
}

// A unit's own self-targeted buffs, priced exactly as the same buff from a teammate. [BUFF-09]
function scoreSelfBuffs(unit, debug) {
    let score = 0;
    for (const [key, weight] of Object.entries(unit._resolvedSelfBuffs || {})) {
        const val = priceStatBuff(key, weight, unit);
        if (debug && val > 0) console.log(`      ${unit.name} (self): ${key}: ${val.toFixed(1)}`);
        score += val;
    }
    return score;
}

// The L2 carry bonus down to T1, then a straight line to 0 at T3. [COMP-01]
function fitTierCredit(tier) {
    if (tier <= 0.5) return 40 - tier * 10;
    return Math.max(0, 18 - 9 * (tier - 1));
}

// Declared scaling weights only, meta-flags included; `codependent` is not a weight, and
// `quick-assists` is a small always-landing need, not an appetite. [COMP-01]
const CONVENTIONAL_FIT_NEED_FULL = 2;
function declaredNeedLoad(unit) {
    let load = 0;
    for (const [key, spec] of Object.entries(unit.mechanics?.scaling || {})) {
        if (key === 'codependent' || key === 'quick-assists' || key === 'dominant') continue;
        load += maxConditionalValue(spec);
    }
    return load;
}

// A plain attacker with a fit stunner and a fit support is paid for doing the job. [COMP-01]
function scoreConventionalFit(consumer, team, debug) {
    const parts = conventionalAttackParts(team);
    if (!parts || parts.carry !== consumer || mandatesDualCarry(consumer)) return 0;
    const damage = consumer._resolvedDamage || consumer.mechanics?.damage || {};
    const rawDamage = consumer.mechanics?.damage || {};
    if (w(damage.totalize) > 0 || Object.values(rawDamage).some(isTeamScopedConditional)) return 0;
    const fits = u => getArchetypeFit(u, consumer) !== 'avoided';
    if (!parts.stunners.some(u => getStunInfraWeight(u) > 0 && fits(u))) return 0;
    if (!parts.supports.some(fits)) return 0;
    const needFactor = 1 - Math.min(1, declaredNeedLoad(consumer) / CONVENTIONAL_FIT_NEED_FULL);
    const score = fitTierCredit(scoringTier(consumer)) * needFactor * MULT.CONVENTIONAL_FIT;
    if (debug && score > 0) console.log(`      ${consumer.name} (conventional fit): ${score.toFixed(1)}`);
    return score;
}

// A rupture carry with a fit stunner and a fit support is paid for a no-fuss job, on rupture's own
// scale. Same principle as the conventional-fit credit, but a gentle taper below T1. [COMP-05]
const RUPTURE_NO_FUSS_CREDIT = 50;
const RUPTURE_NO_FUSS_TAPER = 5;
function ruptureFitCredit(tier) {
    return RUPTURE_NO_FUSS_CREDIT - RUPTURE_NO_FUSS_TAPER * Math.max(0, tier - 1);
}
// Asking for one chain is no fuss, nor is a gating need the carry feeds itself. [COMP-05]
function ruptureNeedLoad(unit) {
    let load = 0;
    for (const [key, spec] of Object.entries(unit.mechanics?.scaling || {})) {
        if (key === 'codependent' || key === 'quick-assists' || key === 'dominant') continue;
        const weight = maxConditionalValue(spec);
        if (key === 'chains' && weight <= 1) continue;
        if (RARE_GATING_NEEDS.has(key) && w(unit.mechanics?.utility?.[key]) >= weight) continue;
        load += weight;
    }
    return load;
}
function scoreRuptureFit(consumer, team, boss, debug) {
    const carryOnly = u => !isEffectiveSupport(u) && !isEffectiveDefense(u) && !isStun(u);
    if (!isRupture(consumer) || !carryOnly(consumer)) return 0;
    if (team.some(u => u !== consumer && carryOnly(u) && isDPS(u))) return 0;
    const fits = u => getArchetypeFit(u, consumer) !== 'avoided';
    if (!team.some(u => isStun(u) && getStunInfraWeight(u) > 0 && fits(u))) return 0;
    if (!team.some(u => (isEffectiveSupport(u) || isEffectiveDefense(u)) && fits(u))) return 0;
    const needFactor = 1 - Math.min(1, ruptureNeedLoad(consumer) / CONVENTIONAL_FIT_NEED_FULL);
    const score = ruptureFitCredit(scoringTier(consumer)) * needFactor;
    if (debug && score > 0) console.log(`      ${consumer.name} (rupture no-fuss fit): ${score.toFixed(1)}`);
    return score;
}

function scoreBaselineAffinity(supplier, consumer, debug, options = {}) {
    let score = 0;
    // Resolve conditional buff/debuff values against THIS (supplier, consumer) pair so
    // recipient-scoped (role) conditionals route correctly per teammate.
    const _ctx = { team: options.team || [], self: supplier, consumer };
    const supplierBuffs = resolveValueMap(supplier.mechanics?.buffs, _ctx);
    const supplierDebuffs = resolveValueMap(supplier.mechanics?.debuffs, _ctx);
    const consumerRoles = getEffectiveRoles(consumer);
    const consumerElement = getElement(consumer);
    const firedCategories = new Set();
    const dbg = (cat, val) => {
        if (val > 0) firedCategories.add(cat);
        if (debug && val > 0) console.log(`        ${cat}: ${val.toFixed(1)}`);
    };

    // ATK buffs → all DPS (supports conditional buffs)
    const effectiveAtk = supplierBuffs.atk || 0;
    if (effectiveAtk > 0) {
        const cw = resolveBaselineWeight(consumer, 'atk');
        if (cw > 0) {
            const atkEfficiency = consumerRoles.includes('rupture') ? RUPTURE_ATK_EFFICIENCY
                : consumerRoles.includes('armorer') ? ARMORER_ATK_EFFICIENCY
                : 1;
            const supply = effectiveAtk * atkEfficiency;
            const val = supply * cw * MULT.ATK_BUFF;
            score += val;
            dbg('atk', val);
        }
    }

    // Anomaly BUILDUP buffs (Yuzuha, Nangong, Remielle, Velina) → anomaly agents.
    // Buildup is the rate at which procs accrue. It is NOT proc damage — that is
    // `buffs["anomaly:<element>"]`, a separate key. [BUFF-05]
    // Lumen is excluded: buildup is a buff to how fast PROCS land, and Remielle fills no gauge
    // and procs nothing at all. Same reasoning as [LUM-02], different key. [BUFF-07]
    if (supplierBuffs.buildup && consumerRoles.includes('anomaly') && !isNativeLumen(consumer)) {
        // Flat. The gate is the whole question — does this consumer proc anomalies at all — and
        // once it passes, a buildup buff is a buildup buff. It used to be multiplied by an
        // invented "anomaly affinity" weight read off the consumer's `scaling.am`/`scaling.ap`,
        // which meant a Mastery CONVERTER collected 1.5x on a buff that has nothing to do with
        // conversion. The old weight of 2 for an ordinary anomaly agent is folded into the rate,
        // so the common case is unchanged. [BUFF-07]
        const val = w(supplierBuffs.buildup) * ANOMALY_BUFF_CONSUMER_WEIGHT * MULT.BUILDUP_BUFF;
        score += val;
        dbg('buildup', val);
    }

    // Element-scoped anomaly buffs: extra damage against enemies afflicted with that element's
    // anomaly, and on the procs themselves. Grace and Rina (electric) are how monoshock is meant
    // to pay off — Harumasa scales on shock procs and these two make each one hit harder. Jane
    // is the physical case.
    //
    // Gated on the TEAM actually landing that element, not on the consumer's own element: the
    // buff is about the state of the target, so anyone hitting a shocked enemy benefits. That is
    // also how it reaches a vortex — a vortex's damage IS proc damage, so buffing the proc
    // buffs the vortex built on it, which is what Jane really does. [BUFF-05]
    for (const [buffKey, buffVal] of Object.entries(supplierBuffs)) {
        const parsed = parseAnomalyBuffKey(buffKey);
        if (!parsed) continue;
        const { element, crit } = parsed;
        const team = options?.team ?? [];
        const consumerCovered = [...getProcElements(consumer)].some(el => anomalyBuffCovers(element, el));
        if (crit) {
            // Anomaly crit lands on a covered element's anomaly DAMAGE, not on anyone hitting an
            // afflicted target. Luminize counts as anomaly damage of the morph target. [BUFF-10]
            if (isNativeLumen(consumer)) {
                const luminize = damageOfClass(consumer, 'luminize') / 3;
                if (luminize <= 0 || !anomalyBuffCovers(element, getElement(consumer) ?? '')) continue;
                const val = w(buffVal) * luminize * MULT.ANOMALY_CRIT_LUMINIZE;
                score += val;
                dbg(`${buffKey}→luminize`, val);
                continue;
            }
            if (!consumerCovered) continue;
        } else {
            let teamLandsElement = false;
            for (const u of team) {
                if ([...getProcElements(u)].some(el => anomalyBuffCovers(element, el))) { teamLandsElement = true; break; }
            }
            if (!teamLandsElement) continue;
        }
        // Skip a consumer whose proc damage is already realised as vortex: the vortex payout
        // amplifies itself by this same buff, so paying here too would count one buff twice on
        // the same damage. A consumer with no vortex (Remielle, or Harumasa in a monoshock team)
        // has proc damage counted nowhere else, so it is paid here. [BUFF-05]
        //
        // The WIND ENABLER is the exception, and it is not a carve-out — it is the same rule
        // applied to a payout that changed. She is credited for CREATING vortex events, not for
        // their damage, so her half no longer scales by this buff [VTX-05] — there is nothing
        // left to double count. And she unambiguously procs: a proc is a proc whether it is wind
        // or one of the original elements, and being the static half of a vortex does not mean
        // she did not make one. Without this her own proc damage is priced nowhere at all.
        const consumerReaction = options?.reactions?.get(consumer);
        if (consumerReaction?.vortexTier > 0) {
            if (!consumerReaction.isWindEnabler) continue;
            // ...and only for a buff that actually covers HER procs. The bare key is every
            // element and reaches them; `anomaly:physical` does not buff a wind proc just
            // because a teammate is landing physical elsewhere on the target.
            if (!consumerCovered) continue;
        }
        // Lumen never touches an anomaly gauge in either direction, and luminize runs strictly
        // on Proficiency, so no proc-damage buff reaches Remielle by any route. [LUM-02]
        if (isNativeLumen(consumer)) continue;
        const cw = getBasicDamage(consumer) / 3;
        if (cw <= 0) continue;
        // A disorder consumes the proc a crit would land on. [BUFF-10]
        const persistence = crit ? computeProcPersistence(team, options?.boss) : 1;
        const val = w(buffVal) * cw * MULT.ANOMALY_ELEMENT_BUFF * persistence;
        score += val;
        dbg(buffKey, val);
    }

    // Disorder damage buff → anomaly agents, only when team generates disorders
    // On vortex bosses, natural disorders are suppressed; discount proportionally
    if (supplierBuffs.disorders && options?.hasDisorderGeneration) {
        const discount = options?.disorderBuffDiscount ?? 1;
        // Gated on whether this consumer can actually contribute to a disorder on THIS team,
        // which is what the reaction set already answers. Flat once it does. [BUFF-07]
        if (discount > 0 && options?.reactions?.get(consumer)?.hasDisorder) {
            const val = w(supplierBuffs.disorders) * ANOMALY_BUFF_CONSUMER_WEIGHT * MULT.BUILDUP_BUFF * discount;
            score += val;
            dbg('disorder-buff', val);
        }
    }

    // Vortex buff → anomaly agents that actually generate vortex reactions this fight.
    // Tier-scaled so ice-vortex consumers (Promeia) benefit more than lower-tier ones.
    if (supplierBuffs.vortex) {
        const reaction = options?.reactions?.get(consumer);
        if (reaction?.vortexTier > 0) {
            // Flat, gated on whether this consumer contributes to a vortex on this team. Owner:
            // the buff "directly buffs the final post-calc damage of the vortex, regardless of
            // how it was caused. It is a flat percentage, not tiered based on element or AP."
            // It used to be scaled by BOTH the element tier and the affinity weight, so it came
            // out 3x apart between an ice team and an ether one — charging the element a third
            // time and the Mastery appetite a second. [BUFF-07]
            const val = w(supplierBuffs.vortex) * MULT.VORTEX_BUFF;
            score += val;
            dbg('vortex-buff', val);
        }
    }

    // Sheer buffs → rupture agents
    if (supplierBuffs.sheer) {
        const cw = resolveBaselineWeight(consumer, 'sheer');
        if (cw > 0) {
            const val = w(supplierBuffs.sheer) * cw * MULT.SHEER_BUFF;
            score += val;
            dbg('sheer', val);
        }
    }

    // Laceration buffs → armorers. The armorer analogue of the sheer block above.
    if (supplierBuffs.laceration) {
        const cw = resolveBaselineWeight(consumer, 'laceration');
        if (cw > 0) {
            const val = w(supplierBuffs.laceration) * cw * MULT.LACERATION_BUFF;
            score += val;
            dbg('laceration', val);
        }
    }

    // A carry barred by defense spends shred and PEN getting past it; the shill factor pays for
    // that, so L4 does not. [SHILL-06]
    const defenseSpent = isDefenseBarred(consumer, options?.boss);

    // PEN buffs → non-rupture DPS
    if (supplierBuffs.pen && !defenseSpent) {
        const cw = resolveBaselineWeight(consumer, 'pen');
        if (cw > 0) {
            const discount = options?.antiRupture ? 0.5 : 1;
            const val = w(supplierBuffs.pen) * cw * MULT.PEN_BUFF * discount;
            score += val;
            dbg('pen', val);
        }
    }

    // CR and CD buffs → attackers and rupture
    for (const key of ['cr', 'cd']) {
        if (!supplierBuffs[key]) continue;
        const val = priceStatBuff(key, supplierBuffs[key], consumer);
        if (val > 0) {
            score += val;
            dbg(key, val);
        }
    }

    // DEF buffs → consumers that scale with DEF (armorers + generic defense-DPS units).
    // DEF is the armorer's primary stat, so it carries a dedicated (higher) multiplier.
    if (supplierBuffs.def) {
        const cw = resolveBaselineWeight(consumer, 'def');
        if (cw > 0) {
            const val = w(supplierBuffs.def) * cw * MULT.DEF_BUFF;
            score += val;
            dbg('def', val);
        }
    }

    // Stun-multiplier buffs → all DPS
    if (supplierBuffs['stun-multiplier']) {
        const cw = isDPSByRoles(consumerRoles) ? 1 : 0;
        if (cw > 0) {
            const val = stunMultiplierWeight(supplierBuffs['stun-multiplier']) * cw * MULT.STUN_MULT_BUFF;
            score += val;
            dbg('stun-multiplier', val);
        }
    }

    // Generic damage buff/debuff → all DPS, always lands. Debuff worth slightly less
    // (single-enemy vs team-wide). This is the whole point of Koleda's rework.
    if (isDPSByRoles(consumerRoles)) {
        if (supplierBuffs.dmg) {
            const val = priceDmgBuff(supplierBuffs.dmg, consumer);
            score += val;
            dbg('dmg', val);
        }
        if (supplierDebuffs.dmg) {
            const val = w(supplierDebuffs.dmg) * MULT.DMG_DEBUFF;
            score += val;
            dbg('dmg-debuff', val);
        }
    }

    // Defense debuffs → non-rupture DPS and stunners
    if (supplierDebuffs.defense && !defenseSpent) {
        const cw = resolveBaselineWeight(consumer, 'defense');
        if (cw > 0) {
            const discount = options?.antiRupture ? 0.5 : 1;
            const val = w(supplierDebuffs.defense) * cw * MULT.DEFENSE_DEBUFF * discount;
            score += val;
            dbg('defense', val);
        }
    }

    // Element buffs → matching-element DPS and stunners
    for (const elem of ELEMENTS) {
        if (supplierBuffs[elem] && consumerElement === elem) {
            const cw = resolveBaselineWeight(consumer, 'element');
            if (cw > 0) {
                const val = w(supplierBuffs[elem]) * cw * MULT.ELEMENT_BUFF;
                score += val;
                dbg(`element-buff(${elem})`, val);
            }
        }
    }

    // Element debuffs → matching-element DPS and stunners
    for (const elem of ELEMENTS) {
        if (supplierDebuffs[elem] && consumerElement === elem) {
            const cw = resolveBaselineWeight(consumer, 'element');
            if (cw > 0) {
                const val = w(supplierDebuffs[elem]) * cw * MULT.ELEMENT_DEBUFF;
                score += val;
                dbg(`element-debuff(${elem})`, val);
            }
        }
    }

    // Stun infrastructure → non-stunless attackers and rupture
    const infraWeight = getStunInfraWeight(supplier);
    if (infraWeight > 0) {
        const cw = resolveBaselineWeight(consumer, 'stun-infra');
        if (cw > 0) {
            const val = infraWeight * cw * MULT.STUN_INFRA;
            score += val;
            dbg('stun-infra', val);
        }
    }

    // Recovery debuffs → all DPS (non-stunless), proportional to burst potential
    // Chains scaling: longer stun windows = more chains
    // Totalize reaches this through burst weight only, like any other burst instrument. [COMP-02]
    if (supplierDebuffs.recovery) {
        if (!isStunlessUnit(consumer) && isDPSByRoles(consumerRoles)) {
            const burstWeight = getMaxBurstWeight(consumer);
            const chainsScaling = w(consumer.mechanics?.scaling?.chains);
            const recoveryScaling = w(consumer.mechanics?.scaling?.recovery);
            // A GREEDY carry (>= 2) gets more out of a longer window than anyone else, at a share of
            // its greed: the full greed over-credited greedy carries beside recovery stunners. [SCAL-03]
            const team = options?.team ?? [supplier, consumer];
            const greedBonus = (getGreed(consumer) >= 2 && canExploitLongWindow(consumer, team))
                ? getGreed(consumer) * GREED_RECOVERY_SHARE : 0;
            // A longer window is one benefit: chains and greed are two reasons to want it, so only
            // the stronger counts. scaling.recovery is a direct need for the debuff and adds. [SCAL-03]
            const effectiveBurst = burstWeight + recoveryScaling + Math.max(chainsScaling, greedBonus);
            const val = w(supplierDebuffs.recovery) * effectiveBurst * MULT.RECOVERY_DEBUFF;
            score += val;
            dbg('recovery', val);
        }
    }

    // Ultimates provision → primary DPS only (subdps don't consume the burst window), priced by
    // the consumer's ultimate MAGNITUDE. A weak ultimate yields magnitude 0 and self-zeroes; a
    // conditional `ultimate:strong` lifts it via _resolvedDamage (Pyrois's wind case). See
    // documentation/engine/l4-components.md and documentation/engine/ultimates-two-channel.md.
    const supplierUtility = resolveValueMap(supplier.mechanics?.utility, _ctx);
    const ultimatesWeight = w(supplierUtility.ultimates);
    if (ultimatesWeight > 0 && isDPSByRoles(consumerRoles) && !hasSubDPSRole(consumer)) {
        // A greedy ultimate-scaler wants the extra ultimate inside its contested window. [ULT-03]
        const cScal = getEffectiveScaling(consumer);
        const greedyUlt = w(cScal.ultimates) > 0 && w(cScal.greedy) >= 3 ? GREEDY_ULTIMATE_PROVISION : 1;
        const val = ultimatesWeight * getUltimateMagnitude(consumer) * MULT.ULTIMATES_PROVISION * greedyUlt;
        score += val;
        dbg('ultimates', val);
    }

    // Chain provision -> the primary DPS only: free chains are a limited resource, routed to the
    // carry like a free ultimate, never paid again to a sub-DPS. [SCORE-156]
    const chainsWeight = w(supplierUtility.chains);
    if (chainsWeight > 0 && isDPSByRoles(consumerRoles) && !hasSubDPSRole(consumer)) {
        const val = chainsWeight * getChainMagnitude(consumer) * MULT.CHAINS_PROVISION;
        if (val > 0) {
            score += val;
            dbg('chains', val);
        }
    }

    // Chain damage BUFF (Koleda, Ju Fufu) -> any DPS, priced by buff percentage and chain MAGNITUDE. Unlike
    // the provision above this lands on every DPS, since it multiplies chains the carry already
    // has. Rated at its own MULT.CHAINS_BUFF dial, not the provision rate. [BUFF-03]
    // A sub-DPS stunner (Norma) takes it at the sub-DPS damage share, not as a carry. [BUFF-11]
    const chainBuffWeight = w(supplierBuffs.chains);
    if (chainBuffWeight > 0) {
        // A stunless carry rarely sees a stun, and chains only follow a stun. [BUFF-17]
        const share = (isDPSByRoles(consumerRoles) ? 1 : CD_WEAK_SUBDPS_SHARE)
            * (isStunlessUnit(consumer) ? STUNLESS_CHAIN_BUFF_SHARE : 1);
        // A percentage buff is worth more to a carry that throws more chains. [BUFF-18]
        const centrality = CHAIN_BUFF_CENTRALITY[Math.min(3, w(getEffectiveScaling(consumer).chains))] ?? CHAIN_BUFF_CENTRALITY[0];
        const val = (CHAIN_BUFF_WORTH[Math.min(4, chainBuffWeight)] ?? chainBuffWeight) * getChainMagnitude(consumer) * MULT.CHAINS_BUFF * share * centrality;
        if (val > 0) {
            score += val;
            dbg('chain-buff', val);
        }
    }

    // Ultimate damage BUFF (Ju Fufu's `buffs.ultimates`) -> anyone with an ultimate worth buffing,
    // priced by frequency, at the consumer's share. [BUFF-13]
    const ultBuffWeight = w(supplierBuffs.ultimates);
    if (ultBuffWeight > 0) {
        const val = ultBuffWeight * ultimateBuffWorth(consumer) * MULT.ULTIMATES_BUFF * ultimateBuffShare(consumer);
        if (val > 0) {
            score += val;
            dbg('ultimate-buff', val);
        }
    }

    return { score, firedCategories };
}

// --- Need Fulfillment ---

function scoreNeedFulfillment(supplier, consumer, debug, options = {}) {
    let score = 0;
    const scaling = getEffectiveScaling(consumer);
    const _ctx = { team: options.team || [], self: supplier, consumer };
    const supplierBuffs = resolveValueMap(supplier.mechanics?.buffs, _ctx);
    const supplierDebuffs = resolveValueMap(supplier.mechanics?.debuffs, _ctx);
    const supplierUtility = resolveValueMap(supplier.mechanics?.utility, _ctx);

    const converts = consumer.mechanics?.converts;
    const replaces = supplier.mechanics?.replaces;

    for (const key of NEED_FULFILLMENT_KEYS) {
        const scalingWeight = w(scaling[key]);
        if (scalingWeight === 0) continue;

        // Disorders are priced ONCE, team-wide, in the L4 team-level section rather than per
        // supplier — see documentation/concepts/disorder-supply.md. No unit `converts` or
        // `replaces` disorders, so those branches lose nothing.
        if (key === 'disorders') continue;

        // A BUFF NAMED AFTER A PROVISION KEY IS NOT A PROVISION (the Koleda case — see
        // documentation/data-model/mechanics-overview.md). The buff form is priced in
        // scoreBaselineAffinity instead.
        const buffIsDamageBuff = PROVISION_KEYS_BUFFED_AS_DAMAGE.has(key);
        // Provisioned chains go to the primary DPS, so a sub-DPS's own chain need is not fed by them. [SCORE-156]
        const provisionReaches = !(key === 'chains' && hasSubDPSRole(consumer));
        let supplyWeight = Math.max(
            buffIsDamageBuff ? 0 : w(supplierBuffs[key]),
            w(supplierDebuffs[key]),
            provisionReaches ? w(supplierUtility[key]) : 0
        );

        // Consumer-side conversion: if consumer converts X→Y, supplier's X provision
        // augments effective Y supply (e.g., Norma converts QA→chain, so QA supply also
        // counts as chain supply for need fulfillment)
        if (converts) {
            for (const [inputKey, outputKey] of Object.entries(converts)) {
                if (outputKey === key) {
                    const convertedSupply = Math.max(
                        w(supplierBuffs[inputKey]),
                        w(supplierDebuffs[inputKey]),
                        w(supplierUtility[inputKey])
                    );
                    supplyWeight = Math.max(supplyWeight, convertedSupply);
                }
            }
        }

        // A declared quick-assist need is met once, by the best supplier, up to what it asks. [COMP-03]
        if (key === 'quick-assists' && supplyWeight > 0 && consumer.mechanics?.scaling?.['quick-assists'] != null) {
            const qa = u => w(resolveValueMap(u.mechanics?.utility, { team: options.team || [], self: u, consumer })['quick-assists']);
            const others = (options.team || []).filter(u => u !== consumer);
            const top = Math.max(...others.map(qa));
            const best = others.find(u => qa(u) === top);
            supplyWeight = best === supplier ? Math.min(supplyWeight, scalingWeight) : 0;
        }
        if (supplyWeight > 0) {
            const coverage = Math.min(1, supplyWeight / scalingWeight);
            let fulfillment = coverage;
            if (FRACTIONAL_COVERAGE_KEYS.has(key)) {
                // Fraction of the need met; see FRACTIONAL_COVERAGE_KEYS. Continuous at coverage
                // 1, so there is no cliff where supply happens to match scaling exactly.
                fulfillment *= coverage;
            } else if (supplyWeight < scalingWeight) {
                // Undersupply is worse than linear: partially meeting a need (e.g. Lucia's
                // veils:1 for YSG's veils:2) helps, but not enough to do the job.
                fulfillment *= UNDERSUPPLY_FACTOR;
            }
            const keyMult = (NEED_KEY_MULT[key] ?? MULT.NEED_FULFILLMENT)
                * (key === 'chains' ? (CHAIN_NEED_RATE_BY_WEIGHT[Math.min(3, scalingWeight)] ?? 1) : 1);
            const val = supplyWeight * scalingWeight * keyMult * fulfillment;
            score += val;
            if (debug) console.log(`        need(${key}): ${val.toFixed(1)}${coverage < 1 ? ` (covers ${Math.round(coverage * 100)}%)` : ''}`);
        }

        // Supplier-side replacement: if supplier provides X which replaces consumer's Y,
        // reduces effective Y supply (e.g., Dialyn's ultimates replace chains)
        if (replaces) {
            for (const [costKey, providedKey] of Object.entries(replaces)) {
                if (costKey !== key) continue;
                const provisionWeight = w(supplierUtility[providedKey] ?? supplierBuffs[providedKey]);
                if (provisionWeight <= 0) continue;
                const fulfillment = Math.min(1, provisionWeight / scalingWeight);
                const penalty = provisionWeight * scalingWeight * MULT.REPLACEMENT_COST * fulfillment;
                score -= penalty;
                if (debug) console.log(`        replace-cost(${providedKey}->${costKey}): -${penalty.toFixed(1)}`);
            }
        }
    }

    const scalingAttacker = w(scaling.attacker);
    if (scalingAttacker > 0) {
        const supplierRoles = getEffectiveRoles(supplier);
        // Only a non-dominant attacker feeds it: a dominant one wants to be the carry. [SCAL-10]
        if (supplierRoles.includes('attack') && supplier.mechanics?.scaling?.dominant !== true) {
            const val = scalingAttacker * MULT.NEED_FULFILLMENT;
            score += val;
            if (debug) console.log(`        need(attacker-role): ${val.toFixed(1)}`);
        }
    }

    // DAMAGE-TYPE BUFFS: the supplier buffs a damage type the consumer actually deals (Orphie's
    // `buffs.aftershock` onto Trigger's `damage.aftershock`). NOT a need or provision channel —
    // supplier side reads `buffs`, consumer side reads `damage`, no `scaling.<type>` involved.
    // See documentation/data-model/mechanics-overview.md. Polarity is a subclass of disorders:
    // buffs.disorders also satisfies damage.polarity.
    const consumerDamage = consumer._resolvedDamage || consumer.mechanics?.damage || {};
    for (const [damageType, damageWeight] of Object.entries(consumerDamage)) {
        const dw = w(damageWeight);
        if (dw === 0) continue;
        let buffWeight = w(supplierBuffs[damageType]);
        // A buff on the general class satisfies any subclass of it: Promeia's `buffs.abloom`
        // must still reach Velina's `damage['abloom:free']`. [CLS-01]
        const damageClass = classifierBase(damageType);
        if (damageClass !== damageType) {
            buffWeight = Math.max(buffWeight, w(supplierBuffs[damageClass]));
        }
        // Buffing an ability that needs a live proc is worth less on a team that keeps clearing
        // them. `abloom:free` is exempt — it fires whether or not a proc is standing.
        let procScale = 1;
        if (damageClass === 'abloom' && damageType !== 'abloom:free') {
            procScale = computeProcPersistence(options?.team || [], options?.boss);
        }
        if (damageType === 'polarity') {
            buffWeight = Math.max(buffWeight, w(supplierBuffs.disorders));
        }
        // Consumer-side conversion: if consumer converts X→Y, supplier's X provision
        // also counts as supply for Y damage type
        if (converts) {
            for (const [inputKey, outputKey] of Object.entries(converts)) {
                if (outputKey === damageType) {
                    const convertedSupply = Math.max(
                        w(supplierBuffs[inputKey]),
                        w(supplierUtility[inputKey])
                    );
                    buffWeight = Math.max(buffWeight, convertedSupply);
                }
            }
        }
        if (buffWeight > 0) {
            // ROLE-WEIGHTED by how much damage the consumer actually deals, same as the generic
            // `atk` buff — without it a stunner's damage type was paid like a carry's. See
            // documentation/notes/adjudications.md ("Orphie beating Sunna for Harumasa").
            const damageShare = Math.min(1, getBasicDamage(consumer) / 3);
            // Not every damage type is equally central to the kit that deals it, and the rate has to
            // say so. SAnby's aftershock buff is what her teams are BUILT AROUND; Promeia's abloom
            // buff is a perk that makes her pleasant alongside Vivian and Burnice. Priced at the flat
            // rate, Promeia's was worth 18 raw into Velina — the second-largest single item in the
            // Aria/Promeia gap, for a mechanic nobody builds a team around. [BUFF-06]
            const typeRate = DAMAGE_TYPE_BUFF_RATE[damageClass] ?? MULT.DAMAGE_TYPE_BUFF;
            let val = buffWeight * dw * typeRate * damageShare * procScale;
            if (damageType === 'polarity' && isVortexBoss(options?.boss)) {
                val *= POLARITY_VORTEX_DISCOUNT;
            }
            score += val;
            if (debug) console.log(`        buff(damage:${damageType}): ${val.toFixed(1)}${damageType === 'polarity' && isVortexBoss(options?.boss) ? ' (vortex discount)' : ''}`);
        }
    }

    return score;
}

// --- Stun Emergence ---

function scoreStunEmergence(supplier, consumer, debug) {
    if (isStunlessUnit(consumer)) return 0;

    const burstWeight = getMaxBurstWeight(consumer);
    if (burstWeight === 0) return 0;

    const infraWeight = getStunInfraWeight(supplier);
    if (infraWeight === 0) return 0;

    let score = burstWeight * infraWeight * MULT.STUN_EMERGENCE;
    if (debug) console.log(`        stun-emergence: burst=${burstWeight} × infra=${infraWeight} × ${MULT.STUN_EMERGENCE} = ${score.toFixed(1)}`);

    // Totalize quantity bonus: more stunners = more stun cycles for totalize. [COMP-02]
    const totalizeWeight = w(consumer.mechanics?.damage?.totalize);
    if (totalizeWeight > 0 && getEffectiveRoles(supplier).includes('stun')) {
        const stunWeight = getSupplierDaze(supplier);
        const bonus = totalizeWeight * stunWeight * MULT.TOTALIZE_QTY;
        score += bonus;
        if (debug) console.log(`        totalize-qty: ${totalizeWeight} × ${stunWeight} × ${MULT.TOTALIZE_QTY} = ${bonus.toFixed(1)}`);
    }

    return score;
}

// --- Diametric Buff Synergy ---

const DIAMETRIC_RATE = 0.20;

function countDiametricPairs(consumer, team, { antiRupture = false, boss = null } = {}) {
    let pairs = 0;
    let maxFloor = 0;
    const consumerElement = getElement(consumer);
    const consumerRoles = getEffectiveRoles(consumer);
    if (!isDPSByRoles(consumerRoles)) return { count: 0, floor: 0 };

    const suppliers = team.filter(t => t !== consumer);
    const atkCdSuppliers = new Map();
    const defDebuffSuppliers = new Map();
    const elemBuffSuppliers = new Map();
    const elemDebuffSuppliers = new Map();

    // The buff half of the buff x defense-shred pair, swapped for an armorer's actual levers
    // (PEN, CR, Laceration) since ATK/CD are mostly dead to them. See
    // documentation/engine/diametric-synergy.md ("The armorer exception").
    const isArmorerConsumer = consumerRoles.includes('armorer');
    const pairBuffWeight = (s, buffs) => isArmorerConsumer
        ? Math.max(
            getEffectiveBuffValue(s, team, 'atk') * ARMORER_ATK_EFFICIENCY,
            w(buffs.cd) * getBuffRelevance('cd', consumer),
            w(buffs.pen), w(buffs.cr), w(buffs.laceration))
        : Math.max(getEffectiveBuffValue(s, team, 'atk'), w(buffs.cd));

    for (const s of suppliers) {
        const buffs = resolveValueMap(s.mechanics?.buffs, { team, self: s, consumer: null });
        const debuffs = resolveValueMap(s.mechanics?.debuffs, { team, self: s, consumer: null });
        const atkCdWeight = pairBuffWeight(s, buffs);
        if (atkCdWeight > 0) atkCdSuppliers.set(s.name, atkCdWeight);
        const defWeight = w(debuffs.defense);
        if (defWeight > 0) defDebuffSuppliers.set(s.name, defWeight);
        for (const elem of ELEMENTS) {
            if (elem !== consumerElement) continue;
            const elemBw = w(buffs[elem]);
            if (elemBw > 0) {
                if (!elemBuffSuppliers.has(elem)) elemBuffSuppliers.set(elem, new Map());
                elemBuffSuppliers.get(elem).set(s.name, elemBw);
            }
            const elemDw = w(debuffs[elem]);
            if (elemDw > 0) {
                if (!elemDebuffSuppliers.has(elem)) elemDebuffSuppliers.set(elem, new Map());
                elemDebuffSuppliers.get(elem).set(s.name, elemDw);
            }
        }
    }

    // No buff x shred pair for a carry barred by defense: the shred is spent. [SHILL-06]
    if (atkCdSuppliers.size > 0 && defDebuffSuppliers.size > 0 && !isDefenseBarred(consumer, boss)) {
        const hasDistinct = [...atkCdSuppliers.keys()].some(s => !defDebuffSuppliers.has(s))
            || [...defDebuffSuppliers.keys()].some(s => !atkCdSuppliers.has(s));
        if (hasDistinct) {
            pairs++;
            if (!antiRupture) {
                const buffW = Math.max(...atkCdSuppliers.values());
                const debuffW = Math.max(...defDebuffSuppliers.values());
                if (buffW >= 2 && debuffW >= 2) {
                    maxFloor = Math.max(maxFloor, Math.min(1.0, DIAMETRIC_FLOOR_BASE + (buffW + debuffW) * DIAMETRIC_FLOOR_PER_WEIGHT));
                }
            }
        }
    }

    for (const elem of ELEMENTS) {
        const buffMap = elemBuffSuppliers.get(elem);
        const debuffMap = elemDebuffSuppliers.get(elem);
        if (buffMap && debuffMap) {
            const hasDistinct = [...buffMap.keys()].some(s => !debuffMap.has(s))
                || [...debuffMap.keys()].some(s => !buffMap.has(s));
            if (hasDistinct) {
                pairs++;
                const buffW = Math.max(...buffMap.values());
                const debuffW = Math.max(...debuffMap.values());
                if (buffW >= 2 && debuffW >= 2) {
                    maxFloor = Math.max(maxFloor, Math.min(1.0, DIAMETRIC_FLOOR_BASE + (buffW + debuffW) * DIAMETRIC_FLOOR_PER_WEIGHT));
                }
            }
        }
    }

    return { count: pairs, floor: maxFloor };
}

// --- Layer 4 Orchestrator ---

function scoreMechanicalSynergy(team, debug, options = {}) {
    let totalScore = 0;
    const boss = options.boss;
    const reactions = computeAnomalyReactions(team, boss);
    const hasDisorderGen = teamHasDisorderGenerationFromReactions(team, reactions);
    const vortexBoss = isVortexBoss(boss);

    const disorderBuffDiscount = vortexBoss
        ? (teamHasPolarity(team) ? POLARITY_VORTEX_DISCOUNT : 0)
        : 1;
    const l4Options = {
        ...options,
        hasDisorderGeneration: hasDisorderGen,
        disorderBuffDiscount,
        boss,
        reactions,
        team,
    };

    if (debug) console.log('\n  LAYER 4: MECHANICAL SYNERGY');

    const consumerScores = new Map();
    const l4Armorers = team.filter(isArmorer);

    // Pairwise scoring
    for (const consumer of team) {
        let consumerTotal = 0;
        // The secondary armorer takes teammates' pay at the sub-DPS share. [ARM-04]
        const pairShare = isArmorer(consumer) && isForcedSecondaryDPS(consumer, l4Armorers)
            ? CD_WEAK_SUBDPS_SHARE : 1;

        for (const supplier of team) {
            if (supplier === consumer) continue;

            if (debug) console.log(`      ${supplier.name} → ${consumer.name}:`);

            const { score: affinityScore, firedCategories } = scoreBaselineAffinity(supplier, consumer, debug, l4Options);
            consumerTotal += affinityScore;

            const needScore = scoreNeedFulfillment(supplier, consumer, debug, l4Options);
            consumerTotal += needScore;

            const stunScore = scoreStunEmergence(supplier, consumer, debug);
            consumerTotal += stunScore;

            // ...and what a codependent unit GIVES is worth less too. Remielle's buffs on a
            // team that cannot switch her on are the same shortfall seen from the other side.
            const supplierCodep = codependencyFactor(supplier, team);
            let pairTotal = affinityScore + needScore + stunScore;
            if (supplierCodep < 1 && pairTotal > 0) {
                const scaled = pairTotal * supplierCodep;
                consumerTotal -= (pairTotal - scaled);
                if (debug) console.log(`        ${supplier.name} codependency unmet → ×${supplierCodep.toFixed(2)}`);
                pairTotal = scaled;
            }
            if (pairShare < 1 && pairTotal > 0) {
                const scaled = pairTotal * pairShare;
                consumerTotal -= (pairTotal - scaled);
                if (debug) console.log(`        ${consumer.name} secondary armorer → ×${pairShare}`);
                pairTotal = scaled;
            }
            if (debug) console.log(`        pair total: ${pairTotal.toFixed(1)}`);
        }

        // What the unit's kit gives itself joins what its teammates give it. [BUFF-09]
        consumerTotal += scoreSelfBuffs(consumer, debug);
        consumerTotal += scoreConventionalFit(consumer, team, debug) + scoreRuptureFit(consumer, team, boss, debug);
        // A stunner sub-DPS (Norma, Roxy) is paid for her own damage, not only what she receives. [COMP-04]
        if (hasSubDPSRole(consumer) && consumer.tags.includes('stun')) {
            const own = MULT.STUNNER_SUBDPS_OUTPUT * getMaxBurstWeight(consumer);
            consumerTotal += own;
            if (debug) console.log(`      ${consumer.name} (sub-DPS own output): ${own.toFixed(1)}`);
        }

        // Everything the team pours INTO a codependent unit is worth less when its
        // composition need is unmet — buffs it cannot convert are not buffs.
        const codepFactor = codependencyFactor(consumer, team);
        if (codepFactor < 1) {
            if (debug && consumerTotal > 0) {
                console.log(`      ${consumer.name}: codependency unmet → ×${codepFactor.toFixed(2)} ` +
                    `on ${consumerTotal.toFixed(1)}`);
            }
            consumerTotal *= codepFactor;
        }
        consumerScores.set(consumer.name, consumerTotal);
    }

    // Anomaly reaction bonuses (vortex + disorder)
    const anomalyDPS = team.filter(u => getEffectiveRoles(u).includes('anomaly'));
    for (const unit of anomalyDPS) {
        const reaction = reactions.get(unit);
        if (!reaction) continue;

        if (reaction.vortexTier > 0) {
            // A vortex's damage is the element multiplier times the AP of the agent whose proc
            // was consumed. Scaling the PAYOUT, never `reaction.vortexTier` itself: the stored
            // tier is read by the wasted-vortex gate against VORTEX_PRIMARY_MIN, and folding AP
            // in there would let a high-AP agent clear that threshold on a bad element. [VTX-03]
            // A proc-damage buff feeds the vortex built on that proc — Jane does not buff
            // vortexes directly, she buffs the physical procs they are made of, and Grace does
            // the same for shock. This is also the only place her buff reaches her OWN procs.
            let procBuff = 0;
            for (const el of (reaction.vortexProcElements || [])) {
                procBuff = Math.max(procBuff, teamProcDamageBuff(team, el, unit));
            }
            const procBuffScale = 1 + MULT.PROC_BUFF_VORTEX_SCALE * procBuff;
            // A vortex event has ONE damage number. It used to be paid to both participants, each
            // scaled by the partner's element — so the element difference landed twice and Velina
            // scored 57.5 beside Promeia against 40.6 beside Aria for supplying identical wind.
            //
            // The wind agent is credited for CREATING the events, not for their damage, so she
            // reads a neutral element and her own Proficiency and proc rate. The element then
            // lands once, on the agent whose proc was actually consumed. [VTX-05]
            // NOTHING here writes back to `reaction.vortexTier` or `reaction.ownVortexTier`. AP,
            // proc rate, tier compression and the proc-damage buff all scale the PAYOUT. The
            // stored tier is what the wasted-vortex cohesion charge compares against
            // VORTEX_PRIMARY_MIN, and Miyabi's frost sits 0.2 below it — scale the stored value
            // by any of these and that charge silently disappears, worth about +70 to the team it
            // exists to punish. Mechanics MD06 asserts the stored tier is unmoved; a constant
            // guard cannot check this, which is why it is a test.
            // ...except when the pool cannot support a vortex team at all. VORTEX_PRIMARY_MIN is
            // already the engine's "is there a vortex carry here" threshold — the same question
            // the wasted-vortex cohesion charge asks — so below it the wind agent falls back to
            // what the pool is actually worth. Velina beside Aria or Promeia reads the neutral
            // 2.0 either way; beside Miyabi alone she reads frost's 0.8, because there her
            // cyclones really are producing nothing. [VTX-05]
            const enablerTier = reaction.vortexTier >= VORTEX_PRIMARY_MIN
                ? VORTEX_VALUE_ANCHOR
                : reaction.vortexTier;
            const paidTier = reaction.isWindEnabler ? enablerTier : reaction.vortexTier;
            // Same argument as the element, one step further: a proc-damage buff is DAMAGE, and
            // the wind agent is not paid for damage. It scales the consumed proc's half only.
            const paidProcBuff = reaction.isWindEnabler ? 1 : procBuffScale;
            const vortexBonus = VORTEX_BASE * vortexValue(paidTier) * apFactor(unit) * procRate(unit) * paidProcBuff;
            consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + vortexBonus);
            if (debug) console.log(`    Vortex bonus: ${unit.name} +${vortexBonus.toFixed(1)} (tier ${paidTier.toFixed(2)} -> ${vortexValue(paidTier).toFixed(2)}${reaction.isWindEnabler ? ' wind-enabler' : ''}, ap x${apFactor(unit).toFixed(2)}, rate x${procRate(unit).toFixed(2)})`);
        } else {
            // Outside a vortex, a unit's own anomaly crit lands on its own standing procs. [BUFF-08] [BUFF-10]
            const ownCrit = ownAnomalyCritWeight(unit, team);
            if (ownCrit > 0) {
                const selfCrit = SELF_PROC_BUFF_SHARE * ownCrit * (getBasicDamage(unit) / 3)
                    * MULT.ANOMALY_ELEMENT_BUFF * computeProcPersistence(team, boss);
                consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + selfCrit);
                if (debug) console.log(`    Self anomaly crit: ${unit.name} +${selfCrit.toFixed(1)}`);
            }
        }

        // Flat "a disorder happened, and this agent's own procs are part of it" bonus — this is
        // disorder DAMAGE, and every anomaly agent in the reaction earns it.
        //
        // It used to skip anyone who declares a disorders need, on the grounds that they were
        // "paid through the need channel instead". That was a fair simplification while both
        // channels were flat, and it is wrong now that they answer different questions: this one
        // prices the damage a disorder does, the need channel prices the consumer's CONVERSION
        // of disorders into something else. Miyabi does both, and skipping her here meant the
        // agent with the hardest-hitting procs in the game earned nothing for them. [AP-02]
        // Abloom: bonus damage on an enemy that already carries a proc. Having it is better
        // than not having it, and until now the only things that read `damage.abloom` at all
        // were an abloom-weak boss and a teammate's `buffs.abloom` — so an agent whose kit
        // deals it earned nothing for dealing it. Same hole `damage.luminize` had. [ANOM-01]
        const abloomWeight = abloomOutput(unit, team, boss);
        if (abloomWeight > 0) {
            // Anomaly damage, so it reads Proficiency, like the vortex payout above.
            const abloomBonus = MULT.ABLOOM_BONUS * abloomWeight * apFactor(unit);
            consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + abloomBonus);
            if (debug) console.log(`    Abloom: ${unit.name} +${abloomBonus.toFixed(1)} (weight ${abloomWeight.toFixed(2)}, ap x${apFactor(unit).toFixed(2)})`);
        }

        // An abloom NEED is fed by every abloom applier on the team, the consumer included;
        // `damage.abloom` is the quantity applied. [SCAL-06]
        const abloomNeed = w(unit.mechanics?.scaling?.abloom);
        if (abloomNeed > 0) {
            const supply = team.reduce((sum, u) => sum + Object.entries(u._resolvedDamage || u.mechanics?.damage || {})
                .filter(([k]) => classifierBase(k) === 'abloom').reduce((s, [, v]) => s + w(v), 0), 0);
            if (supply > 0) {
                const val = supply * abloomNeed * ABLOOM_NEED_RATE * Math.min(1, supply / abloomNeed);
                consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + val);
                if (debug) console.log(`    need(abloom): ${unit.name} +${val.toFixed(1)} (supply ${supply})`);
            }
        }

        if (reaction.hasDisorder) {
            // A disorder's damage comes off the combined damage of the two procs that made it,
            // so it scales with how hard this agent's procs hit. [AP-02]
            // ...and with the team's disorder-damage buffs, as a vortex scales with proc buffs. [ANOM-02]
            const disorderBuffScale = 1 + MULT.DISORDER_BUFF_SCALE * teamDisorderBuff(team, unit);
            const disorderBonus = MULT.DISORDER_BONUS * procDamageFactor(unit) * disorderBuffScale;
            consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + disorderBonus);
            if (debug) console.log(`    Implicit disorder: ${unit.name} +${disorderBonus.toFixed(1)} (proc dmg x${procDamageFactor(unit).toFixed(2)}, disorder buff x${disorderBuffScale.toFixed(2)})`);
        }
    }

    // A carry (not a sub-DPS here) whose own disorder buff must land wants disorders as much as its
    // scaling.buffs. Paid here only, never a teamwork need, so a team without disorders costs it
    // nothing extra. [DISO-02]
    function impliedDisorderNeed(unit) {
        if (!isDPS(unit) || hasSubDPSRole(unit) || !(w(unit.mechanics?.buffs?.disorders) > 0)) return 0;
        return maxConditionalValue(unit.mechanics?.scaling?.buffs ?? 0);
    }

    // Disorder need, priced ONCE against the team's aggregate disorder supply, looping the whole
    // team (not just anomaly agents) since a disorder is a team-wide event on the target. See
    // documentation/concepts/disorder-supply.md.
    for (const unit of team) {
        const declared = w(getEffectiveScaling(unit).disorders);
        const implied = impliedDisorderNeed(unit);
        const need = Math.max(declared, implied);
        if (need <= 0) continue;
        const supply = getDisorderSupply(unit, team, reactions);
        if (supply <= 0) continue;
        const effective = effectiveDisorderSupply(supply, need);
        // Undersupply still hurts, via a continuous ramp rather than a flat step — see
        // documentation/concepts/disorder-supply.md ("Undersupply").
        const coverage = Math.min(1, supply / need);
        const damp = UNDERSUPPLY_FACTOR + (1 - UNDERSUPPLY_FACTOR) * coverage;
        // Deliberately NOT scaled by proc damage. This channel prices the consumer's own
        // CONVERSION — Miyabi turning disorders into enhanced attacks — which is driven by how
        // many disorders arrive, not by how hard they hit. Two things went wrong when it was
        // scaled: a non-anomaly consumer (mechanics MD03's synthetic Nicole, `ap` 0) had its
        // whole payout zeroed, and multiplying a supply-driven term by a constant amplified
        // supply differences enough to invert the Yanagi/Burnice rung. Disorder DAMAGE is priced
        // in the flat channel above; this is a different question. [AP-02]
        const val = effective * need * MULT.NEED_FULFILLMENT * damp;
        consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + val);
        if (debug) console.log(`    Disorder need: ${unit.name} +${val.toFixed(1)} (supply ${supply} → ${effective.toFixed(2)} effective, need ${need}${implied > declared ? ' implied' : ''}${coverage < 1 ? `, undersupplied x${damp.toFixed(2)}` : ''})`);
    }

    // Refringe bonus: a lumen agent's Lumiflux is consumed when a non-lumen anomaly teammate
    // procs, dealing extra damage; cascades to partners with active reactions. See
    // documentation/concepts/lumen.md.
    const lumenAnomalyAgents = anomalyDPS.filter(isNativeLumen);
    if (lumenAnomalyAgents.length > 0) {
        const nonLumenAnomalyPartners = anomalyDPS.filter(u => !isNativeLumen(u));
        for (const partner of nonLumenAnomalyPartners) {
            const reaction = reactions.get(partner);
            let bonus = REFRINGE_BONUS;
            if (reaction?.hasDisorder) bonus += REFRINGE_DISORDER_CASCADE;
            if (reaction?.vortexTier > 0) bonus += REFRINGE_VORTEX_CASCADE;
            // Refringe is a lumen mechanic and scales on Proficiency, like everything else
            // Remielle does — not on the teammate's raw proc damage. See [AP-03].
            //
            // Blended the same way as anomaly-quantity supply: a proc being boosted at all is an
            // event worth something regardless of the stat line, and its damage on top is
            // AP-scaled. Straight multiplication was too sharp here for the same reason and on
            // the same rung — it cost Miyabi/Remielle/Vivian its owner-stated number-two slot.
            bonus *= anomalySupplyWeight(partner);
            consumerScores.set(partner.name, (consumerScores.get(partner.name) || 0) + bonus);
            if (debug) {
                const parts = [`base ${REFRINGE_BONUS}`];
                if (reaction?.hasDisorder) parts.push(`disorder +${REFRINGE_DISORDER_CASCADE}`);
                if (reaction?.vortexTier > 0) parts.push(`vortex +${REFRINGE_VORTEX_CASCADE}`);
                parts.push(`ap x${anomalySupplyWeight(partner).toFixed(2)}`);
                console.log(`    Refringe: ${partner.name} +${bonus.toFixed(1)} (${parts.join(', ')})`);
            }
        }
    }

    // Maim reaction bonus, awarded to armorers alone (only they detonate the shared Gash pool).
    // The shared-pool cap is modelled by capping the builder count. See
    // documentation/concepts/armorer-laceration-gash-maim.md ("Gash into Maim").
    const armorerUnits = team.filter(u => getEffectiveRoles(u).includes('armorer'));
    if (armorerUnits.length > 0) {
        const buildsGash = (u) => isStun(u) || isArmorer(u);
        rankSameTypeDPS(armorerUnits).forEach((unit, i) => {
            const builderCount = Math.min(2, team.filter(u => u !== unit && buildsGash(u)).length);
            const falloff = MAIM_DETONATOR_FALLOFF[i] ?? 0;
            const maimBonus = (MAIM_BASE + MAIM_ENABLER_BONUS * builderCount) * falloff;
            consumerScores.set(unit.name, (consumerScores.get(unit.name) || 0) + maimBonus);
            if (debug) console.log(`    Maim: ${unit.name} +${maimBonus} (base ${MAIM_BASE}, ${builderCount} gash-builder(s)${falloff < 1 ? `, detonator #${i + 1} x${falloff}` : ''})`);
        });
    }

    // Maim-fed need: paid per TEAMMATE armorer, never by the consumer's own Maim. [SCAL-05]
    for (const consumer of team) {
        const need = w(getEffectiveScaling(consumer).maim);
        if (need <= 0) continue;
        const supply = team.filter(u => u !== consumer && getEffectiveRoles(u).includes('armorer')).length;
        if (supply <= 0) continue;
        const bonus = MAIM_FED_MULT * need * supply;
        consumerScores.set(consumer.name, (consumerScores.get(consumer.name) || 0) + bonus);
        if (debug) console.log(`    Maim-fed: ${consumer.name} +${fmtPts(bonus)} (${supply} teammate armorer(s), need ${need})`);
    }

    // Anomaly-quantity scaling: a unit that deals extra damage the more anomaly is on the enemy.
    // `scaling.anomaly` is generic (any effective anomaly agent); `scaling["anomaly:wind"]` is
    // element-scoped (see documentation/data-model/scaling.md). Supply is a WEIGHTED count
    // (bodies plus proc surplus at ANOMALY_PROC_SUPPLY per weight), linear — oversupply always
    // helps.
    for (const consumer of team) {
        const cScaling = getEffectiveScaling(consumer);
        for (const [skey, sval] of Object.entries(cScaling)) {
            let element;
            if (skey === 'anomaly') element = null;              // generic: any element
            else if (skey.startsWith('anomaly:')) element = skey.slice('anomaly:'.length);
            else continue;
            const scalingWeight = w(sval);
            if (scalingWeight <= 0) continue;
            let supply = 0;
            for (const u of team) {
                // Lumen fills no anomaly gauge, so it supplies no anomaly quantity — not even to
                // itself (documentation/concepts/lumen.md).
                // Weighted by the contributor's PROFICIENCY, not counted as a head. Remielle's
                // Luminize rebound multiplies by Anomaly Proficiency, so two bodies are not worth
                // the same if one has far more of it. This is what makes Velina and Aria better
                // rebound partners than Miyabi.
                //
                // AP, deliberately, NOT proc damage. Miyabi's procs hit like a truck because they
                // run on crit, but Luminize and Refringe scale on Proficiency alone and hers is
                // low — which is exactly why the owner calls her one of Remielle's weakest
                // partners. Using proc damage here inverted that and made her Remielle's BEST,
                // overtaking Nangong/Miyabi/Yuzuha and breaking rankings RP24 and 82. Disorder
                // is the channel that reads proc damage; this one does not. [AP-03]
                if (!isNativeLumen(u)
                    && getEffectiveRoles(u).includes('anomaly')
                    && (element === null || getElement(u) === element)) supply += anomalySupplyWeight(u) * procRate(u);
                for (const ukey of Object.keys(u.mechanics?.utility || {})) {
                    if (!ukey.startsWith('anomaly:')) continue;
                    if (element !== null && ukey.slice('anomaly:'.length) !== element) continue;
                    supply += ANOMALY_PROC_SUPPLY * procSurplus(u, ukey) * anomalySupplyWeight(u);
                }
            }
            if (supply <= 0) continue;
            const kitSwitch = element !== null && isDPS(consumer) && !getEffectiveRoles(consumer).includes('anomaly');
            // A kit switch pays on presence, not on how much of the element there is. [SCAL-08]
            const bonus = kitSwitch ? ANOMALY_KIT_SWITCH * scalingWeight : ANOMALY_ELEMENT_MULT * scalingWeight * supply;
            consumerScores.set(consumer.name, (consumerScores.get(consumer.name) || 0) + bonus);
            if (debug) console.log(`    Anomaly(${element ?? 'any'}): ${consumer.name} +${bonus.toFixed(1)} (${supply} anomaly source(s))`);
        }
    }

    // Diametric synergy: proportional amplifier on consumer's incoming L4
    if (debug) console.log('    Diametric synergy:');
    for (const consumer of team) {
        const { count: pairs } = countDiametricPairs(consumer, team, { boss });
        if (pairs > 0) {
            const multiplier = 1 + pairs * DIAMETRIC_RATE;
            const base = consumerScores.get(consumer.name) || 0;
            const rawBonus = base * (multiplier - 1);
            const bonus = Math.max(rawBonus, pairs * 10);
            consumerScores.set(consumer.name, base + bonus);
            if (debug) console.log(`    Diametric for ${consumer.name}: ${pairs} pair(s) → ×${multiplier.toFixed(2)} on ${base.toFixed(1)} = +${bonus.toFixed(1)}${bonus > rawBonus ? ' (floored)' : ''}`);
        }
    }

    for (const [, score] of consumerScores) {
        totalScore += score;
    }

    // Conditional buff underutilization penalty — applied once per supplier
    for (const supplier of team) {
        const penalty = computeConditionalBuffPenalty(supplier, team);
        if (penalty > 0) {
            totalScore -= penalty;
            if (debug) console.log(`    Conditional underutil penalty: ${supplier.name} -${penalty.toFixed(2)}`);
        }
    }

    if (debug) console.log(`    Layer 4 total: ${totalScore.toFixed(1)}`);

    return totalScore;
}

// LAYER 5: ADDITIONAL SYNERGIES

// A "+"-joined `synergy.units` entry is a CONJUNCTIVE group: pays only when EVERY named unit is
// on the team. See documentation/data-model/unit-object.md ("synergy.units").
// Re-derived against Angels of Delusion, now its only user: 55 -> 45 -> 40 -> 35. [AOD-01]
const CONJUNCTIVE_SYNERGY_BONUS = 35;

function scoreAdditionalSynergies(team, debug) {
    let score = 0;

    if (debug) console.log('\n  LAYER 5: ADDITIONAL SYNERGIES');

    // Conjunctive group declarations. Checked before the single-name loop below, which cannot
    // match a "+"-joined entry (it compares whole strings against one teammate name).
    for (const unit of team) {
        for (const entry of (unit.synergy?.units || [])) {
            if (typeof entry !== 'string' || !entry.includes('+')) continue;
            const names = entry.split('+').map(n => n.trim()).filter(Boolean);
            if (names.length < 2) continue;
            const allPresent = names.every(n => team.some(t => t !== unit && t.name === n));
            if (!allPresent) continue;
            score += CONJUNCTIVE_SYNERGY_BONUS;
            if (debug) console.log(`    ${unit.name} + [${names.join(', ')}]: +${CONJUNCTIVE_SYNERGY_BONUS} (conjunctive group synergy)`);
        }
    }

    // Unit synergy (currently AoD only)
    for (const unit of team) {
        const unitSynergies = unit.synergy?.units || [];
        if (unitSynergies.length === 0) continue;

        for (const teammate of team) {
            if (teammate === unit) continue;
            if (unitSynergies.includes(teammate.name)) {
                score += 15;
                if (debug) console.log(`    ${unit.name} → ${teammate.name}: +15 (unit synergy)`);

                const mutual = teammate.synergy?.units?.includes(unit.name);
                if (mutual) {
                    score += 25;
                    if (debug) console.log(`    ${unit.name} ↔ ${teammate.name}: +25 (mutual)`);
                }
            }
        }
    }

    // Tag synergy (no unit declares one today)
    for (const unit of team) {
        const synergyTags = unit.synergy?.tags || [];
        if (synergyTags.length === 0) continue;

        for (const teammate of team) {
            if (teammate === unit) continue;
            const match = synergyTags.some(tag => teammate.tags.includes(tag));
            if (match) {
                score += 15;
                if (debug) console.log(`    ${unit.name} tag synergy with ${teammate.name}: +15`);
            }
        }
    }

    if (debug) console.log(`    Layer 5 total: ${score}`);

    return score;
}

// TEAMWORK MULTIPLIER

const STRUCTURE_FACTOR = new Map([
    [STRUCTURE.CONVENTIONAL_BONUS, 1.0],
    // Sized against the RP02 Nightmare ladder. [PIPE-05]
    [STRUCTURE.STUNLESS_WITH_STUNNER, 0.959],
    [STRUCTURE.UNCONVENTIONAL_VIABLE, 0.85],
    // Harsher than merely-unconventional, and the ONLY thing holding the supportless judgement
    // now that L4 is uncompressed. Sized against the Miyabi ladder: `Nangong/Miyabi/Vivian` has
    // cohesion 1.0, so this factor IS its whole multiplier. 0.75 is the mildest value that puts
    // it back under its supported counterpart, and it keeps 0.05 of margin above 0.70 where the
    // wasted-vortex anti-pattern starts breaking. [PIPE-02]
    [STRUCTURE.NO_SUPPORT, 0.75],
    // See the STRUCTURE.NO_STUN_* comment. 0.92 puts `Billy/Pan Yinhu/Lucia` at 336.8 on
    // Priest, clearing `Dialyn/Billy/Lucia` (365.8) by 29 — a real gap rather than the 0.3
    // it had. 0.75 for the attacker case is harsher than merely-unconventional 0.85 because
    // an attacker with no stun window has lost the thing it scales on.
    [STRUCTURE.NO_STUN_RUPTURE, 0.92],
    [STRUCTURE.NO_STUN_ATTACK, 0.75],
    // Two armorers with no stunner. [ARM-06]
    [STRUCTURE.NO_STUN_ARMORER, 0.85],
    [STRUCTURE.UNCONVENTIONAL_NO_INTERACTION, 0.6],
    [STRUCTURE.WILDLY_UNCONVENTIONAL, 0.35],
]);

const COHESION_FLOOR = 0.2;

function computeTeamworkMultiplier(team, structureScore, debug, diametricPairs = 0, diametricFloor = 0, boss = null, trace = null) {
    const structureFactor = STRUCTURE_FACTOR.get(structureScore) ?? 0.35;
    const twReactions = computeAnomalyReactions(team, boss);

    // TWO views of cohesion, differing ONLY in how an unmet weight-2 need is treated. The full
    // view charges everything and scales the team's own contribution; the MATCHUP view omits the
    // weight-2 charge and scales the boss matchup (L3). See [TWM-02].
    let logSum = 0;
    let totalWeight = 0;
    let logSumM = 0;
    let totalWeightM = 0;
    // Every term, labelled, for the debug print and the trace.
    const terms = [];
    // Rare gating needs multiply cohesion in both views rather than joining the mean. [TWM-04]
    let gateFactor = 1;
    const gateNotes = [];
    // Add a term to both views (the default), or to just one of them.
    const addTerm = (unit, kind, note, value, weight, view = 'both') => {
        const term = weight * Math.log(Math.max(value, 0.01));
        if (view !== 'matchup') { logSum += term; totalWeight += weight; }
        if (view !== 'full') { logSumM += term; totalWeightM += weight; }
        terms.push({ unit: unit.name, kind, note, value, weight, view });
    };

    for (const unit of team) {
        // Armorer damage-lever dependency, graded by total supply rather than a yes/no check —
        // see documentation/concepts/armorer-laceration-gash-maim.md. Applies to every armorer,
        // buff-carrying or not.
        if (isArmorer(unit)) {
            const supply = getArmorerLeverSupply(unit, team, boss);
            const leverUtil = ARMORER_LEVER_MISS_UTIL + (1 - ARMORER_LEVER_MISS_UTIL)
                * Math.min(1, supply / ARMORER_LEVER_FULL);
            addTerm(unit, 'armorer levers', `supply ${supply.toFixed(2)}, util ${leverUtil.toFixed(2)}`,
                leverUtil * leverUtil, ARMORER_LEVER_WEIGHT);
        }
        const buffs = unit.mechanics?.buffs || {};
        const debuffs = unit.mechanics?.debuffs || {};
        const utility = unit.mechanics?.utility || {};
        const hasBuffContributions = Object.keys(buffs).length > 0 || Object.keys(debuffs).length > 0
            || (!isDPS(unit) && NEED_FULFILLMENT_KEYS.some(k => w(utility[k]) > 0))
            || isStun(unit);
        // Needs are evaluated for EVERY unit, whether or not it also supplies buffs — a support
        // can depend on disorders exactly the way a hypercarry does. Gating this on "supplies
        // nothing" used to silently switch off the whole consumer-side evaluation (including the
        // wasted-vortex check below) whenever the unit carried even a token buff.
        let chargedForNeeds = false;
        {
            const scaling = getEffectiveScaling(unit);
            let needsMet = 0;
            let needsTotal = 0;
            // The same tally restricted to needs the owner calls a real DEPENDENCY (weight 3+)
            // plus the structural charges below, which are failures rather than appetites.
            let needsMetSevere = 0;
            let needsTotalSevere = 0;
            for (const key of NEED_FULFILLMENT_KEYS) {
                if (NATURALLY_AVAILABLE_NEEDS.has(key)) continue;
                const sw = w(scaling[key]);
                // A need of 1 says "this feeds me, but I do not depend on it" — rewarded when
                // supplied, never charged when it is not. The L4 need channel still pays it.
                // Charging starts above 1. [SCAL-04]
                if (sw <= 1) continue;
                const selfProvision = Math.max(
                    w(unit.mechanics?.buffs?.[key]),
                    w(unit.mechanics?.debuffs?.[key]),
                    w(unit.mechanics?.utility?.[key])
                );
                if (selfProvision > 0) continue;
                // A rare gating need is a threshold, graded by summed supply, outside the pool. [TWM-04]
                if (RARE_GATING_NEEDS.has(key)) {
                    const supply = team.filter(s => s !== unit).reduce((t, s) => t + Math.max(
                        w(s.mechanics?.buffs?.[key]), w(s.mechanics?.debuffs?.[key]), w(s.mechanics?.utility?.[key])), 0);
                    const factor = GATING_NEED_FLOOR + (1 - GATING_NEED_FLOOR) * Math.min(1, supply / sw);
                    if (factor < 1) {
                        gateFactor *= factor;
                        gateNotes.push(`${unit.name} ${key}: supply ${supply} of ${sw} → ×${factor.toFixed(3)}`);
                    }
                    continue;
                }
                const severity = needSeverity(sw);
                needsTotal += severity;
                const severe = sw >= 3;
                if (severe) needsTotalSevere += severity;
                // A disorder is a team-wide event on the target, so ANY source satisfies ANY
                // consumer, via the same supply the L4 need channel prices — one measure,
                // consulted in both places. See documentation/concepts/disorder-supply.md.
                if (key === 'disorders') {
                    if (getDisorderSupply(unit, team, twReactions) > 0) {
                        needsMet += severity;
                        if (severe) needsMetSevere += severity;
                    }
                    // Skip the generic supplier scan: it can only see annotations, never
                    // element cycling, so the supply above is the whole answer for this key.
                    continue;
                }
                for (const supplier of team) {
                    if (supplier === unit) continue;
                    const supplyWeight = Math.max(
                        w(supplier.mechanics?.buffs?.[key]),
                        w(supplier.mechanics?.debuffs?.[key]),
                        w(supplier.mechanics?.utility?.[key])
                    );
                    if (supplyWeight > 0) {
                        needsMet += severity;
                        if (severe) needsMetSevere += severity;
                        break;
                    }
                }
            }
            // Native anomaly tag, not the effective role: charges a unit for its own anomaly
            // output going nowhere, which only makes sense when anomaly IS its job — a pseudo-
            // anomaly stunner (Roxy) is valued as an enabler, not a reaction generator. Native
            // lumen is exempt: it cannot react at all. See [LUM-01].
            if (hasSubDPSRole(unit) && unit.tags.includes('anomaly') && !isNativeLumen(unit)) {
                const unitReaction = twReactions.get(unit);
                // An abloom counts. The charge asks whether this unit's anomaly output goes
                // anywhere, and abloom damage is somewhere for it to go — bonus damage on an
                // enemy already carrying a proc, needing neither a vortex nor a disorder. A
                // mono-element anomaly pair (two fire agents) makes no disorder BY CONSTRUCTION
                // and still ablooms constantly; charging it for having "no reaction" reads a
                // deliberate composition as a failed one. [ANOM-01]
                const hasReaction = unitReaction?.vortexTier > 0 || unitReaction?.hasDisorder
                    || abloomOutput(unit, team, boss) > 0;
                if (!hasReaction) {
                    needsTotal += 1;
                    needsTotalSevere += 1;
                }
                // Wasted vortex: subdps generates vortex but no native primary anomaly DPS
                // benefits from it. See documentation/engine/cohesion.md ("Wasted vortex").
                if (unitReaction?.vortexTier > 0) {
                    const primaryNativeAnomaly = team.filter(t =>
                        t !== unit && t.tags.includes('anomaly') && !hasSubDPSRole(t)
                    );
                    // OWN tier, deliberately, not the pooled one. The question is whether
                    // any carry's own element makes vortex worth building around — a property of
                    // that carry, not of the team's diluted pool. Reading the pooled value here
                    // would let a good partner element lift Miyabi over VORTEX_PRIMARY_MIN and
                    // silently delete this charge, worth about +70 to Nangong/Miyabi/Velina.
                    // [VTX-02]
                    const bestPrimaryTier = primaryNativeAnomaly.reduce((best, t) => {
                        return Math.max(best, twReactions.get(t)?.ownVortexTier ?? 0);
                    }, 0);
                    if (bestPrimaryTier < VORTEX_PRIMARY_MIN) {
                        needsTotal += 1;
                        needsTotalSevere += 1;
                    }
                }
            }
            // An unmet need is graded by how hard the unit DEPENDS on it. Weight 1 never reaches
            // here at all [SCAL-04]; weight 2 is charged against the team's own contribution but
            // not against the boss matchup; weight 3 is charged against both. Starving Miyabi
            // (disorders 3) costs her the matchup edge too; starving Alice (disorders 2) does
            // not, because the rest of the team still executes the matchup. [TWM-02]
            const chargeNeeds = (met, total, view) => {
                if (!(total > 0 && met < total - 1e-9)) return false;
                const receptionUtil = floored(met / total, NEED_RECEPTION_FLOOR, NEED_RECEPTION_SPAN);
                addTerm(unit, 'needs', `met ${met.toFixed(2)} of ${total.toFixed(2)}`,
                    receptionUtil * receptionUtil, Math.min(NEED_TERM_WEIGHT_MAX, total * NEED_TERM_WEIGHT_PER_NEED), view);
                return true;
            };
            // Each view gets exactly one needs term: the full view from every unmet need, the
            // matchup view from the severe ones only. A unit with both kinds is charged in both
            // views, but the matchup view sees only the severe half.
            const chargedFull = chargeNeeds(needsMet, needsTotal, 'full');
            const chargedMatchup = chargeNeeds(needsMetSevere, needsTotalSevere, 'matchup');
            chargedForNeeds = chargedFull || chargedMatchup;
        }
        // A unit that is EXPECTED to supply something (scaling.buffs > 0 — supports and
        // defense by default, stunners at 2, or an explicit override like SAnby's 3) but
        // supplies nothing at all is on the wrong team entirely. Keyed off scaling.buffs
        // rather than role so the data stays the single source of truth.
        if (!hasBuffContributions) {
            if (getScalingBuffs(unit, team) > 0) {
                addTerm(unit, 'buffs', 'expected to supply buffs, supplies none', 0.01, 1.0);
            }
            continue;
        }
        // scaling.buffs === 0 means whether this unit's buffs land is not part of its job
        // (Lycaon's ice debuff, Claret's own buff) — computeBuffUtilization returns a flat 1.0,
        // which must not wash out this same unit's needs penalty above.
        if (getScalingBuffs(unit, team) === 0) {
            if (!chargedForNeeds) {
                addTerm(unit, 'buffs', 'not part of its job', 1.0, isDPS(unit) ? 0.5 : 1.0);
            }
            continue;
        }

        let util = computeBuffUtilization(unit, team);
        let note = `util ${util.toFixed(2)}`;
        // An idle DPS pseudo-role caps cohesion only on a NEUTRAL carry: intended needs no cap, and
        // avoided is already charged flat by scoreArchetypeFit — capping it too charges twice. [TWM-03]
        const idle = idleDpsPseudoRoles(unit);
        if (idle.length > 0) {
            const carry = getPrimaryCarry(team);
            const carryArchs = carry ? carryArchetypes(carry) : [];
            const detail = archetypeFitDetail(unit, carry);
            const why = `pseudo-role ${idle.join('/')} idle, ${carry?.name ?? 'no carry'} ` +
                `[${carryArchs.join('/') || 'none'}] ${describeArchetypeFit(detail)}`;
            if (detail.fit === 'intended') {
                note += ` (${why}: no cap)`;
            } else if (detail.fit === 'avoided') {
                note += ` (${why}: no cap, charged by archetype fit)`;
            } else if (util > IDLE_PSEUDO_ROLE_CAP) {
                util = IDLE_PSEUDO_ROLE_CAP;
                note += `, capped ${IDLE_PSEUDO_ROLE_CAP} (${why})`;
            } else {
                note += ` (${why}: already under the ${IDLE_PSEUDO_ROLE_CAP} cap)`;
            }
        }
        // A DPS that opts into scaling.buffs > 0 (SAnby) still takes the lighter DPS weight
        // below — computeBuffUtilization already damps by scaling.buffs/3, so charging it again
        // here would double-count it. [TWM-01]
        const weight = isDPS(unit) ? 0.5 : 1.0;
        const utilValue = isDPS(unit) ? util : util * util;
        if (!isDPS(unit)) note += ', squared';

        addTerm(unit, 'buffs', note, utilValue, weight);
    }

    const toCohesion = (ls, tw) => {
        let c = tw > 0 ? Math.exp(ls / tw) : 0.5;
        return diametricFloor > 0 ? Math.max(c, diametricFloor) : c;
    };
    const cohesion = toCohesion(logSum, totalWeight) * gateFactor;
    const cohesionMatchup = toCohesion(logSumM, totalWeightM) * gateFactor;
    const toTeamwork = c => structureFactor * floored(c, COHESION_FLOOR);
    const teamwork = toTeamwork(cohesion);
    const teamworkMatchup = toTeamwork(cohesionMatchup);

    if (trace) {
        trace.cohesion = cohesion;
        trace.cohesionTerms = terms;
    }
    if (debug) {
        console.log('    Cohesion terms (geometric mean of value, by weight):');
        for (const unit of team) {
            const own = terms.filter(t => t.unit === unit.name);
            if (own.length === 0) console.log(`      ${unit.name}: no term`);
            for (const t of own) {
                const view = t.view === 'both' ? '' : ` [${t.view} view only]`;
                console.log(`      ${unit.name} ${t.kind}: ${t.note} → ${t.value.toFixed(3)} ×${+t.weight.toFixed(3)}${view}`);
            }
        }
        for (const note of gateNotes) console.log(`      gating need ${note}`);
        const rawCohesion = (totalWeight > 0 ? Math.exp(logSum / totalWeight) : 0.5) * gateFactor;
        if (cohesion > rawCohesion + 1e-9) {
            console.log(`      diametric floor lifts cohesion ${rawCohesion.toFixed(2)} → ${cohesion.toFixed(2)}`);
        }
        console.log(`    Teamwork multiplier: ${teamwork.toFixed(3)} (structure=${structureFactor}, cohesion=${cohesion.toFixed(2)}${diametricPairs > 0 ? `, diametric=${diametricPairs}` : ''})`);
        if (Math.abs(teamworkMatchup - teamwork) > 1e-9) {
            console.log(`      ...but L3 is scaled by ${teamworkMatchup.toFixed(3)} (matchup view, cohesion=${cohesionMatchup.toFixed(2)}): an unmet weight-2 need does not cost the boss matchup`);
        }
    }

    return { teamwork, teamworkMatchup };
}

// SYNERGY AVOID CHECK

// Charged once per (unit, avoided-role teammate) pair. Sized so that a support who is the
// wrong tool for the archetype falls clearly below every support who is the right one, while
// the team stays legal and scoreable: Nangong/Yixuan/Sunna lands beneath Nangong/Yixuan/Nicole
// rather than vanishing from the corpus.
const ROLE_AVOID_PENALTY = -85;

function checkSynergyAvoid(team, { lenient = false, debug = false } = {}) {
    let penalty = 0;
    for (const unit of team) {
        const avoidList = unit.synergy?.avoid || [];
        for (const teammate of team) {
            if (teammate === unit) continue;
            // Matches a unit NAME or a ROLE/TAG, the same way synergy.units and synergy.tags
            // pair up on the positive side. A role entry states that a unit is mechanically
            // wrong for a whole archetype rather than for one teammate.
            if (avoidList.includes(teammate.name)) {
                if (debug) console.log(`  AVOID: ${unit.name} explicitly avoids ${teammate.name}`);
                if (!lenient) return -1;
                return -200;
            }
            // A ROLE avoid is a different claim from a unit avoid, and gets a different answer.
            // Naming a unit says these two do not function together at all, and disqualifies.
            // Naming a role says this unit is the wrong tool for that archetype — a matter of
            // degree, not legality. Sunna on a rupture carry is a bad team, not an impossible
            // one; it is nothing like running a fire team into a fire-resistant boss.
            const avoidedRole = teammate.tags.find(tag => avoidList.includes(tag));
            if (avoidedRole) {
                if (debug) console.log(`  AVOID: ${unit.name} is the wrong tool for a ${avoidedRole} carry (${teammate.name}): ${ROLE_AVOID_PENALTY}`);
                penalty += ROLE_AVOID_PENALTY;
            }
        }
    }
    return penalty;
}

// MAIN SCORING FUNCTION

export function scoreTeamForBoss(team, boss, options = {}) {
    // Wrap ONCE, here, at the only public entry. Everything below resolves onto the contexts and
    // then throws them away, so `units.json` data is never written to. [CTX-01]
    return scoreTeamContexts(team.map(u => new UnitContext(u)), boss, options);
}

// The pass proper. `team` is an array of UnitContexts, and the morph search below re-enters HERE
// rather than through `scoreTeamForBoss`, so one set of contexts serves the whole search.
function scoreTeamContexts(team, boss, options = {}) {
    // `trace`, when supplied, is an object this call fills with the per-layer contributions.
    // It is pure observability — nothing read back out of it affects the score — and exists so
    // `score-dump.mjs` can attribute a score movement to a layer without re-running `--debug`
    // team by team.
    const { lenient = false, debug = false, trace = null } = options;

    // Lumen units morph their damage to a teammate's element via Attribute Mutation. Try every
    // morph combination and keep the best score; under debug/trace, re-run the WINNING combo so
    // the reported trace matches the returned score. See documentation/concepts/lumen.md.
    const lumenUnits = team.filter(isUnmorphedLumen);
    if (lumenUnits.length > 0) {
        const morphOptions = lumenUnits.map(u => getPossibleMorphElements(u, team) ?? [null]);
        let bestScore = -Infinity;
        let bestCombo = null;
        const tryMorphCombinations = (idx) => {
            if (idx === lumenUnits.length) {
                const s = scoreTeamContexts(team, boss, { ...options, debug: false, trace: null });
                if (s > bestScore) {
                    bestScore = s;
                    bestCombo = lumenUnits.map(u => u._morphedElement ?? null);
                }
                return;
            }
            const unit = lumenUnits[idx];
            const targets = morphOptions[idx];
            // No non-lumen teammate means nothing to morph to; assigning null still clears the
            // sentinel, which is what stops this from recursing forever.
            for (const el of targets.length > 0 ? targets : [null]) {
                unit._morphedElement = el;
                tryMorphCombinations(idx + 1);
            }
            delete unit._morphedElement;
        };
        tryMorphCombinations(0);
        if (bestScore === -Infinity) return -1;
        // A trace is re-run on the WINNING combination for the same reason debug is: a trace of
        // whichever morph happened to be tried last would not describe the score returned.
        if (!debug && !trace) return bestScore;
        lumenUnits.forEach((u, i) => { u._morphedElement = bestCombo[i]; });
        const traced = scoreTeamContexts(team, boss, options);
        lumenUnits.forEach(u => { delete u._morphedElement; });
        return traced;
    }

    const baseScore = lenient ? 250 : 175;
    let score = baseScore;

    // Roles resolve in TWO passes. Pass one answers every predicate that reads raw tags or unit
    // identity — which is all of them except the disorder backfill. Pass two re-answers, with
    // pass one's roles visible, so `othersDisorder` can see a promotion that pass one made.
    // Nangong promoting to anomaly beside Miyabi is exactly what demotes Soukaku. [PRED-02]
    for (const unit of team) {
        unit._activatedRoles = computeActivatedRoles(unit, team, true);
    }
    for (const unit of team) {
        unit._activatedRoles = computeActivatedRoles(unit, team, false);
    }
    // Resolve conditional damage values (e.g. Pyrois's ultimate:strong under wind anomaly) once
    // against the team, after roles are known. Damage is always team-scoped (a unit's own output),
    // so consumer context isn't needed. Damage-reading helpers prefer `_resolvedDamage`.
    for (const unit of team) {
        unit._resolvedDamage = resolveValueMap(unit.mechanics?.damage, { team, self: unit, consumer: null });
        // A self-targeted buff's recipient is its owner. [BUFF-09]
        if (unit._selfBuffSpecs) {
            unit._resolvedSelfBuffs = resolveValueMap(unit._selfBuffSpecs, { team, self: unit, consumer: unit });
        }
        // `onfield` may be conditional — Burnice stands off-field normally and on-field when she
        // is the carry beside Velina. Resolved raw so the 'shared' state survives. [FIELD-01]
        if (unit.mechanics?.onfield !== undefined) {
            unit._resolvedOnfield = resolveConditionalRaw(unit.mechanics.onfield, { team, self: unit, consumer: null });
        }
    }

    // Effective Anomaly Proficiency, once per pass. It depends on team composition (the buildup
    // supply) but not on the boss, and not on the reaction set — which is why it can be resolved
    // here rather than threaded through computeAnomalyReactions' four call sites.
    for (const unit of team) {
        unit._effectiveAP = computeEffectiveAP(unit);
        unit._procInput = computeProcInput(unit, team);
        unit._procDamage = computeProcDamage(unit, unit._effectiveAP);
        unit._defenseBypass = computeDefenseBypass(unit, team);   // [SHILL-06]
    }

    if (debug) {
        const teamLabel = team.map(u => u.name).join(' / ');
        console.log(`\n${'='.repeat(60)}`);
        console.log(`SCORING: ${teamLabel}`);
        console.log(`Boss: ${boss.name}`);
        console.log(`Base score: ${baseScore}`);
        // isNativeLumen, not the morph sentinel: this line runs on the TRACED pass, where the
        // sentinel is already false. Reading tags is what makes the winning target visible.
        const lumenLabels = team.filter(isNativeLumen)
            .map(u => `${u.name}→${u._morphedElement ?? '(native)'}`);
        if (lumenLabels.length > 0) console.log(`Lumen morph: ${lumenLabels.join(', ')}`);
    }

    // Nothing resolved above is cleared: it lives on the contexts, which this call discards.
    // The morph search's own `delete` stays — `isUnmorphedLumen` reads it as the recursion
    // terminator, not as hygiene. [CTX-01]

    // Layer 1: Disqualifications
    const l1 = checkDisqualifications(team, boss, debug, lenient);
    if (l1.disqualified) { if (trace) trace.disqualified = true; return -1; }
    score += l1.penalty;

    // Synergy avoid check (near-disqualification)
    const avoidResult = checkSynergyAvoid(team, { lenient, debug });
    if (avoidResult === -1) { if (trace) trace.disqualified = true; return -1; }
    score += avoidResult;

    // Layer 1.5: Team Structure (feeds into teamwork multiplier, not additive)
    if (debug) console.log('\n  LAYER 1.5: TEAM STRUCTURE');
    let structureScore = scoreTeamStructure(team, debug);
    // A support whose buffs barely land is not really serving as one; downgrade to unconventional.
    // Gated on FACTOR, not identity, and takes the HARSHER of the two so this can only demote.
    // See documentation/engine/teamwork-multiplier.md ("the mismatched-support override").
    if ((STRUCTURE_FACTOR.get(structureScore) ?? 0.35) > STRUCTURE_FACTOR.get(STRUCTURE.UNCONVENTIONAL_VIABLE)) {
        const supLike = team.filter(u => isEffectiveSupport(u) || isEffectiveDefense(u));
        for (const sup of supLike) {
            const util = computeBuffUtilization(sup, team);
            if (util < 0.5) {
                structureScore = STRUCTURE.UNCONVENTIONAL_VIABLE;
                if (debug) console.log(`    Structure downgraded: ${sup.name} buff util ${Math.round(util * 100)}% below 50%`);
                break;
            }
        }
    }
    if (debug) console.log(`    Structure type: ${structureScore >= 0 ? '+' : ''}${structureScore} (used for teamwork multiplier)`);

    // Field-time economy (stunners have brief rotations that don't compete for DPS field time).
    // Shared-field units (e.g., Remielle's forced on/off cycle) count as 0.5 — they occupy
    // field time but not exclusively.
    const onFieldCount = team.reduce((sum, u) => {
        if (!isOnField(u)) return sum;
        return sum + (isSharedField(u) ? 0.5 : 1);
    }, 0);
    let fieldTimeAdj = 0;
    if (onFieldCount === 0)      fieldTimeAdj = FIELD_TIME.ZERO_ONFIELD_PENALTY;
    else if (onFieldCount === 1) fieldTimeAdj = FIELD_TIME.SOLO_CARRY_BONUS;
    else if (onFieldCount >= 3)  fieldTimeAdj = FIELD_TIME.TRIPLE_ONFIELD_PENALTY;
    score += fieldTimeAdj;
    if (debug) console.log(`    Field time: ${onFieldCount} on-field agent(s) → ${fieldTimeAdj >= 0 ? '+' : ''}${fieldTimeAdj}`);

    // Burst window contention. DELIBERATELY ITS OWN TERM rather than folded into field time:
    // field time is about who is standing on the screen, and greed is about who needs the burst
    // window. They are different questions and this one must be traceable and removable on its own.
    const contention = getBurstContention(team);
    const contentionAdj = contention * MULT.GREED_CONTENTION;
    score += contentionAdj;
    if (debug && contention > 0) {
        const who = team.filter(u => getGreed(u) > GREED_CONTENTION_FLOOR)
            .map(u => `${u.name}(${getGreed(u)})`).join(' + ');
        console.log(`    Burst window contention: ${who} → ${contentionAdj.toFixed(1)}`);
    }

    // Layer 2: Inherent Quality
    const l2 = scoreInherentQuality(team, { lenient, debug, boss });
    score += l2;

    // Layer 3: Boss Matchup
    const bossResult = scoreBossMatchup(team, boss, { lenient, debug });
    if (bossResult.disqualified) { if (trace) trace.disqualified = true; return -1; }
    score += bossResult.score;

    // Layer 4: Mechanical Synergy. NOT compressed — see documentation/notes/adjudications.md.
    const antiRupture = getShillRating(boss, 'rupture') <= -1;
    const adjustedL4 = scoreMechanicalSynergy(team, debug, { antiRupture, boss });
    score += adjustedL4;

    // Layer 5: Additional Synergies
    const l5 = scoreAdditionalSynergies(team, debug);
    score += l5;

    // Apply teamwork multiplier (replaces additive structure scoring)
    const rawScore = score;
    let maxDiametricPairs = 0;
    let maxDiametricFloor = 0;
    const antiRuptureBoss = antiRupture;
    for (const unit of team) {
        const { count, floor } = countDiametricPairs(unit, team, { antiRupture: antiRuptureBoss, boss });
        maxDiametricPairs = Math.max(maxDiametricPairs, count);
        maxDiametricFloor = Math.max(maxDiametricFloor, floor);
    }
    const { teamwork, teamworkMatchup } = computeTeamworkMultiplier(team, structureScore, debug, maxDiametricPairs, maxDiametricFloor, boss, trace);

    // Archetype fit: does the support infrastructure suit the primary carry's archetype? Applied
    // FLAT, AFTER the teamwork multiplier, deliberately not scaled by it — see
    // documentation/data-model/declared-archetypes.md and documentation/engine/teamwork-multiplier.md.
    const archetype = scoreArchetypeFit(team, debug);
    // L3 is scaled by the MATCHUP view of cohesion, which forgives an unmet weight-2 need. The
    // two views are identical unless a unit has one, so this is a no-op on most teams. [TWM-02]
    // Identical views take the original expression verbatim, so a team with no weight-2 need
    // is bit-for-bit unchanged rather than drifting by a rounding step.
    const l3 = bossResult.score;
    const blended = teamworkMatchup === teamwork
        ? rawScore * teamwork
        : (rawScore - l3) * teamwork + l3 * teamworkMatchup;
    // The element matchup scales the team, so it lands alike in every archetype; the other L3
    // matchup terms are already absolute and are not scaled again. [ELEM-01]
    const element = teamElementFactor(team, boss, lenient);
    if (debug && element !== 0) console.log(`  Element factor: ×${(1 + element).toFixed(3)}`);
    const l3Part = teamworkMatchup === teamwork ? l3 * teamwork : l3 * teamworkMatchup;
    const shillFactor = computeShillFactor(team, boss, debug);
    const dominant = dominantClashFactor(team);
    if (debug && dominant < 1) console.log(`  Dominant clash: two dominant carries → ×${dominant}`);
    score = Math.round(((blended - l3Part) * (1 + element) * shillFactor + l3Part + archetype) * dominant * 10) / 10;

    if (trace) {
        trace.disqualified = false;
        trace.base = baseScore;
        trace.avoid = avoidResult;
        trace.structure = structureScore;
        trace.onFieldPrimary = hasOnFieldPrimary(team);   // [PIPE-04]
        trace.fieldTime = fieldTimeAdj;
        trace.contention = contentionAdj;
        trace.l2 = l2;
        trace.l3 = bossResult.score;
        // Identical to `l4` now that the layer is uncompressed. Kept so score-dump's
        // column set, and every dump already on disk, stay comparable.
        trace.l4raw = adjustedL4;
        trace.l4 = adjustedL4;
        trace.l5 = l5;
        trace.archetype = archetype;
        trace.carryArchetype = getTeamArchetype(team);
        trace.raw = rawScore;
        trace.teamwork = teamwork;
        trace.element = element;
        trace.shill = shillFactor - 1;
        const carry = getPrimaryCarry(team);
        if (carry && isDefenseBarred(carry, boss)) {
            trace.pseudorupture = { carry: carry.name, bypass: carry._defenseBypass, factor: pseudoruptureFactor(carry._defenseBypass) };
        }
        trace.dominant = dominant;
        trace.final = score;
    }

    if (debug) {
        console.log(`\n  RAW SCORE: ${rawScore.toFixed(1)}`);
        console.log(`  TEAMWORK: ×${teamwork.toFixed(3)}`);
        console.log(`  FINAL SCORE: ${score.toFixed(1)}`);
        console.log(`${'='.repeat(60)}\n`);
    }

    return score;
}

// LEGACY EXPORTS (backwards compatibility)

export function getDPSType(unit) {
    if (unit.tags.includes("attack")) return "attack";
    if (unit.tags.includes("anomaly")) return "anomaly";
    if (unit.tags.includes("rupture")) return "rupture";
    return null;
}

export function unitsHaveSynergy(unit1, unit2) {
    const u1 = unit1.synergy?.units?.includes(unit2.name) ||
        unit1.synergy?.tags?.some(tag => unit2.tags.includes(tag));
    const u2 = unit2.synergy?.units?.includes(unit1.name) ||
        unit2.synergy?.tags?.some(tag => unit1.tags.includes(tag));
    return u1 || u2;
}

export function unitsHaveMutualSynergy(unit1, unit2) {
    return unit1.synergy?.units?.includes(unit2.name) &&
        unit2.synergy?.units?.includes(unit1.name);
}

export function calculateSynergyScore() { return 0; }
export function calculateDPSMixingPenalty() { return 0; }
export function isSpecialist() { return false; }
export function getSpecialistType() { return null; }
export function hasStunSynergy() { return false; }
