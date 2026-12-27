# Cohesion

Cohesion asks one question: **did what this team brought actually get used?** It is one of the
two halves of the [teamwork multiplier](teamwork-multiplier.md).

This page covers what feeds cohesion. The long history — the wrong diagnoses, the post-mortems
— lives in [known pitfalls](../notes/known-pitfalls.md); read the relevant section there before changing any
of this.

## The shape

Cohesion is a **weighted geometric mean** of per-unit buff utilisation.

| Unit type | Enters as |
|----|----|
| Non-DPS | Squared, at full weight |
| DPS | Unsquared, at half weight |

The geometric mean is the point. One badly mismatched member drags the whole team down
multiplicatively, rather than being averaged away by three good ones.

## What feeds utilisation

### Wasting buffs is wasting carry potential

When a carry provides buffs — SAnby's aftershock, Cissia's electric debuff — and no teammate
consumes them, that carry was fielded on the wrong team. Severity is controlled by
`scaling.buffs`.

An enemy debuff of the carry's own element is the exception when that carry is the only
attacker: the debuff feeds its own damage. Cissia's `scaling.buffs` is therefore a `{ cases }`
spec, 2 beside a second attacker and 0 alone (SCORE-154). A solo-carry wheelchair team such as
Dialyn/Cissia/Sunna is a legitimate composition, not a wrong team.  In these cases, it is generally 
assumed that the debuff is factored into the kit's quality as a solo carry and so scaling.buffs can 
be disabled (i.e. set to zero) when the unit is a solo carry. 

### Buff utilisation gates support quality

A support's tier and rank only matter to the extent their buffs are actually used. The gating
is squared in L2, so a support at 30% utilisation keeps roughly 9% of their quality bonus.

### Whiffed directional buffs

`sheer` with no rupture consumer; `cd` on an all-armorer team. These take a direct cohesion hit
*beyond* the ratio effect, because the absolute-supply path would otherwise mask a wasted
specialist buff.

### Armorer damage-lever dependency

Graded by total supply of the levers an [armorer](../concepts/armorer-laceration-gash-maim.md)
can actually use — crit rate, Laceration and DEF primary, PEN and defense shred secondary, with
shred stacking across suppliers. A team supplying none of them takes a dedicated hit.

This applies to **every** armorer, whether or not they carry buffs of their own.

### Carry reception

Every unit is checked on what fraction of its declared `scaling` needs the team meets. This is
what penalises "duo plus deadweight" teams.

**An unmet need costs in proportion to the weight the unit declared, on a convex curve.** Weight
3 costs the full charge; weight 2 costs well under half of it; weight 1 costs almost nothing.

Reading the weight is what keeps two very different statements apart:

| Declaration | What it means | Right charge |
|----|----|----|
| YSG's `veils: 2` | A **design gate**. Without Sunna or Zhao she is severely hamstrung | The full charge |
| Aria's ether-veil scaling | A **bonus** for pairing her with Nangong or Sunna, better with both | Almost nothing |

Charging Aria like YSG would cost `Aria/Remielle/Velina`, a top-tier team, about 13% of its
cohesion for a missing bonus.

### Wasted vortex

A wind anomaly sub-DPS whose vortex generation has no beneficiary counts as an unmet need. "No
beneficiary" means no native primary anomaly carry with a meaningful
[vortex tier](../concepts/anomaly-reactions.md#vortex-tiers).

| Pairing | Penalised? |
|----|----|
| Velina + Miyabi | Yes — frost is below `VORTEX_PRIMARY_MIN`, so it cannot anchor a vortex team |
| Velina + Promeia | No |

This deliberately ignores *pseudo*-anomaly roles. Only units natively tagged `anomaly` count as
the primary here.

### Dual-anomaly teams are inherently cohesive

A primary anomaly carry plus an off-field anomaly sub-DPS of a different element takes no
penalty for the sub-DPS "not providing buffs". Producing reactions is the contribution.

### Damage buffs on a pure support or defense are irrelevant

Offensive buffs landing on a non-damage contributor do not count, and a support's matching
element does not inflate a supplier's utilisation.

Sub-DPS units are **always** damage contributors, even with a support pseudo-role.

### An idle pseudo-role is a ceiling, not a discount

Nangong behind Pyrois does a stunner's whole job, but her anomaly half sits idle. Her cohesion is
measured on her base role, then capped, because she is short of her potential. Whether the cap
applies depends on her declared archetypes. See
[TWM-03](teamwork-multiplier.md#twm-03-an-idle-pseudo-role-caps-cohesion--on-a-neutral-carry-only).

## Reading cohesion in the trace

`--debug` prints every term that feeds cohesion, per unit, with its reason and weight — buff
utilisation, unmet needs, armorer levers, the cap, a unit that supplies nothing. A unit that
contributes no term says so. The same terms are on `trace.cohesionTerms` for tests.

## Related

* [Buffs and debuffs](../data-model/buffs-and-debuffs.md) — the flagship test, the MAX-not-average
  rule, and which keys are excluded from cohesion.
* [Utility](../data-model/utility.md) — the three provision keys carved out of the
  declared-need judgement.
* [Diametric synergy](diametric-synergy.md) — the cohesion floor.
* [The verification loop](../tooling/verification-loop.md) — support-fit judgements are pinned by
  ranking tests.

## Code notes

### [COH-01] A unit PLAYING support is judged as one, even with a DPS tag

`computeBuffUtilization` routes a supplier through the support-side measure unless it is a DPS
that is *not* playing support (`isDPS(supplier) && !isSupport(supplier)`). The DPS-side branch
discards generic buffs (atk, cr, cd, dmg…), which is right for a carry's incidental stat buffs and
wrong for Remielle: tagged anomaly, she is the support slot on a triple-anomaly team and her
conditional ATK buff is the whole unit. On the DPS side her cohesion reads 100% whether or not
that buff lands. Owner: "for damage-dealing calcs she is a subdps... for buff relevance she is
support. But generally speaking, support wins."

`isSupport()` reads ACTIVATED roles, so a conditional support pseudo-role counts only when its
predicate holds — Cissia routes support-side only beside a **second electric attacker** (Anton,
Harumasa, SAnby or Seed). Affects exactly three units: Remielle, Orphie, and
Cissia-with-an-electric-partner.

Team-scoped conditional buffs are measured at their FULL size, with the unlocked shortfall
treated as relevance that never arrived. `resolveMapForUtil` hands back only the unlocked value,
and measuring that would always ask "did the 2 land?" — trivially yes. (Remielle's ATK buff is
offered at 4 with half landing; owner: 1600 ATK down to 700 "is 45%, which we have rounded to
50%".) Team-scoped only: a recipient-scoped conditional is already routed to its best consumer,
a buff correctly aimed elsewhere, not a shortfall.

### [COH-02] The element-buff menu, and Lighter

Element buffs are a MENU, not separate offerings: a unit carries fire AND ice so one of them
matches whatever the team runs. `chargeableElementArms` charges only the arms that LAND, crediting
each in full; if NONE land, the largest is charged as dead weight — a menu where nothing matches
is a real mismatch.

For a single element buff this is identical to charging it directly, which is why Soukaku's
unmatched ice buff still takes its hit. Lighter is the only unit with more than one element buff,
so he is the only one this rule moves — and the reason it exists. `dpsRel` (no half-credit for a
non-carry teammate) stops Soukaku's ice arm scoring 0.50 through ice-elemental Lycaon and falsely
passing the flagship band: buffing the ice STUNNER's element is not buffing the carry's.

### [COH-03] Delivery is priced at the square root of the L4 coefficient

`MULT`'s values are L4 PAIR-TERM coefficients, not a damage scale. L4 multiplies them by a
consumer weight and sums many of them, so a 116x spread between sheer (81.0 to Yixuan) and ATK
(0.7) is survivable there. Cohesion is a single measure with no such summing: used raw, that
spread made every ATK support read 26–83% utilisation and every sheer/ultimate support saturate.

`scaleImpact` therefore uses the SQUARE ROOT of the L4 coefficient — a support's share of a team's
damage is not linear in its pair coefficient, because L4 is one layer among several and one pair
term among many within it. A buff worth `IMPACT_UNIT` still maps to exactly 1.0, so the anchor is
unmoved and only the spread compresses: sheer to 2.1x and ATK to 0.6x rather than 4.5x and 0.35x.

### [COH-05] A DPS supplier's buff: weight 3 asks everyone, below 3 asks the damage dealers

When the supplier is itself a DPS, `computeBuffUtilization` measures its buffs on a separate path
from a support's, and how relevance is combined follows `scaling.buffs` (owner ruling):

| `scaling.buffs` | relevance | meaning |
|----|----|----|
| 3 | average over **every** teammate, supports included | the kit is defined by the whole team using it |
| 1-2 | **max** over DPS and sub-DPS teammates only | it only needs to reach another damage dealer |

Why not one rule: averaging for everyone makes a buff that fully lands on the carry read
half-wasted whenever the third slot is a support (Yanagi's disorder buff on Miyabi beside Yuzuha
read 0.5). A max for everyone loses what SAnby (`scaling.buffs: 3`) genuinely says — she wants her
support slot to be Orphie, and a non-aftershock support should drag her down. Supports have
their own path, which uses a max ([buffs and debuffs](../data-model/buffs-and-debuffs.md)).

**A weight-3 anomaly crit (Phoenix) is averaged by `anomalyCritReach`.** A support counts at half weight.
A dealer on a disorder team uses about a third of it, because disorders clear the procs it lands on
(vortexes and lumen aren't cut). Owner: Phoenix/Velina/Yuzuha leads Phoenix/Remielle/Vivian unless the boss
is weak to ether or abloom, or favors Remielle (RB19). Rejected: ignoring supports; it takes Remielle from Phoenix.

Yanagi needs this to carry `scaling.buffs: 1`. Pinned by mechanics MD10.

**Two owner ladders it touches are settled.** It lifts every Nangong team (native stun, default
weight 2):

* `Nangong/Miyabi/Sunna` against `Miyabi/Remielle/Vivian` for Miyabi's #2 on Butcher and
  Marionettes (rankings RP27): the rise is correct; the ordering holds because the element
  factor never pays the pseudo-DPS Nangong as the carry — see `[ARCH-02]`
  ([archetypes](../archetypes/README.md)).
* `Nangong/Promeia/Yuzuha` against `Promeia/Vivian/Yuzuha` (RB13). Owner ruling: PVY leads,
  because Vivian's P6 buffs combine with Promeia's abloom buff. Both stay above
  `Nangong/Vivian/Yuzuha`.
