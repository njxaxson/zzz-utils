# Anomaly Reactions: Disorder and Vortex

When two *different* elements sit on the same enemy, they react. This page covers what
counts as a reaction, who counts as a partner, and the one boss property that switches the
whole system off.

## The two reactions

* **Disorder** — both elements are non-wind. The standard reaction.  Disorders also clear the underlying anomaly procs that triggered them.
* **Vortex** — exactly one of the two is wind. Damage scales off the **non-wind** element's tier. Unlike disorders, vortexes retain the effects of the anomaly procs that triggered them.

Two of the same element do nothing. Wind plus wind does nothing.

But an [element variant](elements-and-roles.md#element-variants) is *not* the same element.
A variant fills its own gauge, so Miyabi's frost genuinely disorders with plain ice from
Soukaku or Promeia. Reaction detection is therefore variant-aware.

The proc-clearing difference between disorders and vortexes is relevant. Some agents only trigger damage or damage boosts when an anomaly proc is present. For example, Promeia and Aria only trigger ablooms when an anomaly proc is active; disorders clear procs and limit their ability to apply abloom (although in that case, abloom damage would be replaced by the disorder damage, so this is not necessarily a loss). 

### The Miyabi/Soukaku bug worth knowing about

Every reaction check compares variants, in every layer. Mixing base-element and variant checks
lets Miyabi/Soukaku collect a boss's disorder-weakness credit at one layer while Miyabi is paid
nothing for the disorder at another. The one legitimate exception is the boss-anomaly-state
comparison, which stays on base elements because `anomaly:state` values are named after them.

## Who counts as a reaction partner

Anything that lands an element on the target. Not anything with a particular role.

A unit contributes its own gauge element when it holds an effective `anomaly` role, **and**
it contributes every element it annotates as `utility["anomaly:<element>"]` regardless of
role. A proc is a proc whoever fires it. So a pure enabler with no anomaly role still
completes reactions for its teammates while earning no reaction of its own.

The element a unit *contributes* is the same string it is *excluded from reacting with* —
that is why the engine keeps a separate "own gauge element" concept. Collapse those two ideas
and a unit starts disordering with itself.

## Vortex tiers

Highest to lowest:

> ice ≫ fire ≈ physical ≈ ether > electric > element variants

Frost, auricInk, honedEdge and genesisFlare are all low and equal. The exact numbers live in
`VORTEX_TIERS` in the scorer — read them there rather than trusting a number written down
here. This tiering is a large part of why a plain ice anomaly agent beats frost-variant Miyabi
on a wind boss — though not all of it, and the difference matters.

Frost carries the same 0.8 as the other variants. Do not suppress it to produce the
Miyabi-dislikes-wind result — that would be synthetic suppression of one unit, not a statement
about the element. Miyabi dislikes wind because vortex damage scales on the proccing agent's
Anomaly Proficiency, which for her is low.

One number is load-bearing and is guarded in code: frost must stay **below**
`VORTEX_PRIMARY_MIN`, because that comparison is what charges a Miyabi + wind team for wasting
its vortex. At 0.8 against 1.0 the margin is 0.2, so the scorer throws at load if anyone closes
it.

## The tier is a pooled mean, not the best element on the team

Vortex events are gated by the **wind agent's** cyclones, and that is a limited resource the
non-wind agents share. A second non-wind element does not add vortex events, it splits them — so
a weak element in the pool genuinely dilutes what the wind agent produces.

The tier is therefore the **mean of the distinct non-wind elements the team lands**, not the max
over them. A max let the best element hide the worst and counted a shared resource once per
agent.

| team | pool | tier |
|----|----|----|
| Promeia + Velina | ice | 4.0 |
| Nangong + Promeia + Velina | ether, ice | 3.0 |
| Nangong + Miyabi + Velina | ether, frost | 1.4 |
| Miyabi + Velina | frost | 0.8 |

This is why `Nangong/Miyabi/Velina` is a poor team despite Nangong plus Velina looking like a
plausible anomaly shell: Miyabi's frost drags the pool down for everyone, including Nangong.

**Remielle teams are deliberately untouched.** She is lumen and fills no gauge, so a
`<carry>/Remielle/Velina` team has exactly one non-wind element and its pool cannot be diluted.

**A wind-anomaly-state boss does not pool either.** Scorched Horizon's wind is permanent and
consumes every proc the team applies, so vortex events scale with proc count rather than with one
agent's cyclones. Nothing is shared, so nothing dilutes, and each agent reads its own element.

## Vortex damage scales on the proccer's Proficiency

A vortex's damage is the element's multiplier times the **Anomaly Proficiency of the agent whose
non-wind proc was consumed**. So two agents of the same element are not worth the same to a wind
partner, and that is what separates them.

Miyabi is the case this exists for. Her AP is genuinely low — her damage runs through crit rather
than through Proficiency — so her vortexes are small whatever element she carries. That, not a
suppressed frost tier, is why she is a poor Velina partner. Grace is the mirror: electric is the
weakest wind mix-in and she is good there anyway, because her AP is naturally high.

Effective AP is base `ap` plus whatever the unit's declared `scaling.am` converts out of its
**own** `stats.am`. No teammate appears in it: nobody in the game hands anybody Anomaly Mastery,
so Alice, Promeia and Vivian convert what their own build carries, and Miyabi — who declares no
Mastery appetite — converts nothing however much Mastery she has. See
[stats](../data-model/stats.md) and `[AP-01]`.

## Tier values are compressed before they are paid

A tier is a **damage** ratio out of the game. A team's **value** is not linear in one damage
channel — the score sums many channels, and one of them running away does not make the team that
much better — so the spread is compressed at the square root before payout, anchored at 2.

This is the same argument, and the same shape, that buff delivery already uses: `scaleImpact`
prices a buff at the square root of its L4 coefficient because a support's share of a team's
damage is not linear in its pair coefficient. See `[COH-03]`.

| element | tier | value paid |
|----|----|----|
| ice | 4.0 | 2.83 |
| fire, physical, ether | 2.0 | 2.00 |
| electric | 1.0 | 1.41 |
| frost, auricInk, honedEdge, genesisFlare | 0.8 | 1.26 |

Anchored at 2 so the majority of the roster does not move at all; only the outliers compress. The
ice-to-ether ratio falls from 2.00 to 1.41.

**Ice is 4.0, not the game's own ratio.** It is lowered on playtesting grounds — the
ice-versus-ether difference is not enough to put Promeia over Aria in practice, so the datum was
judged wrong rather than the model. Recorded as a deliberate
divergence in [adjudications](../notes/adjudications.md), not left to look like a tuning slip.

### Two tiers, and the difference matters

| field | what it is | who reads it |
|----|----|----|
| `vortexTier` | the pooled mean | every damage payout, and every "is there a vortex here" gate |
| `ownVortexTier` | this unit's own element's tier | **only** the wasted-vortex cohesion charge |

The split is load-bearing. The cohesion charge asks whether any carry's *own* element makes
vortex worth building around, which is a property of that carry rather than of the team's diluted
pool. Point it at the pooled value instead and Miyabi in `Nangong/Miyabi/Velina` reads 1.4,
clears `VORTEX_PRIMARY_MIN`, and the charge silently stops firing — worth about **+70** to the
team the charge exists to punish. Mechanics TEST 28 pins both halves.

**Neither AP nor tier compression touches the stored tier either**, for the same reason and by
the same route. Both scale the payout. Compressing the stored value would lift frost to 1.26 and
clear the threshold; folding AP in would let a high-AP agent clear it on a bad element. Three
different ways to reach one trap — hence `[VTX-02]`, `[VTX-03]` and `[VTX-04]`.

## Boss anomaly state

`mechanics["anomaly:state"]` is the single biggest modifier in this area. A boss with it
permanently carries that element's anomaly, and it **immediately consumes every anomaly the
team applies**. Team-side reactions are suppressed: each agent reacts once with the boss and
that is all. Agents sharing the boss's element get nothing.

> **The distinction that trips everyone up:** a boss being *weak to wind* is a `weaknesses[]`
> entry and does nothing at all to anomaly reactions. A boss having *wind anomaly state* is a
> different field and changes everything. A boss can have either without the other.

An anomaly carry whose element can't vortex is rated anomaly −1 on a wind-state boss, whatever the
boss's own rating [SHILL-04].

## Polarity disorders

Polarity disorders are a subclass of disorder. Yuzuha's `buffs.disorders` amplifies them, and
a `utility.disorders` provider forces disorder occurrences that **bypass anomaly-state
suppression**.

The occurrence still feeds `scaling.disorders` at full weight, so a unit like Miyabi whose
damage transforms with disorder count keeps working. But the polarity *damage* itself is
heavily discounted on a wind-anomaly boss.

### Polarity assaults are a different thing

A polarity **assault** is an extra physical anomaly proc. Alice's polarity assaults are extra
*physical* anomaly procs — nothing more. They are not disorders: they generate none, satisfy
no `scaling.disorders`, and are not what `utility.disorders` means.

Only **Nangong**, **Yanagi** and **Kafka** generate polarity disorders solo. Alice does not;
annotating her as though she did produces a phantom "Alice exception" in the scoring.

What assaults *do* affect is the team's anomaly proc count, which anomaly-quantity scalers
cash in. That is modelled as `utility["anomaly:<element>"]` — see
[utility](../data-model/utility.md).

### Disorder-class damage is a different thing too

Some damage is *counted as* Disorder damage without being a Disorder. Kafka's **Lightning Lash**
arcs are the case (beta 3.4.3: "All DMG dealt by Kafka's [Lightning Lash] is considered [Disorder]
DMG"). Disorder-damage buffs (`buffs.disorders`) amplify them, but they are not Disorder
occurrences, so they feed no `scaling.disorders`: they do not build Miyabi's or Alice's stacks
(owner, 2026-11-08).

Kafka's **Polarity Disorder** is a real Disorder. Her text calls it "a special [Disorder] effect"
that "does not remove the target's Attribute Anomaly", which is word for word Yanagi's Polarity
Disorder. So her `utility.disorders: 2` stands: it represents her polarity disorders, not her arcs.
Her arcs are part of her `damage.polarity` delivery and supply nothing.

In theory, future units could create uniquely create different element procs, such as polarity shocks, which

would be a polarity version of an electric anomaly shock.  The terminology polarity generally implies that the anomaly proc or disorder does not come from normal building of a gauge but is triggered instantaneously

as part of the agent’s kit.

## Related

* [Disorder supply](disorder-supply.md) — how the engine measures how many disorders a team
  actually produces, and how a consumer gets paid for them.
* [Lumen](lumen.md) — lumen fills no gauge and so generates neither disorder nor vortex.



## Code notes

### [VTX-01] The vortex tier is a pooled mean, not a max

Covered in full under
[The tier is a pooled mean](#the-tier-is-a-pooled-mean-not-the-best-element-on-the-team) above. In short: cyclones
are shared, so a second non-wind element splits the vortex events rather than adding to them, and
a weak element dilutes the pool for everyone.

### [VTX-02] The wasted-vortex gate reads a carry's OWN tier

### [VTX-03] AP scales the vortex payout, never the stored tier

### [VTX-04] Tier values are compressed at the square root before payout, anchored at 2

All three are one trap reached three ways, covered together under
[Two tiers, and the difference matters](#two-tiers-and-the-difference-matters) above. The stored
tier is what the wasted-vortex cohesion charge compares against `VORTEX_PRIMARY_MIN`; AP, tier
compression and pooling all scale the **payout** instead. Let any of them touch the stored value
and the charge silently stops firing, worth about +70 to the team it exists to punish.

**Why compress at all.** A vortex tier is a damage ratio out of the game, and a team's value was
argued not to be linear in any one damage channel. That is the same argument and the same shape as
buff delivery, which prices a buff at the square root of its L4 coefficient ([COH-03]).

**Why 2 is the anchor.** Fire, physical and ether all sit at 2, so they do not move at all and only
the outliers compress:

| Element | Raw tier | Paid as |
|----|----|----|
| ice | 4.5 | 3.00 |
| electric | 1 | 1.41 |
| the variants | 0.8 | 1.26 |

The ice:ether ratio falls from 2.25 to 1.50.

**Re-check pending.** The original reasoning also said "the score sums many channels and then
soft-caps". The L4 soft cap has since been removed, so this argument needs re-measuring against
the uncapped engine, not just rewording (`scorer-math-every-curve-earns-its-place.md`, step 2).


### [VTX-05] A vortex event has one damage number, and it is paid once

A vortex fires when a wind agent's cyclone meets a non-wind proc. The engine splits the event's
value between the two participants, asymmetrically on purpose:

| participant | credited for | scales by |
|----|----|----|
| the **wind enabler** | creating the events | a neutral element, her own Proficiency, her own proc rate |
| the **proc owner** | the event's damage | the pooled tier, their Proficiency, their proc rate, any proc-damage buff |

Scaling both halves by the partner's element would land the element twice: Velina would score
differently beside Promeia and Aria for supplying identical wind. A **proc-damage buff** is damage,
so for the same reason the wind agent's half does not scale by it. See `[BUFF-08]`.

**But she still procs.** Being the static half of a vortex does not mean she made no proc, so the
wind enabler is the one vortex consumer still paid in the direct proc-damage channel — for a buff
that covers **her** procs, i.e. the bare `anomaly` key, not `anomaly:physical`. Without that
carve-out her own proc damage is priced nowhere.

**Below `VORTEX_PRIMARY_MIN` the neutral reading is dropped.** That threshold is already the
engine's "is there a vortex carry here" question, so under it the wind agent reads what the pool is
actually worth: neutral beside Aria or Promeia, frost's 0.8 beside Miyabi alone, because there her
cyclones really produce nothing. Without this the element-neutral credit over-rewards
`Miyabi/Velina/Yuzuha`, the worst pairing in the game. Pinned by TEST 62.

**Nothing here writes back to the stored tier.** AP, compression, proc rate and the proc-damage
buff all scale the **payout**. See `[VTX-02]` and `[VTX-03]`.

### [ANOM-01] Abloom is damage, and it is also a reaction

`damage.abloom` pays its dealer, as well as being read by abloom-weak bosses and a teammate's
`buffs.abloom` — a headline damage type has to contribute to its owner's output.

It is priced beside the implicit-disorder bonus rather than in the burst model, because it is not
burst: owner, *"abloom isn't burst damage; it is generally bonus damage applied when you hit
procced enemies."* It needs no stun window, so burst's stun-window semantics would be wrong for it.

Two gates:

* `abloom:free` (Velina's expiring cyclones) fires whether or not a proc is standing, so it is
  paid in full.
* Every other abloom needs a live proc, so it is discounted by `computeProcPersistence`. A
  disorder **consumes** both procs that made it; a vortex leaves them standing. That is why a
  proc-dependent abloom is worth less beside a heavy disorder engine.

**It also counts as a reaction for cohesion.** The "anomaly output goes nowhere" charge tests for a
vortex or a disorder, and a mono-element anomaly pair makes no disorder **by construction**.
Without abloom counting, `Phoenix/Burnice/Remielle` reads as a failed composition rather than a
deliberate one. Abloom is a reason to incentivise mono-elemental anomaly, and the cohesion half has
to agree with the damage half.

**`ABLOOM_BONUS` is capped by the Miyabi ladder, not by principle.** The anchored value is **7.5**
(`BOSS_WEAK.ABLOOM_PER_UNIT: 5` against `DISORDER_PER_UNIT: 4`, scaled by `MULT.DISORDER_BONUS: 6`,
so the boss layer and L4 agree). It sits at **4**, because at 4.2 Vivian's `abloom: 3` lifts
`Miyabi/Remielle/Vivian` past `Nangong/Miyabi/Yuzuha` — a rung TESTs 79/82 pin, holding by **0.3**.
Scaling abloom by proc rate as well (the "frequency" half of the owner's magnitude×frequency
reading) breaks the same rungs plus `yanagi-over-burnice-yuzuha-third`. Both were measured and
reverted.

The weights encode magnitude **times** frequency as one number, per the owner: Promeia and Phoenix
(high magnitude, low frequency) and Vivian (slightly lower magnitude, very high frequency) at 3,
Aria at 2, Grace, Burnice and Nangong at 1. Burnice genuinely deals less abloom than Promeia,
Vivian or Aria — that is data, not an under-annotation.

### [ANOM-02] Disorder-damage buffs scale the implicit disorder bonus

The implicit disorder bonus is `DISORDER_BONUS × procDamageFactor × (1 + DISORDER_BUFF_SCALE × Σ
team buffs.disorders)`, with the owner's own buff at the self share — the same shape as the vortex's
proc-buff compounding (`PROC_BUFF_VORTEX_SCALE`, `[BUFF-08]`), and the same constant, 0.15.

Why: paid only as flat pair payments (`[BUFF-07]`), a team built to stack disorder damage could not
out-earn a mixed vortex team — `Kafka/Velina/Yuzuha` beat `Kafka/Vivian/Yuzuha` on a neutral boss (owner:
wrong). Velina still keeps the wind-weak bosses. Pinned by mechanics TEST 56.
