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
The highest-value category, and where `replaces` and
`converts` apply.

**Stun Emergence** — the consumer has burst damage that benefits from the supplier's stun
infrastructure.

## Then, team-wide

Anomaly reaction bonuses (vortex and disorder per agent), Refringe and its cascades, Maim,
anomaly-quantity scaling, [diametric synergy](diametric-synergy.md), an on-element /
off-element modifier, and the conditional
[under-activation penalty](../data-model/predicates.md).

The total is **not compressed**. It used to pass through a hyperbolic soft cap, on the reasoning
that this preserved mid-range differentiation while preventing runaway mechanical stacking. The
cap was removed — its ceiling was fixed while the roster is not, so it made the engine
progressively worse at separating new top-end units, and it was burying mispricings rather than
preventing them. See [known pitfalls](../notes/known-pitfalls.md) before proposing anything
shaped like it. The supportless judgement it had been quietly enforcing now lives in the
structure factor, `[PIPE-02]`.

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

**The no-fuss principle** (owner). Kits with many particular mechanics have many chances to earn
emergent score gaps, while a simple-but-strong carry that makes no team-composition demands has
few. This credit levels that field, so the engine never charges for simplicity relative to
tactical team-building. [COMP-05] applies the same principle to rupture, on rupture's own scale.

A plain attack carry doing the conventional job earns an L4 credit in proportion to its tier.
Without it, L4 pays a carry only when a teammate meets a need the carry declared, so a carry that
declares nothing ranks below a weaker one that does. **The Severian case:** he is a top attack
carry who wants only a stunner and ordinary ATK/crit, yet ranked below Evelyn, a tier worse,
because Norma is paid for feeding Evelyn's chains on every team they share and nothing is counted
as feeding him. Owner: it scored a bazooka below a handgun because the handgun takes accessories.

**The rule.** The carry earns the credit when **all** of these hold:

1. The team is the conventional attack shape: one attacker, a stunner, and a support or defense
   unit. The classifier and this term call the same helper, so they cannot disagree about it.
2. The stunner provides stun infrastructure and does not `avoid` the carry's archetype.
3. The support does not `avoid` it either. That is what separates Lucia (who avoids attack) from
   Lucy. An unannotated support is neutral and qualifies.
4. The kit is plain:
   * nothing declared in `scaling` (a weight-1 appetite halves the credit, 2 or more removes it,
     and the `buffs` and `greedy` meta-flags count). `quick-assists` does not count: it is a
     small always-landing need, not an appetite (see [COMP-03](#comp-03-a-declared-quick-assist-need-is-met-once));
   * no team-scoped conditional in `damage`;
   * no `totalize`;
   * no `join` that mandates a second carry.

The tier ladder is the L2 carry bonus down to T1, then a straight line to 0 at T3, so Ellen and
Zhu Yuan get a small credit and T3–T4 get nothing. The credit joins the carry's L4 total beside
its self-buffs, so the on-/off-element modifier scales it like the need credit it stands in for.

**Why this is not "a mechanic's existence has value".** Nothing in the kit is paid for existing.
The consumer is the team: the credit is paid only when a fit stunner and a fit support are present
to cash the carry's damage. A carry with declared needs is already paid through the need channel,
which is why need load switches the credit off rather than stacking on it.

**Who is out, and why.**

| Unit | Why |
|----|----|
| Seed | Not a straightforward carry. Owner, 2026-12-01: she "succeeds or fails based on the strength of the mechanical interactions she forces you to use". Her `join` is `["attack"]`, and with Cissia or Orphie resolving as the support, `Trigger/Cissia/Seed` *is* the conventional shape, so the `join` gate is what keeps her out. Settled; see adjudications |
| Cissia | `scaling.buffs: 2` |
| Pyrois | Their strong ultimate turns on only beside a wind provisioner, and they are totalize |
| Hugo | Totalize. His real team is totalize plus double stun anyway |
| Sigrid, Evelyn, YSG | Declared needs, paid by the need channel |

**The rate is 1.0**, the smallest that lets Severian's best team beat Evelyn's on Butcher,
Marionettes and HollowVenger Truvia and pass Sigrid on about half the bosses; higher rates add
only one boss against each.

**Settled — do not raise the rate to change these.**

* `Lighter/Severian/Astra` trails `Lighter/Evelyn/Astra` on Butcher. Owner ruling: correct —
  Severian can't use Lighter's buffs and Evelyn can, and Evelyn gains far more from Astra.
* Sigrid outranks Severian on ice-weak bosses such as Butcher and Marionettes: she is ice.
  The full rule (owner, 2026-11-16): ice-only-weak → Sigrid; wind-only-weak → Severian; weak to
  both (Revenant, Thrall) → about even; neutral to both → Sigrid.
* Rupture (Yidhari, Starlight Billy) and armorer (Claret) are untouched by design. Rupture is
  already fed by its baseline, and Claret has no peer to measure against.

Nekomata and Soldier 11 also rise; mechanically intended, not yet checked against the owner's
playtesting. Pinned by mechanics TEST 45 (each gate, including Orphie as the support) and rankings
TEST 99 (the Norma pair / Severian–Evelyn ordering).

### [COMP-02] Totalize: no recovery double count, and a lower totalize-qty rate

Owner: Hugo's kit is right (`totalize: 3`, T2.5) and its *credit* is sized to match: his best team
rates Good on the ice-weak bosses he is built for (Marionettes, Thrall, Revenant), never beats
Sigrid's, and among ice DPS beats only Ellen.

**Recovery counts totalize once.** The recovery debuff pays `burstWeight`, which already holds
`BURST_TOTALIZE`; it adds no separate `totalize × 2` term.

**Totalize-qty stays, at 4.2.** `totalize × daze × MULT.TOTALIZE_QTY`, per stunner, is the one term
that prices what defines a totalize carry: more stunners mean more stun time to convert. It is not
a double count — totalize is only about 3 raw of a stunner's stun-emergence into Hugo. Removing it
was rejected: Hugo's best Marionettes team drops to OK. The rate is tight at both ends: at 4.2
Marionettes clears Good by 0.7 and Revenant sits 0.6 under Great; at 4 Marionettes falls out of
Good. Sigrid's smallest lead is on Fiend, which resists fire and so disqualifies Norma, her best
stunner. Pinned by rankings TEST 101 (ice ordering on every boss) and TEST 102 (the Good floor).

### [COMP-03] A declared quick-assist need is met once

A carry that declares `scaling["quick-assists"]` (Severian, Anton) asks for at least one quick
assist (owner, 2026-11-15). Any teammate with `utility["quick-assists"]` meets it, and a second
supplier or a heavier one (Astra's 3) adds nothing. So the need is paid once per carry, by the best
supplier (the first one in team order on a tie), with supply capped at the declared weight. A team
with no supplier loses nothing in absolute terms; it only misses the credit.

Two earlier behaviours made this wrong for Severian:

* The need was paid per supplier and scaled by supply weight. Norma/Severian/Sunna passed
  Roxy/Severian/Sunna, and Astra lines gained up to 32.
* `declaredNeedLoad` counted it as an appetite and halved his conventional-fit credit
  ([COMP-01]). Every team, supplied or not, came out below where it started.

Only declared needs work this way. The implicit 0.25 quick-assist need that every carry gets is
still paid per supplier: applying the rule to it moved thousands of rows outside Severian and Anton.
Pinned by rankings TEST 95 (Roxy over Norma for Severian on wind-weak bosses).

### [COMP-04] A stunner sub-DPS is paid for her own damage

Norma and Roxy are stunners and real sub-DPS (`pseudoRole: ["subdps"]`). Until 2026-11-18 no line
paid them for the damage they deal: they earned tier and the buffs they *receive*, so Norma's sub-DPS
value leaked in only through `scaling.atk` (Sunna's ATK into her, 12.6) and Roxy's not at all (her
`scaling.er: 4` has no supplier). Now a unit that is both `stun` and an active sub-DPS earns
`MULT.STUNNER_SUBDPS_OUTPUT` (**16**) × its burst weight (about +17 each).

Fitted against the owner's stunner framing ([SCORE-158], rankings TEST 111): 16 is the smallest
rate at which Roxy beats Ju Fufu beside Severian on all nine acceptance bosses, Ju Fufu's off-field
bonus included (Roxy is on-field). 12,010 rows moved, all with Norma or Roxy, all up.

Owner rulings on the fallout (2026-11-18): Norma leads Dialyn beside Starlight Billy (TEST 61);
Roxy shares a rung with Ju Fufu beside Starlight Billy and Yidhari on Thrall (TESTs 108, 109); Roxy
sits above Koleda for rupture (TESTs 109, 110). Yixuan's ladder (TEST 107) is held by [ULT-03].
Resolves [SCORE-157].

### [COMP-05] Rupture no-fuss credit

The same principle as [COMP-01], on rupture's own scale. Most rupture carries "kick ass and go home" (owner): a rupture carry with a fit stunner and a fit
support earns an L4 credit for doing the job with no fuss. It has **its own scale**, deliberately not
derived from the attack credit [COMP-01], because what counts as no fuss differs by archetype.

* `RUPTURE_NO_FUSS_CREDIT` 50 for T1 and above, half at T1.5, nothing below. It was 18 until 2026-11-29.
* **No fuss:** a `chains` need of weight 1 (Starlight Billy), and a gating need the carry supplies
  itself (Banyue's interrupt-resistance [TWM-04]). Other declared needs scale it down as in [COMP-01],
  which rules Yixuan out (ultimates and greedy).

Fitted 2026-11-22 against the owner's targets: Starlight Billy and Banyue at least Great on Priest
(337.5 / 321.0) under Yixuan (391.3); Billy over Yidhari on Thrall and under Sigrid (Billy may pass
Severian there); Banyue near Evelyn on Kusarikku. Side effect: the big Priest and Hunter lines raise
the rupture calibration anchor, shaving a few calibrated points off rupture elsewhere.

**Raised to 50** (2026-11-29, SCORE-173), with rupture's calibration target at 394 [CAL-05]. The owner's
invariant (an on-element T0/T0.5 carry on a 0-or-better boss is Excellent) covers Yidhari and Starlight Billy,
and one calibration factor scales them together with Yixuan. Because Yixuan doesn't earn this credit, raising it
is the one lever that lifts them without lifting her:

| Case | Before | After |
|----|----|----|
| Yidhari, Butcher | 337 Great | 355 Excellent |
| Starlight Billy, Fiend | 340 Great | 358 Excellent |
| Starlight Billy, Priest | 346 Great | 363 Excellent |
| Yixuan, Marionettes | 367 | 361 (Sigrid 376) |
| Yixuan, Butcher (still under the invariant) | 360 | 354 Excellent |

Yidhari and Banyue lines now set 8 of rupture's 10 anchor teams (Yixuan was 5). Side effect: Billy (394)
edges Severian (392) on Thrall, under Sigrid (395). Yixuan on Discordant Solo is still Great (325).

**The credit is permanent modelling** (owner, 2026-11-25). Only the ×5 rupture-shill multiplier was
a stopgap, and it was retired with [SHILL-02]. Pinned by mechanics TEST 61. The fitting targets above
were set under the ×5 and are re-stated in the shill-rating fit.
