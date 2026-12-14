# L4: Mechanical Synergy

The core layer. Every ordered supplier → consumer pair in the team is evaluated, then
team-wide bonuses are added on top.

## The three per-pair components

**Baseline Affinity** — broad stat interactions. ATK, crit rate and crit damage to attackers;
anomaly buffs to anomaly agents; DEF buffs to DEF scalers; defense and element debuffs to
damage contributors; stun infrastructure to window-dependent carries.

**Plus one term that is not a pair.** A unit whose kit buffs *itself* — Severian's crit damage
beside another wind unit — adds that buff to what its teammates pour into it, priced exactly as a
teammate's would be. See `[BUFF-09]` in [buffs and debuffs](../data-model/buffs-and-debuffs.md).

**And one term for a plain attacker doing the conventional job.** A single attacker with a fit
stunner and a fit support collects a credit in proportion to its tier, provided its kit asks for
nothing a teammate can feed. See [COMP-01](#comp-01-the-conventional-fit-credit) below.

**Need Fulfilment** — the supplier provides something the consumer explicitly *scales* with.
The highest-value category, and where `replaces` and `converts` apply.

**Stun Emergence** — the consumer has burst damage that benefits from the supplier's stun
infrastructure.

## Then, team-wide

Anomaly reaction bonuses (vortex and disorder per agent), Refringe and its cascades, Maim,
anomaly-quantity scaling, [diametric synergy](diametric-synergy.md), an on-element /
off-element modifier, and the conditional
[under-activation penalty](../data-model/predicates.md).

The total is **not compressed**. Rejected: a hyperbolic soft cap on the total, because its ceiling
is fixed while the roster is not, so it gets progressively worse at separating new top-end units
and buries mispricings rather than preventing them. See [known pitfalls](../notes/known-pitfalls.md)
before proposing anything shaped like it. The supportless judgement lives in the structure factor,
`[PIPE-02]`.

## Principles that govern L4

### Scarcity determines value

Foundational stats — ATK, CR, CD — are replaceable through equipment and score low. Specialist
mechanics — veils, chains, aftershock, abloom — are irreplaceable and score high.

A rare mechanic matching a consumer's scaling always beats a common stat buff, all else equal.

### Supply gates fulfilment, and undersupply is worse than linear

Partially meeting a need helps, but disproportionately less than the fraction suggests. Lucia's
`veils: 1` against YSG's `veils: 2` is worth well under half.

`ultimates` is the exception. There, partial supply is priced as a straight fraction of the
need met rather than flat-discounted. Ju Fufu's single ultimate earns roughly:

| Consumer | Their `scaling.ultimates` | Ju Fufu covers | She earns |
|----|----|----|----|
| Miyabi | 1 | All of it | 3.2 |
| Yixuan | 2 | Half | 1.6 |
| YSG | 3 | A third | 1.1 |

The reason is the same as the L5 exemption: ultimates arrive naturally and almost nothing
supplies them, so covering a need only partly is a smaller bonus, never a penalty. See
[the ultimates two-channel model](ultimates-two-channel.md).

### Ultimates are a limited primary-carry resource

Only one unit gets the free ultimate per window, so it goes to the best damage dealer. **Sub-DPS
units receive no ultimate provision at all.**

Quick assists are *not* limited and benefit everyone, sub-DPS included.

Provision is scaled by the consumer's ultimate **magnitude**: a free ultimate is worth far more
to Seed than to a unit with a basic one, and nothing at all to a unit whose ultimate is not a
real burst.

### Ultimates and chains are naturally available

A dedicated provider makes them arrive *faster*, which is correctly rewarded — but lacking one
is not a [cohesion](cohesion.md) failure. That produces a deliberate asymmetry between L4 and
L5, explained in [the two-channel model](ultimates-two-channel.md).

### Self-provision excludes a need from cohesion

Banyue both scales with and provides interrupt-resistance, so it never counts as unmet.

This differs from damage mechanics like aftershock or abloom, where a large part of the ceiling
is damage dealt *by buffed teammates* — self-provision does not cover that.

### Scaling comes in three flavours

| Flavour | Meaning | Example |
|----|----|----|
| **Direct** | Scaling matches an existing damage type, so feeding it leverages a high multiplier | Evelyn: `scaling.chains` plus `damage.chain` |
| **Transformative** | Scaling feeds a conversion into something else; missing it leaves the unit far below its ceiling | Miyabi: disorders into enhanced attacks |
| **Constant** | Steady passive amplification, where a buff pays twice | Alice and Vivian convert AM into AP, making AM buffs doubly valuable |

## Code notes

### [COMP-01] The conventional-fit credit

**The no-fuss principle** (owner ruling): many-mechanic kits have many chances to earn emergent
score gaps; a simple-but-strong carry has few, so this credit levels the field. Without it,
Severian (wants only a stunner and ATK/crit) ranks below Evelyn, a tier worse, because Norma is
paid for feeding Evelyn's chains: "a bazooka below a handgun because the handgun takes accessories".

**The rule.** The carry earns the credit when **all** of these hold:

1. The team is the conventional attack shape (one attacker, a stunner, a support or defense
   unit), by the same helper the classifier calls.
2. Neither the stunner (which must provide stun infrastructure) nor the support `avoid`s the
   carry's archetype (Lucia avoids attack; an unannotated support qualifies).
3. The kit is plain: nothing declared in `scaling` (a weight-1 appetite halves the credit, 2 or
   more removes it; `buffs` and `greedy` count; `quick-assists` does not, see
   [COMP-03](#comp-03-a-declared-quick-assist-need-is-met-once)); no team-scoped conditional in
   `damage`; no `totalize`; no `join` that mandates a second carry.

The tier ladder is the L2 carry bonus down to T1, then linear to 0 at T3; the on-/off-element
modifier scales it. It is not "a mechanic's existence has value": the consumer is the team, and
declared needs are already paid through the need channel, so need load switches it off.

**Who is out:** Seed, by her `join: ["attack"]` (owner ruling, settled in adjudications: she
"succeeds or fails based on the strength of the mechanical interactions she forces you to use");
Cissia, Pyrois, Hugo, Sigrid, Evelyn, YSG (needs or totalize).

**The rate is 1.0**, the smallest that lets Severian's best team beat Evelyn's on Butcher,
Marionettes and HollowVenger Truvia. **Settled — do not raise it to change these.**
`Lighter/Severian/Astra` trails `Lighter/Evelyn/Astra` on Butcher (Evelyn uses Lighter's buffs and Astra far better). Sigrid vs
Severian, owner ruling: ice-only-weak → Sigrid; wind-only-weak → Severian; weak to both → about
even; neutral to both → Sigrid. Rupture and armorer are untouched by design. Pinned by mechanics
TEST 45 (each gate, including Orphie as the support) and rankings TEST 99.

### [COMP-02] Totalize: no recovery double count, and a lower totalize-qty rate

Owner ruling: Hugo's kit is right (`totalize: 3`, T2.5), and its credit is sized so his best team
rates Good on the ice-weak bosses he is built for (Marionettes, Thrall, Revenant), never beats
Sigrid's, and among ice DPS beats only Ellen.

**Recovery counts totalize once.** The recovery debuff pays `burstWeight`, which already holds
`BURST_TOTALIZE`; it adds no separate `totalize × 2` term.

**Totalize-qty is 4.2.** `totalize × daze × MULT.TOTALIZE_QTY`, per stunner, prices what defines a
totalize carry: more stunners mean more stun time to convert. It is not a double count. Rejected:
removing it, because Hugo's best Marionettes team drops to OK. The rate is tight at both ends: at
4.2 Marionettes clears Good by 0.7 and Revenant sits 0.6 under Great; at 4 Marionettes falls out of
Good. Pinned by rankings TEST 101 (ice ordering on every boss) and TEST 102 (the Good floor).

### [COMP-03] A declared quick-assist need is met once

A carry that declares `scaling["quick-assists"]` (Severian, Anton) asks for at least one quick
assist. Any teammate with `utility["quick-assists"]` meets it, and a second or heavier supplier
(Astra's 3) adds nothing. So the need is paid once per carry, by the best supplier (first in team
order on a tie), with supply capped at the declared weight. `declaredNeedLoad` does not count it
as an appetite, so it never halves the [COMP-01] credit.

Only declared needs work this way. The implicit 0.25 quick-assist need every carry gets is paid
per supplier; applying the rule to it moves a large part of the corpus outside Severian and Anton.
Pinned by rankings TEST 95 (Roxy over Norma for Severian on wind-weak bosses).

### [COMP-04] A stunner sub-DPS is paid for her own damage

Norma and Roxy are stunners and real sub-DPS (`pseudoRole: ["subdps"]`). A unit that is both
`stun` and an active sub-DPS earns `MULT.STUNNER_SUBDPS_OUTPUT` (**16**) × its burst weight, for
the damage it deals itself; otherwise only its tier and the buffs it receives would count.

16 is the smallest rate at which Roxy beats Ju Fufu beside Severian and Sunna on all nine acceptance
bosses, Ju Fufu's off-field bonus included. Beside Cecilia, who switches on Severian's wind buff
herself, Ju Fufu may lead Roxy by up to one band (rankings TEST 111). Owner rulings: Norma leads Dialyn beside
Starlight Billy (TEST 61); Roxy shares a rung with Ju Fufu beside Starlight Billy and Yidhari on
Thrall (TESTs 108, 109); Roxy sits above Koleda for rupture (TESTs 109, 110). Yixuan's ladder
(TEST 107) is held by [ULT-03].

### [COMP-05] Rupture no-fuss credit

The [COMP-01] principle on rupture's own scale: most rupture carries "kick ass and go
home" (owner). A rupture carry with a fit stunner and a fit support earns an L4 credit. Its scale
is deliberately not derived from the attack credit, because what counts as no fuss differs by
archetype.

* `RUPTURE_NO_FUSS_CREDIT` 50 for T1 and above, less 5 per tier step below (Komano, T2.5: 42.5).
  Not the attack ladder's fall to 0: rupture's pool is thin, and Komano, the one A-rank carry, is
  a reasonable pick for the game. Owner ruling: his best team is Good, not Great, on Hunter and
  Pompey (rankings TEST 118); a flat 50 makes Hunter Great.
* **No fuss:** a `chains` need of weight 1 (Starlight Billy), and a gating need the carry supplies
  itself (Banyue's interrupt-resistance [TWM-04]). Other declared needs scale it down as in
  [COMP-01], which rules Yixuan out (ultimates and greedy).

**Why 50, with rupture's calibration target at 394 [CAL-05].** The owner's invariant (an
on-element T0/T0.5 carry on a 0-or-better boss is Excellent) covers Yidhari and Starlight Billy,
and one calibration factor scales them together with Yixuan. Yixuan doesn't earn this credit, so it
is the one lever that lifts them without lifting her. Targets: Yidhari Excellent on Butcher; Billy
Excellent on Fiend and Priest; Yixuan stays Excellent on Butcher and under Sigrid on Marionettes;
Billy over Yidhari on Thrall and under Sigrid (he may pass Severian there); Banyue near Evelyn on
Kusarikku. Yidhari and Banyue lines set most of rupture's anchor teams.

**The credit is permanent modelling** (owner ruling). Only the ×5 rupture-shill multiplier was a
stopgap, retired with [SHILL-02]. Pinned by mechanics TEST 61.
