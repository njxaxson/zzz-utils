# `scaling`, `replaces` and `converts`

`scaling` says what a unit benefits **from**. It is a *need*, and it is only worth something
when something on the team supplies it. Non-stat keys go through need fulfilment; stat keys feed
baseline affinity.

> `scaling` is never a frequency. `scaling.chains: 3` means Evelyn *wants* chains badly,
> not that she fires more of them. See [damage and burst](damage-and-burst.md).

## Element-scoped anomaly quantity

`scaling.anomaly` is fed by *any* effective anomaly agent. `scaling["anomaly:wind"]` is fed only by
wind ones (or by units that explicitly provision it, like Roxy); a wind source satisfies both.

Supply is a **weighted count, not a head-count**: each matching anomaly agent, **including self**,
is one body; a teammate's `utility["anomaly:<element>"]` proc surplus is a per-weight fraction of a
body. A `2` on the proc surplus is worth *one* extra agent's presence, not two: procs are a surplus
on top of a body, not a second body.

### Lumen agents supply nothing here, not even to themselves

Attribute Mutation morphs damage but fills no anomaly gauge, so a lumen unit procs no anomalies
(see [lumen](../concepts/lumen.md)). So Remielle's `scaling.anomaly: 3` (her Luminize rebound) is
fed by teammates alone: zero in solo anomaly, two bodies' worth in triple anomaly. The check reads
the unit's tags, **not** its element, because during morph scoring the element lookup reports the
morph target rather than `lumen`.

## How `scaling` merges with role baselines

The effective scaling is `{ ...roleBaseline, ...explicitScaling }` — a **per-key merge, not a
wholesale replacement**. An attacker with `scaling: { sheer: 3 }` keeps the attack baseline's crit
rate and crit damage *and* gains `sheer: 3`. Only keys the unit names explicitly are overridden.

### There is no baseline for `ultimates`, deliberately

It is authored data and nothing else. A unit that does not annotate one has no ultimate need at
all and never enters the need channel. See
[the ultimates two-channel model](../engine/ultimates-two-channel.md).

### The role baselines

| Role | Baseline scaling |
|----|----|
| Attack | `cr`, `cd` |
| Anomaly | `am`, `ap` |
| Rupture | `sheer`, `hp`, `cr`, `cd` |
| Armorer | `def`, `cr` — **no** `cd`. Armorers convert only *initial* crit damage (discs and W-Engine) into crit rate, so a teammate's runtime CD buff never lands |
| Stun | `daze` |

Plus, for any carry: a small implicit `quick-assists`, and implicit `recovery` scaled off
`damage.totalize` where present. **Not** `ultimates`.

> **Open question.** Attack and anomaly arguably ought to carry `atk: 2` in their baseline, and
> rupture `atk: 1`. The ATK affinity path may already model it, deriving a consumer's ATK weight
> from its basic-damage level rather than `scaling.atk`; unconfirmed. Do not assume the table is
> the whole story for ATK.

**`daze` is additive, not an override:** it means *how much above the role baseline*. If stunners
default to 3, an explicit `daze: 2` makes a stunner 5, while a support (no `daze` baseline) gets 2.

### Baseline affinity is a separate resolver

Baseline *affinity* uses its own resolver with its own defaults — armorers get elevated crit
rate weight there, for instance. Do not conflate the two paths.

## `scaling.greedy` — burst window contention

Two carries cannot both spend the same stun window. `greedy` says how much of a window a unit
needs to land its burst.

| Value | Units |
|----|----|
| 3 | Evelyn, Miyabi, Remielle, Yixuan |
| 2 | Sunbringer |
| 1 | Alice, Aria, Harumasa, Promeia, Sigrid |

**The greediest carry keeps the window; everyone else's greed is lost**, charged per unit squeezed
out. A narrow dial: one step either way breaks a required ordering.

### Reduced enemy recovery (i.e. longer stun duration) is worth more to a greedy carry

Gated at greed 2 and above: a greedy carry is the one running out of window. Mechanics TEST 25 pins it on Yixuan (greedy 3, no chains need) beside Dialyn's recovery debuff. Not
Evelyn: her chains need outranks her greed (see below), so for her the greedy extra is moot.

### What this does not reach

It fires on two units annotated greedy above 1 — a *window* collision. Two attack carries who
will not share a team are a **role** collision, charged by `scaling.dominant` (below). Mechanics
TEST 24 pins the scaling: Sunbringer (2) beside Evelyn (3) costs 2, two greedy-3 carries cost 3.

## `scaling.dominant` — a carry the team is built around

`"dominant": true` marks an attack carry that wants to be *the* carry. Two dominant carries on one
team clash, and the team takes a heavy factor (`DOMINANT_CLASH_FACTOR`, 0.6). This is not a
disqualification [SCAL-09].

One dominant carry alone is inert; the flag is a meta-flag like `greedy`, never a need.
**Dominant today:** Ye Shunguang, Sigrid, Severian, Seed, Hugo and Evelyn. Seed still pairs
normally with suitable non-dominant attackers (Nekomata, Pyrois, SAnby, Soldier 11, Ellen,
Harumasa, Zhu Yuan, Corin, Billy, Anton); her best partners are Cissia and Orphie.

## `scaling.attacker` — fed by a non-dominant attack teammate

"This carry gets more out of its team when another attacker is beside it." Paid in the L4 need
channel, `NEED_FULFILLMENT` per weight, once per attack-role teammate that is **not** dominant.
A dominant attacker wants to be the carry, so it feeds nothing [SCAL-10].

**Declared today:** Seed, weight 1. Owner: she "succeeds or fails based on the strength of the
mechanical interactions she forces you to use", and her `join` forces a second attacker. **Keep it
at 1** [SCAL-10].

## `scaling.maim` — fed by a teammate's Maim

Some units profit whenever a **teammate** Maims: Sunbringer's Willpower and Robin's Energy (both
3.4). Only armorers detonate Maim (see [armorer](../concepts/armorer-laceration-gash-maim.md)), so
the supply is the number of armorer teammates. The bonus is `MAIM_FED_MULT` × need × that count.

The consumer's own Maim never counts, so Sunbringer needs a second armorer. Maim is not
universally usable, so the key needs no [utility](utility.md) carve-out. See `[SCAL-05]`.

## Two `scaling` keys are meta-flags, not game mechanics

### `scaling.buffs` (0–3, or a `{ cases }` spec)

How badly this unit suffers when its **own** buffs and debuffs go unconsumed:

| Unit | Value | Why |
|----|----|----|
| SAnby | 3 | Without aftershock consumers she is significantly short of her damage ceiling |
| Nangong | 2 | Needs at least one anomaly teammate |
| Promeia | 1 | Her abloom buff is nice but not critical |
| Lycaon | 0 | His ice debuff is irrelevant to his job as a generic anomaly stunner. Also scarcity: he is one of only two anomaly stunners, so owner: "he is what there is" |
| Cissia | `{ cases }`: 2 with a second attacker, else 0 | As the only carry her electric debuff feeds her own damage, so it is never wasted |

A `{ cases }` spec resolves against the team; team-independent readers (the declared-need load)
take the largest case. Defaults come from **native role tags** (a pseudo-role does *not* override
them): support and defense 3, stun 2, carries 0, which skips the penalty. Only weight-2+ buffs are
evaluated; weight-1 entries are assumed always to land.

### `scaling.codependent` (0–3, or a `{ cases }` spec)

The unit is not itself without the right teammates. The scorer deduces a discount from the unit's
own team-scoped conditional buffs (Remielle drops sharply off triple-anomaly); the pull engine
reads the **number** as a priority ceiling.

| Value | Means |
|----|----|
| absent / `null` / `false` | Not codependent |
| `0` | Codependent; the pull engine never recommends the unit |
| `1` / `2` / `3` | Codependent; pull ceiling Low / Medium / High. `3` = no cap (SAnby, Ye Shunguang) |
| `{ "cases": [...] }` | Codependent; the pull ceiling is the level of the best legal team (Remielle, Phoenix) |

Do not write `true`: it reads as `1`, a Low ceiling. The scorer never resolves the number or the
cases. Scalar versus spec, and what each level does:
[codependency gating](../recommendations/codependency-gating.md#deduced-or-declared).

## `replaces` — supplier side

`{ "cost_resource": "provided_resource" }`: supplying the resource **costs** the consumer the other
one. Dialyn's `{ "chains": "ultimates" }` means her free ultimates consume a chain attack, which
penalises pairing her with a chain-dependent carry.

## `converts` — consumer side

`{ "input": "output" }`: the consumer turns one resource into another, so a supplier's input
augments the output's effective supply. Engine support exists; **no unit uses it**. See
[deliberately unmodeled](../engine/deliberately-unmodeled.md).

## Code notes

### [SCAL-01] Need keys are a separate namespace from damage keys

`NEED_FULFILLMENT_KEYS` reads `scaling.*`. `vortex` is a dormant need there: `buffs.vortex` is priced
via `MULT.VORTEX_BUFF`, but `scaling.vortex` is declared by nobody. The abloom need is the singular
`scaling.abloom`, priced team-wide [SCAL-06]; there is no plural `ablooms` key.

### [SCAL-06] `scaling.abloom` is fed by every abloom applier on the team, the consumer included

Owner ruling: Promeia's enhanced attack (Merciless Judgment) is fed by abloom. Anyone with
`damage.abloom` (any abloom class, `abloom:free` included) supplies it, Promeia herself too. Here
`damage.abloom` is the **quantity** applied.

Priced team-wide in L4, not in the pair-by-pair need channel, which never reads `damage` or the
consumer itself. Supply is the summed abloom quantity; the payment is supply × need ×
`ABLOOM_NEED_RATE` (4 per point; the shared need rate of 7 is too much), and the consumer's own
abloom is paid (owner).

Aria's `stats.ap` (4.5) and Phoenix's (3) are fitted to hold Phoenix > Aria > Promeia beside
Velina/Remielle (rankings TEST 90); `stats.ap` exists for this kind of fitting.

### [SCAL-02] needSeverity is convex, and reads the coerced weight

The cohesion needs charge scales by `scaling.<key>: N` rather than counting any need as one whole
miss: Ye Shunguang's `veils: 2` is a design gate (charged by its own factor [TWM-04]), while Aria's
ether-veil scaling is only a bonus, and must not cost her cohesion when missing.

Convex on purpose (owner: weight 1 or 2 should not be penalised nearly as much as weight 3):

| Weight | Severity |
|----|----|
| 1 | 0.11 |
| 2 | 0.44 |
| 3 | 1.00 |

Feeds both sides of the reception ratio, so a unit with several needs is judged on how much of its
declared dependence is covered, not on a headcount. Reads the coerced weight, so `true` is weight 1
(`true`/`1` minor, `2` strong, `3` defining). Do not special-case `true` as full severity; a
defining need should say `3`.

### [SCAL-03] Exploiting a longer stun window needs two gates

`canExploitLongWindow` (team-scorer.js) decides whether a greedy carry can cash in a recovery
debuff's longer stun window. Both gates are about whether the window is real, not about the carry:

1. **No contention.** Two greedy carries fighting over the window cannot exploit an extension;
   paying both while charging contention once double-counts the same claim.
2. **Somebody has to open the window.** A recovery debuff with no stunner lands maybe once by
   accident. The team keeps the BASE recovery credit; only the greedy EXTRA is withheld.

**Reasons to want a longer window don't add up.** A recovery debuff is credited at
`burst + scaling.recovery + max(scaling.chains, greed extra)`: chains and greed are two reasons to
want the same window, so only the stronger counts. `scaling.recovery` is a need for the debuff
itself, so it stays outside the max.

**The greedy extra is 0.67 of the carry's greed** (`GREED_RECOVERY_SHARE`); the full greed
over-credits greedy-3 carries beside recovery stunners. **Not below 0.58**, which breaks owner-stated ladders: Nangong/Miyabi/Yuzuha as Miyabi's best team (rankings TESTs 79 and
82; Girtablullu is the tightest), Nangong as Miyabi's best partner (TEST 81), and the two-greedy
contention case (mechanics TEST 24). 0.67 leaves a margin. The greedy free-ultimate doubling
[ULT-03] stays at ×2: any cut flips Dialyn under Norma as Yixuan's stunner (rankings TESTs 61 and
107).

### [SCAL-04] A need of 1 is an appetite, not a dependency

The cohesion needs charge starts **above** weight 1. A `scaling.<key>: 1` says "this feeds me,
but I do not depend on it": rewarded in L4 when supplied, never charged when not. Owner's framing
of what weight 1 *means*, not a carve-out for one key. Today it touches only Aria's `veils: 1` (Miyabi's `ultimates: 1` is already exempt via
`NATURALLY_AVAILABLE_NEEDS`).

**Removing a penalty is not strictly monotonic.** Cohesion is a geometric mean, so dropping a term
also drops its weight; if the dropped term was better than the team's average, the mean falls.

See `[TWM-02]` for what weight 2 does, the next rung of the same ladder.

### [SCAL-05] `scaling.maim` is paid per teammate armorer, never by the consumer

A supplier is never its own consumer, the same rule as `chain:extra` and `[ULT-01]`. Sunbringer's
own Maim feeding her Willpower is her kit working alone, folded into her baseline. The supply is
linear and uncapped: no roster builds a three-armorer team. `MAIM_FED_MULT` is 4, matching `ANOMALY_ELEMENT_MULT`, the other
per-teammate head-count bonus.

### [SCAL-07] A chain need's rate scales with its weight

`CHAIN_NEED_RATE_BY_WEIGHT` multiplies the need rate for `scaling.chains`: **0.4** at weight 1, **0.7**
at 2, **1.0** at 3 (owner ruling). A weight-1 chain need ("this feeds me, I don't depend on it")
should not be paid per point like Sigrid's or Evelyn's 3. Rankings TEST 61 pins Norma leading
Dialyn inside one band beside Starlight Billy/Lucia on Thrall; bucketing TEST 8 pins the routing.

### [SCAL-08] An attacker whose kit an element's anomaly switches on: a flat kit switch

> **Declared carve-out, not an emergent fix.** A unit-specific fit for Sigrid, accepted by the owner
> as a release-deadline measure. Do not build on it. A second user means refitting the constant
> against both; remove it once modelled properly, or fold it into [COMP-01] when that is reviewed.

Owner ruling: Roxy's wind anomaly activates part of Sigrid's kit, offsetting Norma's extra chains. Sigrid's `scaling["anomaly:wind"]` stays at **1**: she is only
rewarded when wind anomaly is present, never punished when it is not. Sigrid players: Roxy is her
best stunner, just ahead of Norma; both beat Ju Fufu.

So an element-scoped anomaly need on a **non-anomaly DPS** is a **kit switch**: `ANOMALY_KIT_SWITCH`
(**40**) per point of need whenever any source of that element is present, however much. The shared `ANOMALY_ELEMENT_MULT` (4 per unit of supply) still pays anomaly
carries (Grace's electric), self-counting pseudo-anomaly stunners (Roxy) and the generic
`scaling.anomaly` (Remielle, Harumasa). Today only Sigrid qualifies.

Rejected: a rate on supply, because Roxy's `utility["anomaly:wind"]: 1` is only 0.325 of a source.
40 is fitted with Sigrid's
`scaling.chains: 2` (players): Roxy edges Norma on wind-weak bosses and ties her elsewhere (rankings
TEST 113), and Sigrid sits within two bands of Severian on Thrall (TEST 112, owner) and level on
Revenant (TEST 100).

**Known gap.** Players also say Ju Fufu is "not so far down" from Norma beside Sigrid; she is still
about four bands under. Norma's chain credit is deliberately left alone ([SCORE-156]).

### [SCAL-09] Two dominant carries clash: a heavy team factor, not a disqualification

Owner design: "this carry will not share a team with that one" (Seed beside Sigrid or Severian).
`DOMINANT_CLASH_FACTOR` (0.6) multiplies the whole team score when two or more members declare
`scaling.dominant`. 0.6 is the weight the engine already gives an "unconventional,
no interaction" structure, which drops a Great team about two bands. A factor rather than a
points charge, so it bites the same however strong the pair is.

**Isolated from the rest of the score.** The flag is skipped by every loop that reads `scaling` as
needs (`declaredNeedLoad`, `ruptureNeedLoad`, and the pull engine's `CODEPENDENT_SKIP_KEYS`).
Pinned by mechanics TEST 63.

### [SCAL-10] The attacker need is fed only by a non-dominant attacker

Owner design. Seed declares `scaling: { attacker: 1 }`, read by the L4 block `need(attacker-role)`.
Do not remove it as unread data, and do not raise it: at weight 2+ it would also be charged as an
unmet need, since nothing supplies `attacker` ([SCAL-04]).

**The gate.** Paid only by attack-role teammates that are not `scaling.dominant`. Owner: dominant
exists to tell Seed who is a suitable partner, so it decides this too, not a named list. Cissia and
Orphie pay it through their effective roles (pseudo-roles keep `attack`). Two non-dominant partners
pay twice. Pinned by mechanics TEST 66 and rankings TEST 117.
