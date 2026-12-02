# `scaling`, `replaces` and `converts`

`scaling` says what a unit benefits **from**. It is a *need*, and it is only worth something
when something on the team supplies it.

Non-stat keys go through need fulfilment. Stat keys feed baseline affinity.

> `scaling` is never a frequency. `scaling.chains: 3` means Evelyn *wants* chains badly,
> not that she fires more of them. See [damage and burst](damage-and-burst.md).

## Element-scoped anomaly quantity

`scaling.anomaly` is fed by *any* effective anomaly agent. `scaling["anomaly:wind"]` is fed only by wind ones (or by units that explicitly provision it, like Roxy) — and since wind anomaly is still anomaly, a wind source satisfies both.

Supply is a **weighted count, not a head-count**:

| Source | Counts as |
|----|----|
| Each matching anomaly agent, **including self** | One body — for example, a fire anomaly scaling on fire anomaly procs could self-fulfill the need |
| A teammate's `utility["anomaly:<element>"]` proc surplus | A per-weight fraction of a body |

A `2` annotation on the proc surplus is deliberately worth *one* extra agent's presence rather
than two. Procs are a surplus on top of a body, not a second body.

### Lumen agents supply nothing here, not even to themselves

Attribute Mutation morphs damage but fills no anomaly gauge, so a lumen unit procs no
anomalies (see [lumen](../concepts/lumen.md)).

That is what makes Remielle's `scaling.anomaly: 3` — her Luminize rebound, which combines
Refringe-boosted teammate procs — fed by teammates alone:

| Remielle's team | What this channel pays her |
|----|----|
| Solo anomaly | Zero |
| Triple anomaly | Two bodies' worth |

The check reads the unit's tags, **not** its element, because during morph scoring the element
lookup reports the morph target rather than `lumen`.

## How `scaling` merges with role baselines

Read this carefully; it is easy to get wrong.

The effective scaling is `{ ...roleBaseline, ...explicitScaling }` — a **per-key merge, not a
wholesale replacement**. An attacker with `scaling: { sheer: 3 }` still has the attack
baseline's crit rate and crit damage *and* gains `sheer: 3`. Only keys the unit names
explicitly are overridden.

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

> **Open question, flagged for review.** Attack and anomaly arguably ought to carry `atk: 2` in
> their baseline scaling, and rupture `atk: 1`. It is possible this is already modelled directly
> in the code rather than through the scaling definitions — the ATK affinity path derives a
> consumer's ATK weight from its basic-damage level rather than reading `scaling.atk`. Nobody
> has confirmed which. Do not assume the table above is the whole story for ATK.

**Important note:** the `daze` key is not an override, it is a key meaning *how much above the baseline*. A stunner with explicity `daze: 2` is not the same as a support with `daze: 2`. For example, assume stunners have a default baseline of daze=3 and support of daze=2.  A support marked explicity with `daze: 2` becomes 2, whereas a stunner with the same mark would become 5.

### Baseline affinity is a separate resolver

Baseline *affinity* uses its own resolver with its own defaults — armorers get elevated crit
rate weight there, for instance. Do not conflate the two paths.

## `scaling.greedy` — burst window contention

Two carries cannot both spend the same stun window. `greedy` says how much of a window a unit
needs to land its burst.

| Value | Units |
|----|----|
| 3 | Evelyn, Miyabi, Remielle, Sunbringer, Yixuan |
| 1 | Alice, Aria, Harumasa, Promeia, Sigrid |

**The greediest carry keeps the window; everyone else's greed is what is lost.** The charge is
per unit squeezed out. It is a narrow dial — one step lower loses a required ordering on the
neutral boss, one step higher breaks a different one.

### Reduced enemy recovery (i.e. longer stun duration) is worth more to a greedy carry

Gated at greed 2 and above. Most units have plenty of time to land a burst inside a normal stun;
a greedy carry is the one running out of window.

Mechanics TEST 25 pins it on Yixuan (greedy 3, no chains need) beside Dialyn's recovery debuff. Not
Evelyn: her chains need outranks her greed (see below), so for her the greedy extra is moot. It used to be
pinned as "Lighter beats Trigger as Evelyn's stunner", but since [BUFF-19] Trigger edges Lighter beside
Evelyn on a neutral boss (SCORE-178).

### What this does not reach

It fires on two units annotated greedy above 1 — a *window* collision. Two attack carries who
will not share a team are a **role** collision, charged separately by `scaling.dominant` (below).

**The charge scales with the greed squeezed out**, and mechanics TEST 24 pins it: Sunbringer (greedy 2) beside
Evelyn (greedy 3) costs 2 units, two greedy-3 carries cost 3. Until Sunbringer went to greedy 2 every contender
was annotated 3, so no fixture could tell scaling from a flat charge (SCORE-141).

## `scaling.dominant` — a carry the team is built around

`"dominant": true` marks an attack carry that wants to be *the* carry. Two dominant carries on one
team clash, and the team takes a heavy factor (`DOMINANT_CLASH_FACTOR`, 0.6). This is not a
disqualification [SCAL-09].

One dominant carry alone is inert. The flag is a meta-flag like `greedy`, never a need.

**Dominant today:** Ye Shunguang, Sigrid, Severian, Seed, Hugo and Evelyn (Evelyn added 2026-12-02, owner).

**Seed's pairings.** Seed is dominant, so she still pairs normally with suboptimal-but-suitable
attackers (Nekomata, Pyrois, SAnby, Soldier 11, Ellen, Harumasa, Zhu Yuan, Corin, Billy,
Anton). Her best partners are Cissia and Orphie.

## `scaling.attacker` — fed by a non-dominant attack teammate

"This carry gets more out of its team when another attacker is beside it." Paid in the L4 need
channel, `NEED_FULFILLMENT` per weight, once per attack-role teammate that is **not** dominant.
A dominant attacker wants to be the carry, so it feeds nothing [SCAL-10].

**Declared today:** Seed, weight 1. Owner: she "succeeds or fails based on the strength of the
mechanical interactions she forces you to use", and her `join` forces a second attacker. Her designed
partners (Cissia, Orphie) and the suitable ones (Nekomata, Pyrois, A-rank Billy...) all pay it. Rank
doesn't matter. Sigrid, Severian, YSG, Hugo and Evelyn don't, and they also trigger the dominant clash [SCAL-09].

**Keep it at 1.** A need above 1 is charged when unmet ([SCAL-04]), and nothing *supplies* `attacker`
through buffs or utility, so a weight of 2+ would be paid in L4 and charged in the teamwork multiplier
at the same time.

## `scaling.maim` — fed by a teammate's Maim

Some units profit whenever a **teammate** Maims: Sunbringer's Willpower and Robin's Energy (both
3.4). Only armorers detonate Maim (see [armorer](../concepts/armorer-laceration-gash-maim.md)), so
the supply is the number of armorer teammates. The bonus is `MAIM_FED_MULT` × need × that count.

The consumer's own Maim never counts, so Sunbringer needs a second armorer. Maim is not
universally usable, so the key needs no [utility](utility.md) carve-out. See `[SCAL-05]`.

## Two `scaling` keys are meta-flags, not game mechanics

### `scaling.buffs` (0–3, or a `{ cases }` spec)

How badly this unit suffers when its **own** buffs and debuffs go unconsumed. Not every buff
provider is equally dependent on landing:

| Unit | Value | Why |
|----|----|----|
| SAnby | 3 | Without aftershock consumers she is significantly short of her damage ceiling |
| Nangong | 2 | Needs at least one anomaly teammate |
| Promeia | 1 | Her abloom buff is nice but not critical |
| Lycaon | 0 | His ice debuff is irrelevant to his job as a generic anomaly stunner. A scarcity call too: he is one of only two anomaly stunners, so owner: "he is what there is" |
| Cissia | `{ cases }`: 2 with a second attacker, else 0 | As the only carry her electric debuff feeds her own damage, so it is never wasted (SCORE-154) |

A `{ cases }` spec resolves against the team. Readers that need one team-independent number,
such as the declared-need load, take the largest case.

Defaults come from the unit's **native role tags**; a pseudo-role does *not* override them.
Support and defense default to 3, stun to 2, the carry roles to 0. At 0 the penalty is skipped
entirely. Only weight-2-and-above buffs are evaluated — weight-1 entries are assumed always to
land.

### `scaling.codependent` (0–3, or a `{ cases }` spec)

Says the unit is not itself without the right teammates. Both engines read it. The scorer
deduces a discount from the unit's own team-scoped conditional buffs, so the core value of
Remielle drops dramatically off triple-anomaly. The pull engine reads the **number** as a
priority ceiling.

| Value | Means |
|----|----|
| absent / `null` / `false` | Not codependent |
| `0` | Codependent; the pull engine never recommends the unit |
| `1` / `2` / `3` | Codependent; pull ceiling Low / Medium / High. `3` = no cap (SAnby, Ye Shunguang) |
| `{ "cases": [...] }` | Codependent; the pull ceiling is the level of the best legal team (Remielle, Phoenix) |

Do not write `true`: it reads as `1`, a Low ceiling. The scorer never resolves the number or the
cases. When to use a scalar and when a spec, and what each level does, is in
[codependency gating](../recommendations/codependency-gating.md#deduced-or-declared).

## `replaces` — supplier side

`{ "cost_resource": "provided_resource" }`, read as "replaces cost with provided". Supplying
the resource **costs** the consumer the other one.

Dialyn's `{ "chains": "ultimates" }` means her free ultimates consume a chain attack, which
penalises pairing her with a chain-dependent carry.

## `converts` — consumer side

`{ "input": "output" }`. The consumer turns one resource into another for itself, so a
supplier's provision of the input augments the output's effective supply in both need
fulfilment and damage-type scoring.

Engine support exists; **no unit currently uses it**. See
[deliberately unmodeled](../engine/deliberately-unmodeled.md).

## Code notes

### [SCAL-01] Need keys are a separate namespace from damage keys

`NEED_FULFILLMENT_KEYS` reads `scaling.*`. `vortex` is a dormant need there: `buffs.vortex` is priced
via `MULT.VORTEX_BUFF`, but `scaling.vortex` is declared by nobody. The abloom need is the singular
`scaling.abloom`, priced team-wide [SCAL-06]. The plural `ablooms` key, declared by nobody, was
removed on 2026-11-18.

### [SCAL-06] `scaling.abloom` is fed by every abloom applier on the team, the consumer included

Owner (2026-11-17): Promeia's enhanced attack (Merciless Judgment) is fed by abloom. Anyone with
`damage.abloom` (any abloom class, `abloom:free` included) supplies it, Promeia herself too. Here
`damage.abloom` is the **quantity** applied.

It is priced team-wide in L4, beside the per-agent abloom bonus, rather than in the pair-by-pair
need channel. That channel reads only a teammate's buffs, debuffs and utility, never `damage`, and
never the consumer itself. Supply is the summed abloom quantity; the payment is supply × need ×
the abloom rate, and the consumer's own abloom is paid (owner).

Payment is **4 per point** (`ABLOOM_NEED_RATE`; 7, the shared need rate, at first, which was too
much). Promeia alone (abloom 3) earns +12, beside Velina (`abloom:free: 2`) +20, and beside Vivian
(abloom 3) +24. To hold Phoenix > Aria > Promeia beside Velina/Remielle (rankings TEST 90), Aria's
`stats.ap` went 3.75 → 4.5 and Phoenix's 2.5 → 3 (owner, 2026-11-17; `stats.ap` exists for this kind
of fitting).

### [SCAL-02] needSeverity is convex, and reads the coerced weight

The cohesion needs charge scales by `scaling.<key>: N` rather than counting any need as one whole
miss. Ye Shunguang's `veils: 2` is a design gate (without Sunna or Zhao she is severely
hamstrung, and is charged by its own factor [TWM-04]); Aria's ether-veil scaling is a bonus for pairing her with Nangong or Sunna, and
charging both the same cost Aria cohesion for a missing bonus.

Convex on purpose (owner: weight 1 or 2 should not be penalised nearly as much as weight 3):
weight 1 -> 0.11, weight 2 -> 0.44, weight 3 -> 1.00. Feeds both sides of the reception ratio, so
a unit with several needs is judged on how much of its declared dependence is covered, not on a
headcount.

Reads the coerced weight, so `true` behaves as weight 1, per the data model's convention
(`true`/`1` = minor, `2` = strong, `3` = defining). Do not special-case `true` as full severity;
if a need is genuinely defining, the data should say `3`.

### [SCAL-03] Exploiting a longer stun window needs two gates

`canExploitLongWindow` (team-scorer.js) decides whether a greedy carry can cash in a recovery
debuff's longer stun window. Both gates are about whether the window is real, not about the carry:

1. **No contention.** Two greedy carries fighting over the window cannot exploit an extension;
   paying both the bonus while charging contention once double-counts the same claim (it put
   Remielle in four of Miyabi's top five teams).
2. **Somebody has to open the window.** A recovery debuff with no stunner lands maybe once by
   accident. The team still earns the BASE recovery credit; this gate only withholds the greedy
   EXTRA, which is about repeatedly getting a longer window.

**Reasons to want a longer window don't add up** (2026-11-26, SCORE-174). A recovery debuff is credited at
`burst + scaling.recovery + max(scaling.chains, greed extra)`. Chains and greed are two reasons to want the
same longer window, so only the stronger counts. `scaling.recovery` is a direct need for the debuff itself
and still adds. Before this, all of them added, and the carries that stacked them (Evelyn: chains 3,
recovery 1, greed 3) were credited more than once for one window. `scaling.recovery` stays outside the max
because it is a need for the debuff itself, not a reason to want the window.

**The greedy extra is 0.67 of the carry's greed** (`GREED_RECOVERY_SHARE`, 2026-11-26, SCORE-174). The full
greed over-credited greedy-3 carries beside recovery stunners across bosses: Miyabi beside Nangong, Sunbringer
and Evelyn beside Norma or Roxy. **It can't go lower** without breaking owner-stated ladders that rest on it:

* Nangong/Miyabi/Yuzuha must stay Miyabi's best team (rankings TESTs 79 and 82; Girtablullu is the tightest).
* Nangong must stay Miyabi's best partner (TEST 81).
* The two-greedy contention case (mechanics TEST 24).

At 0 those failed; 0.58 is the floor, and 0.67 leaves a margin. The greedy free-ultimate doubling [ULT-03]
stays at ×2: any cut flips Dialyn under Norma as Yixuan's stunner (rankings TESTs 61 and 107).

### [SCAL-04] A need of 1 is an appetite, not a dependency

The cohesion needs charge starts **above** weight 1. A `scaling.<key>: 1` says "this feeds me,
but I do not depend on it": rewarded through the L4 need channel when supplied, never charged
when not. Owner's framing, and it is a statement about what weight 1 *means*, not a carve-out for
one key. Today it touches only Aria's `veils: 1` (Miyabi's `ultimates: 1` is already exempt via
`NATURALLY_AVAILABLE_NEEDS`).

**Some Aria rows went slightly *down* from this, and that is not a bug.** Cohesion is a geometric
mean, so removing a term also removes its weight; if the removed term was better than the team's
average, the mean falls. Removing a penalty is not strictly monotonic here.

See `[TWM-02]` for what weight 2 does, the next rung of the same ladder.

### [SCAL-05] `scaling.maim` is paid per teammate armorer, never by the consumer

A supplier is never its own consumer, the same rule as `chain:extra` and `[ULT-01]`. Sunbringer's
own fourth hit does trigger Maim and feed her Willpower, but that is her kit working on its own
and is folded into her baseline; what the team changes is whether a second armorer feeds her more.

The supply is linear and uncapped: a three-armorer team is not a shape the roster builds, so a cap
was not worth the extra constant. `MAIM_FED_MULT` is 4, matching `ANOMALY_ELEMENT_MULT`, the other
per-teammate head-count bonus.

### [SCAL-07] A chain need's rate scales with its weight

`CHAIN_NEED_RATE_BY_WEIGHT` multiplies the need rate for `scaling.chains`: **0.4** at weight 1, **0.7**
at 2, **1.0** at 3 (owner, 2026-11-17). A weight-1 chain need ("this feeds me, I don't depend on
it") was otherwise paid as much per point as Sigrid's or Evelyn's 3. With Norma (1) and Starlight
Billy (1) declaring it, that alone gave Norma 14 beside Starlight Billy, and 14 from Astra beside
Severian.

It moved 1644 rows, all with Norma, Starlight Billy or Pyrois, all down. Beside Starlight
Billy/Lucia on Thrall, Norma now leads Dialyn by 2.9, inside one rank band. Rankings TEST 61 pins
that band, and bucketing TEST 8 pins the routing it allows.

### [SCAL-08] An attacker whose kit an element's anomaly switches on: a flat kit switch

> **Declared carve-out, not an emergent fix.** This is a deliberate, unit-specific fit for Sigrid,
> accepted by the owner as a release-deadline measure. Do not build on it. If a second unit ever
> uses this mechanic, refit the constant against both; remove it once the mechanic is modelled
> properly, or move it into the conventional-fit credit [COMP-01] when that is reviewed.

Owner (2026-11-18): Roxy's wind anomaly activates a part of Sigrid's kit that Norma cannot, and that
is what offsets Norma's extra chains. Sigrid's `scaling["anomaly:wind"]` stays at **1**: she is only
rewarded when wind anomaly is present, never punished when it is not. Sigrid players (2026-11-19):
Roxy is her best stunner, just ahead of Norma; both beat Ju Fufu.

So an element-scoped anomaly need on a **non-anomaly DPS** is a **kit switch**: it pays
`ANOMALY_KIT_SWITCH` (**40**) per point of need whenever any source of that element is on the team,
however much there is. The shared `ANOMALY_ELEMENT_MULT` (4 per unit of supply) still pays anomaly
carries (Grace's electric), self-counting pseudo-anomaly stunners (Roxy) and the generic
`scaling.anomaly` (Remielle, Harumasa). Today only Sigrid qualifies.

It was first a rate (60 × supply, 2026-11-18), which paid Sigrid only about 19.5 because Roxy's
`utility["anomaly:wind"]: 1` counts as 0.325 of an anomaly source. A switch is what the kit does,
and it removed that odd scaling. 40 is fitted together with Sigrid's `scaling.chains` going 3 → 2
(players): Roxy edges Norma on wind-weak bosses and ties her elsewhere (rankings TEST 113), and
Sigrid sits within two bands of Severian on Thrall (TEST 112, owner) and level on Revenant (TEST
100). 2,388 rows moved, all Sigrid teams.

**Known gap.** Players also say Ju Fufu is "not so far down" from Norma beside Sigrid; she is still
about four bands under. Norma's chain credit is deliberately left alone ([SCORE-156]).

### [SCAL-09] Two dominant carries clash: a heavy team factor, not a disqualification

Resolves SCORE-170 (owner design, 2026-11-25). Seed was scored as a good partner for Sigrid,
Severian and other attackers she should never be paired with: Norma/Seed/Sigrid was Great on
Revenant, which the owner called "totally whack". Nothing in the engine could express "this carry
will not share a team with that one".

**The factor.** `DOMINANT_CLASH_FACTOR` (0.6) multiplies the whole team score when two or more
members declare `scaling.dominant`. 0.6 is the weight the engine already gives an "unconventional,
no interaction" structure, which drops a Great team about two bands. A factor rather than a
points charge, so it bites the same however strong the pair is.

**Isolated from the rest of the score.** The flag is skipped by every loop that reads `scaling` as
needs (`declaredNeedLoad`, `ruptureNeedLoad`, and the pull engine's `CODEPENDENT_SKIP_KEYS`).

**Measured.** 1,159 rows moved, every one with two dominant carries, each at 0.598–0.602× its old
score; 0 exceptions. Pinned by mechanics TEST 63.

### [SCAL-10] The attacker need is fed only by a non-dominant attacker

Resolves the last part of SCORE-178 (owner design, 2026-12-02). Seed declared `scaling: { attacker: 3 }`
from the first mechanics milestone. The declaration was removed in a later fill-in pass on the belief that
the engine never read it. In fact the L4 block (`need(attacker-role)`) had been there all along with no
declarer. At weight 3 it would also have been charged as an unmet need, since nothing supplies
`attacker` ([SCAL-04]).

**The gate.** Reinstated at weight 1, paid only by attack-role teammates that are not `scaling.dominant`.
Owner: dominant was added to tell Seed who is a suitable partner, so it should decide this too, not a
named list. Cissia and Orphie pay it through their effective roles (pseudo-roles keep `attack`).

**Measured.** 2,189 rows moved, every one a Seed team, all up, L4 only, 0 exceptions; median +5.9.
No Seed team with a dominant partner moved, and every viable Seed team without one did. Two non-dominant
partners pay twice (Anton/Cissia/Seed +13–15, still bottom-of-board). Typhon Trigger/Seed/Cissia 317.3 Good
→ 323.3 Great, over Sigrid (319.5) and YSG (318.3). Calibration anchors unchanged. Pinned by mechanics
TEST 66 and rankings TEST 117.

**Evelyn made dominant** (owner, 2026-12-02). 693 rows moved, all Evelyn teams, all down, 0 exceptions: Evelyn beside
another dominant carry took the ×0.6 clash (0.597–0.615 of the old score), and Seed + Evelyn teams lost Seed's attacker need.
