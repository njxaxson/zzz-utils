# Armorer, Laceration, Gash and Maim

The armorer is the fourth DPS class and a deliberate inversion of the standard model: it scales
off DEF, can receive almost no buffs, and detonates a shared meter. Claret is the example.

## Laceration damage

Laceration is the armorer's damage type — parallel to rupture's Sheer, **but applied against
normal enemy defense**, so an armorer *does* benefit from defense shred and PEN.

## Two crit checks, no crit damage

| Check | Crit rate range | Laceration dealt |
|----|----|----|
| First | 0–100% CR | 150% |
| Overcritical | 100–200% CR | 300% |

Crit rate stays useful to 200%, but crit *damage* is fixed, so CD buffs do nothing (Astra earns
essentially nothing next to an armorer). ATK scaling is likewise zero.

Armorers convert *initial* crit damage (discs, W-Engine) into crit rate; a teammate's CD buff
during the fight converts to nothing. Hence no armorer declares `scaling.cd`.

## The reduced-lever problem

An armorer's entire lever set is:

> CR, Laceration, PEN, defense shred, and generic or elemental damage.

Because the set is small, each lever is worth *more* to an armorer than to anyone else: armorers
get elevated baseline weight on PEN and defense shred, and DEF buffs route through a
higher-multiplier path that makes Rina best-in-slot.

Shred stacks across suppliers (Trigger and Nicole reach roughly 60%) and raises armorer damage
**without the armorer receiving a buff**. Trigger / Claret / Nicole is a stacked-shred team first.

## Laceration buffs

`buffs.laceration` is the armorer analogue of `sheer`. Suppliers: Claret, plus Koleda's and Roxy's
armorer-only conditionals. Priced above a DEF buff because it is rare, below a Sheer buff because
an armorer keeps CR, PEN and shred while a rupture carry has fewer alternatives.

## Damage-lever dependency

A team supplying **none** of an armorer's levers takes a **graded** cohesion hit. Supply is

> Σ max(CR, Laceration, DEF) + a secondary factor × Σ (PEN + defense shred)

compared against a "fully supplied" threshold.

| Lever | Suppliers on the roster |
|----|----|
| Laceration | Koleda, Roxy |
| Crit rate | Nicole, Cissia |
| DEF | Rina, Robin |
| PEN | Rina |
| Defense shred | Nicole, Trigger |

A plain stunner like Lighter supplies nothing on that list.

## Diametric pairing is armorer-adjusted

The usual ATK-or-CD × defense-shred [diametric pair](../engine/diametric-synergy.md) would hand an
armorer a floor for buffs it cannot use, so for an armorer consumer the buff half becomes PEN, CR
or Laceration. The element buff × element debuff pair is untouched (elemental damage is a full
lever), though currently unreachable: Claret is electric and no electric element **buff** exists.
See [deliberately unmodeled](../engine/deliberately-unmodeled.md).

## Control skills

Every armorer has a Counter Assist by default. See [Counter Assist](counter-assist.md).

## Laceration and Maim are role-inherent

A vanilla armorer needs no `scaling` and no `damage` entry — the role carries both. Claret
declares only a Laceration buff for fellow armorers.

## Gash into Maim

Only armorers **open** Gash meters, and all meters share **one pool of marks**.

* Stun agents and armorers both **build** the pool.
* Only armorers **detonate** it, into a **Maim** — a burst fired at will [ARM-07].

More builders fill the pool faster, so an armorer wants a stun-dense or armorer-dense team over
double support; the engine models a builder-scaled bonus with the builder count capped. A team
gets **one detonation's worth** of Maim however many armorers it has
([ARM-05](#arm-05-one-shared-pool-one-maim)).

## Code notes

### [ARM-01] Defense shred is a full-value armorer lever

`resolveBaselineWeight(consumer, 'defense')` returns **3** for an armorer against 1 for an ordinary
DPS or stunner — the same tier as `cr`, `def` and `laceration`, one above `pen`.

`pen` earns its premium defensively (ATK and CD are dead, so PEN is one of the few levers left).
Shred earns it on its own merits: it stacks across suppliers and raises Laceration without the
armorer receiving a buff, so it costs nothing in buff-utilisation fit. Reachable only by Claret
with Nicole or Trigger. Related: [PIPE-01](../engine/layers.md#pipe-01-the-solo-carry-bonus-is-sized-against-the-mechanics-it-sits-beside)
(TEST 71, Trigger vs Roxy on electric-weak UCC).

### [ARM-03] A DEF buff is a primary lever in the damage-lever dependency

DEF is the armorer's ATK. `getArmorerLeverSupply` reads `buffs.def` as a primary lever alongside CR
and Laceration. Robin's sole armorer lever is DEF; without it Norma/Sunbringer/Robin reads supply 0
and takes the full miss.

DEF sits in the per-supplier `max` with CR and Laceration, not summed, because one support's buff
package is one lever's worth of field time. Pinned by mechanics TEST 51.

### [ARM-04] The second armorer is paid like a sub-DPS

With two armorers, the lower-tier one (Claret beside Sunbringer) is the secondary carry for tier
credit. In L4 she receives teammates' buffs at the sub-DPS share, as a sub-DPS stunner does for
chain buffs [BUFF-11]; her own kit is unchanged. A full-carry payment would count Robin's buffs
twice and land Sunbringer's Laceration buff on Claret at full value. Pinned by mechanics TEST 54.

### [ARM-05] One shared pool, one Maim

Every Gash meter draws on one pool, so two armorers must not earn two Maims. Armorers are ranked
primary-first by `rankSameTypeDPS`, and the secondary detonator's Maim is zero
(`MAIM_DETONATOR_FALLOFF`). She still counts as a Gash builder. `scaling.maim` feeding [SCAL-05] is
unaffected. Pinned by mechanics TEST 54.

### [ARM-06] Two armorers with no stunner are a no-stunner team

Maim is stun-assisted, so "two armorers + support" takes its own no-stunner tier beside the rupture
and attacker tiers (see [No stunner is its own tier too](../engine/layers.md#no-stunner-is-its-own-tier-too-graded-by-carry-role))
rather than CONVENTIONAL structure credit. A stunless armorer is exempt.

Owner's order on Kusarikku (Claret favored, both on element): Roxy/Sunbringer/Robin, then
Claret/Sunbringer/Robin, then Roxy/Claret/Sunbringer. With ARM-04 and ARM-05 that bounds the
factor to about 0.81–0.87 (not swept); 0.85 is the mildest round value inside it.

On electric-weak bosses (Defiler, UCC) Claret/Sunbringer/Robin leads Roxy/Sunbringer/Robin by about
4 points; the owner scoped the ruling to fire-weak and neutral bosses, so that is accepted. Pinned
by rankings TEST 103.

### [ARM-07] Maim is a burst fired at will, and its base is sized as one

Owner ruling: Maim is burst damage the armorer triggers when she wants, so it lands in stun
windows; a disorder-sized credit under-paid it. `MAIM_BASE` is **24** (plus a per-builder bonus),
the smallest round value that lifts Roxy/Claret/Robin on The Defiler to Excellent with a little
margin.

Rejected: scaling Maim by the team's best stun infrastructure, because it reorders which stunner
Claret prefers (rankings TEST 71, Lycaon over Koleda on Marionettes). A flat base cannot. Pinned by
mechanics TEST 54.
