# Anomaly Reactions: Disorder and Vortex

When two *different* elements sit on the same enemy, they react. This page covers what counts as
a reaction, who counts as a partner, and the one boss property that switches the system off.

## The two reactions

* **Disorder** — both elements are non-wind. Disorders clear the procs that triggered them.
* **Vortex** — exactly one of the two is wind. Damage scales off the **non-wind** element's tier.
  Vortexes leave the triggering procs standing.

Two of the same element do nothing; wind plus wind does nothing. But an
[element variant](elements-and-roles.md#element-variants) is *not* the same element: it fills its
own gauge, so Miyabi's frost disorders with plain ice from Soukaku or Promeia. Reaction detection
is variant-aware.

Proc clearing matters to agents whose damage needs a standing proc: Promeia and Aria only abloom
on an active proc, so disorders limit their abloom (though disorder damage replaces it).

### The Miyabi/Soukaku bug worth knowing about

Every reaction check compares variants, in every layer. Mixing base-element and variant checks
lets Miyabi/Soukaku collect a boss's disorder-weakness credit at one layer while Miyabi is paid
nothing for the disorder at another. The one exception is the boss-anomaly-state comparison,
which stays on base elements because `anomaly:state` values are named after them.

## Who counts as a reaction partner

Anything that lands an element on the target, not anything with a particular role. A unit
contributes its own gauge element when it holds an effective `anomaly` role, **and** every element
it annotates as `utility["anomaly:<element>"]` regardless of role. So a pure enabler completes
reactions for teammates while earning none of its own.

The element a unit *contributes* is the same string it is *excluded from reacting with*, which is
why the engine keeps a separate "own gauge element" concept. Collapse the two and a unit disorders
with itself.

## Vortex tiers

> ice ≫ fire ≈ physical ≈ ether > electric > element variants

Frost, auricInk, honedEdge and genesisFlare are low and equal (0.8). Read the numbers from
`VORTEX_TIERS` in the scorer.

Do not suppress frost to produce the Miyabi-dislikes-wind result — that is synthetic suppression
of one unit, not a statement about the element. Miyabi dislikes wind because vortex damage scales
on the proccer's Anomaly Proficiency, and hers is low.

Frost must stay **below** `VORTEX_PRIMARY_MIN` (1.0): that comparison charges a Miyabi + wind team
for wasting its vortex. The scorer throws at load if anyone closes the gap.

**Ice is 4.0, not the game's own ratio**, on playtesting grounds: the ice-versus-ether difference
does not put Promeia over Aria in practice. A deliberate divergence recorded in
[adjudications](../notes/adjudications.md).

## The tier is a pooled mean, not the best element on the team

Vortex events are gated by the **wind agent's** cyclones, a limited resource the non-wind agents
share. A second non-wind element splits the events rather than adding to them, so the tier is the
**mean of the distinct non-wind elements the team lands**, not the max.

| team | pool | tier |
|----|----|----|
| Promeia + Velina | ice | 4.0 |
| Nangong + Promeia + Velina | ether, ice | 3.0 |
| Nangong + Miyabi + Velina | ether, frost | 1.4 |
| Miyabi + Velina | frost | 0.8 |

So `Nangong/Miyabi/Velina` is poor: Miyabi's frost drags the pool down for everyone.

**Remielle teams are untouched.** She is lumen and fills no gauge, so `<carry>/Remielle/Velina`
has one non-wind element and cannot be diluted.

**A wind-anomaly-state boss does not pool.** Scorched Horizon's wind consumes every proc, so
vortex events scale with proc count, nothing is shared, and each agent reads its own element.

## Vortex damage scales on the proccer's Proficiency

A vortex's damage is the element's multiplier times the **Anomaly Proficiency of the agent whose
proc was consumed**. Miyabi's AP is low (her damage runs through crit), so her vortexes are small
whatever her element. Grace is the mirror: electric is the weakest wind mix-in, but her AP is high.

Effective AP is base `ap` plus whatever the unit's `scaling.am` converts out of its **own**
`stats.am`. Nobody in the game hands out Anomaly Mastery, so no teammate appears in it. See
[stats](../data-model/stats.md) and `[AP-01]`.

## Tier values are compressed before they are paid

The payout uses the tier compressed at the square root, anchored at 2. See `[VTX-04]`.

| element | tier | value paid |
|----|----|----|
| ice | 4.0 | 2.83 |
| fire, physical, ether | 2.0 | 2.00 |
| electric | 1.0 | 1.41 |
| frost, auricInk, honedEdge, genesisFlare | 0.8 | 1.26 |

### Two tiers, and the difference matters

| field | what it is | who reads it |
|----|----|----|
| `vortexTier` | the pooled mean | every damage payout, and every "is there a vortex here" gate |
| `ownVortexTier` | this unit's own element's tier | **only** the wasted-vortex cohesion charge |

The cohesion charge asks whether a carry's *own* element makes vortex worth building around — a
property of the carry, not the diluted pool. Point it at the pooled value and Miyabi in
`Nangong/Miyabi/Velina` reads 1.4, clears `VORTEX_PRIMARY_MIN`, and the charge silently stops
firing (about +70 to the team it exists to punish). Mechanics TEST 28 pins both halves.

**Neither AP nor compression touches the stored tier either.** Compressing it would lift frost to
1.26 and clear the threshold; folding AP in would let a high-AP agent clear it on a bad element.
Three ways to one trap — `[VTX-02]`, `[VTX-03]`, `[VTX-04]`.

## Boss anomaly state

`mechanics["anomaly:state"]` is the biggest modifier here. The boss permanently carries that
element's anomaly and **immediately consumes every anomaly the team applies**. Team-side reactions
are suppressed: each agent reacts once with the boss. Agents sharing the boss's element get
nothing.

> **The distinction that trips everyone up:** a boss *weak to wind* is a `weaknesses[]` entry and
> does nothing to anomaly reactions. A boss with *wind anomaly state* is a different field and
> changes everything.

An anomaly carry whose element can't vortex is rated anomaly −1 on a wind-state boss, whatever the
boss's own rating [SHILL-04].

## Polarity disorders

A subclass of disorder. Yuzuha's `buffs.disorders` amplifies them, and a `utility.disorders`
provider forces occurrences that **bypass anomaly-state suppression**. The occurrence still feeds
`scaling.disorders` at full weight (Miyabi keeps working), but the polarity *damage* is heavily
discounted on a wind-anomaly boss.

"Polarity" means the proc or disorder is triggered instantly by the kit rather than built through
a gauge. A future polarity shock would be the polarity version of an electric proc.

### Polarity assaults are a different thing

Alice's polarity **assaults** are extra *physical* anomaly procs — nothing more. They generate no
disorders, satisfy no `scaling.disorders`, and are not what `utility.disorders` means. Only
**Nangong**, **Yanagi** and **Kafka** generate polarity disorders solo; annotating Alice as though
she did produces a phantom "Alice exception". Assaults raise the proc count, modelled as
`utility["anomaly:<element>"]` — see [utility](../data-model/utility.md).

### Disorder-class damage is a different thing too

Kafka's **Lightning Lash** arcs are *counted as* Disorder damage without being a Disorder. Disorder
damage buffs (`buffs.disorders`) amplify them, but they feed no `scaling.disorders`: they do not
build Miyabi's or Alice's stacks (owner ruling).

Kafka's **Polarity Disorder** is a real Disorder — her text matches Yanagi's (a special Disorder
that does not remove the Attribute Anomaly). Her `utility.disorders: 2` represents those, not her
arcs, which are part of her `damage.polarity` and supply nothing.

## Related

* [Disorder supply](disorder-supply.md) — how many disorders a team produces, and how a consumer
  is paid for them.
* [Lumen](lumen.md) — lumen fills no gauge and generates neither disorder nor vortex.

## Code notes

### [VTX-01] The vortex tier is a pooled mean, not a max

See [The tier is a pooled mean](#the-tier-is-a-pooled-mean-not-the-best-element-on-the-team):
cyclones are shared, so a second non-wind element splits the vortex events, and a weak element
dilutes the pool for everyone.

### [VTX-02] The wasted-vortex gate reads a carry's OWN tier

### [VTX-03] AP scales the vortex payout, never the stored tier

### [VTX-04] Tier values are compressed at the square root before payout, anchored at 2

`[VTX-02]`–`[VTX-04]` are one trap reached three ways; see
[Two tiers, and the difference matters](#two-tiers-and-the-difference-matters). The stored tier is
what the wasted-vortex charge compares against `VORTEX_PRIMARY_MIN`; AP, compression and pooling
scale the **payout** only.

**Why compress at all.** A tier is a damage ratio out of the game, and a team's value is not linear
in one damage channel — the same shape as buff delivery, which prices a buff at the square root of
its L4 coefficient ([COH-03]).

**Why 2 is the anchor.** Fire, physical and ether sit at 2, so the majority of the roster does not
move and only the outliers compress (ice:ether is paid as 1.41, not the raw 2.00).

**Re-check pending.** The original argument assumed the L4 soft cap, which is gone; it needs
re-measuring against the uncapped engine (`scorer-math-every-curve-earns-its-place.md`, step 2).

### [VTX-05] A vortex event has one damage number, and it is paid once

A vortex fires when a wind agent's cyclone meets a non-wind proc. The engine splits the value
between the two participants, asymmetrically on purpose:

| participant | credited for | scales by |
|----|----|----|
| the **wind enabler** | creating the events | a neutral element, her own Proficiency, her own proc rate |
| the **proc owner** | the event's damage | the pooled tier, their Proficiency, their proc rate, any proc-damage buff |

Scaling both halves by the partner's element lands the element twice: Velina would score
differently beside Promeia and Aria for identical wind. A **proc-damage buff** is damage, so it
does not scale the wind half either (`[BUFF-08]`).

**But she still procs.** The wind enabler is the one vortex consumer still paid in the direct
proc-damage channel — for a buff covering **her** procs (the bare `anomaly` key, not
`anomaly:physical`). Otherwise her own proc damage is priced nowhere.

**Below `VORTEX_PRIMARY_MIN` the neutral reading is dropped**: the wind agent reads what the pool
is worth (frost's 0.8 beside Miyabi alone), because her cyclones really produce nothing. Otherwise
`Miyabi/Velina/Yuzuha`, the worst pairing in the game, is over-rewarded. Pinned by TEST 62.

**Nothing here writes back to the stored tier** (`[VTX-02]`, `[VTX-03]`).

### [ANOM-01] Abloom is damage, and it is also a reaction

`damage.abloom` pays its dealer, as well as being read by abloom-weak bosses and a teammate's
`buffs.abloom`. It is priced beside the implicit-disorder bonus, not in the burst model: owner,
*"abloom isn't burst damage; it is generally bonus damage applied when you hit procced enemies."*

* `abloom:free` (Velina's expiring cyclones) needs no standing proc, so it is paid in full.
* Every other abloom needs a live proc, so it is discounted by `computeProcPersistence`: a
  disorder **consumes** both procs, a vortex leaves them.

**It also counts as a reaction for cohesion.** The "anomaly output goes nowhere" charge tests for a
vortex or disorder, and a mono-element pair makes no disorder **by construction**; without abloom
`Phoenix/Burnice/Remielle` reads as a failed composition rather than a deliberate one.

**`ABLOOM_BONUS` is capped by the Miyabi ladder, not by principle.** The anchored value would be
7.5; it sits at **4** because at 4.2 Vivian's `abloom: 3` lifts `Miyabi/Remielle/Vivian` past
`Nangong/Miyabi/Yuzuha` (a rung TESTs 79/82 pin, holding by 0.3). Rejected: scaling abloom by proc
rate too, because it breaks the same rungs plus `yanagi-over-burnice-yuzuha-third`.

Weights encode magnitude **times** frequency (owner): Promeia, Phoenix and Vivian at 3, Aria at 2,
Grace, Burnice and Nangong at 1. Burnice's low abloom is data, not under-annotation.

### [ANOM-02] Disorder-damage buffs scale the implicit disorder bonus

The implicit disorder bonus is `DISORDER_BONUS × procDamageFactor × (1 + DISORDER_BUFF_SCALE × Σ
team buffs.disorders)`, with the owner's own buff at the self share — the same shape and constant
(0.15) as the vortex's proc-buff compounding (`PROC_BUFF_VORTEX_SCALE`, `[BUFF-08]`).

Why: paid only as flat pair payments (`[BUFF-07]`), a team built to stack disorder damage could not
out-earn a mixed vortex team (owner: `Kafka/Vivian/Yuzuha` must beat `Kafka/Velina/Yuzuha` on a
neutral boss). Velina keeps the wind-weak bosses. Pinned by mechanics TEST 56.
