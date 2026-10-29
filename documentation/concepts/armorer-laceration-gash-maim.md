# Armorer, Laceration, Gash and Maim

The armorer is the fourth DPS class and a deliberate inversion of the standard model. It
scales off DEF, has almost no buffs it can receive, and detonates a shared meter. Claret is
the current example.

## Laceration damage

Laceration is the armorer's damage type — parallel to rupture's Sheer, **but applied against
normal enemy defense**. So unlike a rupture carry, an armorer *does* benefit from defense
shred and PEN.

## Two crit checks, no crit damage

| Check | Crit rate range | Laceration dealt |
|----|----|----|
| First | 0–100% CR | 150% |
| Overcritical | 100–200% CR | 300% |

So crit rate stays useful all the way to 200% instead of dying at 100%. But crit *damage* is
fixed, so CD buffs do nothing at all. Astra earns essentially nothing next to an armorer.
ATK scaling is likewise zero.

## The reduced-lever problem

An attacker can stack ATK, CR and CD. An anomaly agent can stack ATK plus AM and AP. An
armorer's entire lever set is:

> CR, Laceration, PEN, defense shred, and generic or elemental damage.

Because the set is so small, each remaining lever is worth *more* to an armorer than to
anyone else. That is why the baseline weighting gives armorers an elevated weight on PEN and
on defense shred, and why DEF buffs route through a dedicated higher-multiplier path that
makes Rina best-in-slot for the class.

## Defense shred stacks

Shred is cumulative across suppliers. Trigger and Nicole together reach roughly 60% between
them. Critically, shred raises armorer damage **without the armorer receiving a buff at all**,
which matters exactly because their buff-receiving surface is so narrow.

Trigger / Claret / Nicole is a stacked-shred team first and a crit-rate team second.

## Laceration buffs

`buffs.laceration` is the armorer analogue of `sheer` for rupture: a direct amplifier on the
class's own damage type. Almost nobody supplies it — Claret, plus Koleda and Roxy's
armorer-only P6 conditionals.

It is priced above a DEF buff because it is rare, and below a Sheer buff because an armorer
still keeps CR, PEN and shred while a rupture carry has fewer alternatives.

## Damage-lever dependency

A team supplying **none** of an armorer's levers takes a dedicated cohesion hit. It is
**graded, not binary**. Total supply is summed as:

> Σ max(CR, Laceration, DEF) + a secondary factor × Σ (PEN + defense shred)

and compared against a "fully supplied" threshold.

| Lever | Suppliers on the roster |
|----|----|
| Laceration | Koleda, Roxy |
| Crit rate | Nicole, Cissia |
| DEF | Rina, Robin |
| PEN | Rina |
| Defense shred | Nicole, Trigger |

A plain stunner like Lighter supplies nothing on that list.

## Diametric pairing is armorer-adjusted

The usual ATK-or-CD × defense-shred [diametric pair](../engine/diametric-synergy.md) would
hand an armorer a cohesion floor for buffs it cannot use. So for an armorer consumer, the
buff half of that pair becomes PEN, CR or Laceration instead.

The element buff × element debuff pair is left untouched, because elemental damage is a
full-value armorer lever. In practice that pair is currently *unreachable* for an armorer:
Claret is electric, Cissia's electric debuff is the roster's only electric-element supplier,
and there is no electric element **buff** to pair it with. See
[deliberately unmodeled](../engine/deliberately-unmodeled.md).

## Control skills

Every armorer has a Counter Assist by default, which intercepts a boss control skill. See
[Counter Assist](counter-assist.md).

## Laceration and Maim are role-inherent

A vanilla armorer needs no `scaling` and no `damage` entry at all — the role carries both.
Claret declares only a Laceration buff for fellow armorers.

Armorers convert *initial* crit damage (from discs and W-Engine) into crit rate. Crit damage
from a teammate's buff during the fight converts to nothing, so a CD buff such as Astra's never
lands on an armorer. This is expected to hold for every armorer, and it is why the class
declares no `scaling.cd`.

## Gash into Maim

Only armorers **open** Gash meters, and all meters share **one pool of marks**.

* Stun agents and armorers both **build** the pool.
* Only armorers **detonate** it, into a **Maim** — a burst parallel to a disorder.

More builders fill the shared pool faster, which is why an armorer wants a stun-dense or
armorer-dense team rather than double support. The engine models this as a builder-scaled
bonus with the builder count capped, representing the shared ceiling.

Because the pool is shared, a team gets **one detonation's worth** of Maim however many armorers
it has. A second armorer still builds the pool for the first, but adds no Maim of her own. See
[ARM-05](#arm-05-one-shared-pool-one-maim).
## Code notes

### [ARM-01] Defense shred is a full-value armorer lever

`resolveBaselineWeight(consumer, 'defense')` returns **3** for an armorer against 1 for an
ordinary DPS or stunner — the same tier as `cr`, `def` and `laceration`, and one step above
`pen`.

It sat at 2, level with `pen`, and the two are not comparable. `pen` earns its armorer premium
defensively: ATK and CD are dead for an armorer, so PEN is one of the few levers *left*. Defense
shred earns a premium on its own merits — it stacks across suppliers (Trigger plus Nicole is
roughly 60% shred), and it raises Laceration damage without the armorer receiving a buff at all,
so it costs the team nothing in buff-utilisation fit.

Reachable only by a team pairing Claret with Nicole or Trigger — the roster's only two defense
debuffers. Measured across the released corpus at the time of the change: 415 team-boss rows
moved, every one of them a Claret line, all upward, nothing else in the corpus touched.

The immediate cause for revisiting it was TEST 71, where Trigger's lead over Roxy on
electric-weak UCC turned out to rest on the solo-carry bonus rather than on any part of her kit.
See [PIPE-01](../engine/layers.md#pipe-01-the-solo-carry-bonus-is-sized-against-the-mechanics-it-sits-beside).

### [ARM-03] A DEF buff is a primary lever in the damage-lever dependency

DEF is the armorer's ATK. The baseline-affinity path always priced it that way (the
higher-multiplier DEF path that makes Rina best-in-slot), but `getArmorerLeverSupply` read only
CR and Laceration as primary levers and never looked at `buffs.def`.

Nobody noticed because the only DEF supplier, Rina, also brings PEN 3, which kept her teams
off the floor. Robin (3.4) was the first unit whose sole armorer lever is DEF: Norma/Sunbringer/Robin
read supply 0 and took the full miss.

DEF sits in the per-supplier `max` with CR and Laceration, not summed with them, because a
single support's buff package is one lever's worth of field time. Measured on the preview corpus
at the time of the change: 518 rows moved, every one containing Rina or Robin, all upward
(median +10, max +85 for Norma/Sunbringer/Robin on Truvia). Mechanics TEST 51 pins it.

### [ARM-04] The second armorer is paid like a sub-DPS

**The Claret/Sunbringer/Robin case.** With two armorers on a team, the lower-tier one (Claret
beside Sunbringer) is already treated as the secondary carry for tier credit. In L4 she was
still paid as a full carry, so Robin's buffs counted twice and Sunbringer's Laceration buff landed
on Claret at full value. A second armorer is a second consumer, not a better supplier.

What she receives from teammates is now paid at the sub-DPS share, the same share a sub-DPS
stunner gets for chain buffs [BUFF-11]. What her own kit gives her is unchanged.

| Kusarikku, into Claret | Before | After |
|----|----|----|
| from Sunbringer | 36.0 | 21.6 |
| from Robin | 25.5 | 15.3 |

Mechanics TEST 54 pins it.

### [ARM-05] One shared pool, one Maim

Every Gash meter draws on one pool of marks, but each armorer collected a full Maim reaction, and
each counted the other as a Gash builder exactly as a stunner would. Two armorers therefore
earned two Maims from one pool.

The armorers are now ranked primary-first, by the same order that picks the forced-secondary
carry (`rankSameTypeDPS`), and the secondary detonator's Maim is zero (`MAIM_DETONATOR_FALLOFF`).
She still counts as a builder for the primary. `scaling.maim` feeding [SCAL-05] is unchanged.
Mechanics TEST 54 pins it.

### [ARM-06] Two armorers with no stunner are a no-stunner team

Maim is stun-assisted, and the engine already treats armorers as wanting the stun window. Yet
"two armorers + support" classified as CONVENTIONAL, so Claret/Sunbringer/Robin received the same
structure credit as Roxy/Sunbringer/Robin. It now takes its own no-stunner tier, beside the rupture
and attacker tiers (see [No stunner is its own tier too](../engine/layers.md#no-stunner-is-its-own-tier-too-graded-by-carry-role)).
A stunless armorer is exempt, as in the other two tiers.

The factor was sized on Kusarikku, where Claret is favored and both carries are on element:

| Kusarikku | Before | After |
|----|----|----|
| Roxy / Sunbringer / Robin | 504.9 | 504.9 |
| Claret / Sunbringer / Robin | 625.5 | 493.9 |
| Roxy / Claret / Sunbringer | 516.2 | 467.6 |

The owner's order is the three rows above, top to bottom. Together with ARM-04 and ARM-05, the
factor has to sit inside a window: low enough that Roxy/Sunbringer/Robin wins (estimated 0.87
and below), and high enough that Claret/Sunbringer/Robin stays above Roxy/Claret/Sunbringer,
which this factor does not touch (estimated 0.81 and above). Both bounds are back-of-envelope
from the table, not swept. 0.85 is the mildest round value inside it. It
leaves 11 points of margin at the top and 26 at the bottom.

**What stays as it was:** on electric-weak bosses (Defiler, UCC), where Claret is on element and
Sunbringer is not, Claret/Sunbringer/Robin still leads Roxy/Sunbringer/Robin, by about 4 points.
The owner scoped the ruling to fire-weak bosses and the neutral boss, so that lead is accepted.
Rankings TEST 103 pins the scoped ruling.
