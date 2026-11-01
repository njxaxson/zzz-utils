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

The charge used to be a headcount — any weight at all counted as one whole unmet need — which
flattened two very different statements:

| Declaration | What it means | Right charge |
|----|----|----|
| YSG's `veils: 2` | A **design gate**. Without Sunna or Zhao she is severely hamstrung | The full charge |
| Aria's ether-veil scaling | A **bonus** for pairing her with Nangong or Sunna, better with both | Almost nothing |

Charging Aria like YSG cost `Aria/Remielle/Velina` — a top-tier team — 13% of its cohesion for
a missing bonus. The weight is what separates the two cases, so it has to be read.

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
contributes no term says so. The same terms are on `trace.cohesionTerms` for tests. Before this
existed, Nangong/Pyrois/Sunna's 0.65 had to be found by patching the engine with log lines.

## Related

* [Buffs and debuffs](../data-model/buffs-and-debuffs.md) — the flagship test, the MAX-not-average
  rule, and which keys are excluded from cohesion.
* [Utility](../data-model/utility.md) — the three provision keys carved out of the
  declared-need judgement.
* [Diametric synergy](diametric-synergy.md) — the cohesion floor.
* `cohesion-fixture.mjs` — the objective function for support fit. A cohesion change that
  leaves it green is the only kind worth keeping. See
  [the verification loop](../tooling/verification-loop.md).

## Code notes

### [COH-01] A unit PLAYING support is judged as one, even with a DPS tag

`computeBuffUtilization` routes a supplier through the support-side measure whenever
`isDPS(supplier) && !isSupport(supplier)` is false — i.e. whenever it either isn't tagged DPS,
or IS tagged DPS but is also playing support. Remielle is tagged anomaly but is the support slot
on a triple-anomaly team; the DPS-side branch discards every "generic" buff (atk, cr, cd,
dmg...) on the grounds that a carry should not be judged on stat buffs it incidentally carries.
Both are right for a carry and wrong for her: her conditional ATK buff is not incidental, it is
the whole unit. Measured on the DPS-side branch her cohesion was 100% whether or not the
triple-anomaly condition was met, so the engine never asked whether her defining buff landed.
Owner: "for damage-dealing calcs she is a subdps... for buff relevance she is support. But
generally speaking, support wins."

`isSupport()` reads ACTIVATED roles, so a conditional support pseudo-role only counts when its
predicate holds — Cissia routes to the support-side measure only beside a **second electric
attacker** (Anton, Harumasa, SAnby or Seed), not on a team with Seed specifically. Affects
exactly three units: Remielle, Orphie, and Cissia-with-an-electric-partner.

The same fix applies to how a team-scoped conditional buff is measured: `resolveMapForUtil`
hands back the value the team actually unlocked, so measuring THAT value only ever asks "did
the 2 land?" — trivially yes. Cohesion instead measures the buff at its FULL size and treats the
shortfall as relevance that never arrived (Remielle's ATK buff is offered at 4 with half of it
landing — owner: 1600 ATK down to 700 "is 45%, which we have rounded to 50%"). Team-scoped
only: a recipient-scoped conditional is already routed to its best consumer and is a buff
correctly aimed elsewhere, not a shortfall.

### [COH-02] The element-buff menu, and Lighter

Element buffs are a MENU, not separate offerings: a unit carries fire AND ice so that one of
them matches whatever the team runs. `chargeableElementArms` charges only the arms that LAND,
crediting each in full; if NONE land, the largest is charged as dead weight — a menu where
nothing matches is a real mismatch and still deserves the hit.

For a unit with a single element buff this is arithmetically identical to charging it directly
(a lone landing arm charges itself, a lone missing arm is also the largest), which is why
Soukaku's unmatched ice buff keeps taking the hit it takes. Lighter is the only unit in the
roster with more than one element buff, so he is the only one this rule can move — and the only
reason it exists. `dpsRel` (no half-credit for a non-carry teammate) is what stops Soukaku's ice
arm scoring 0.50 through ice-elemental Lycaon and falsely passing the flagship band: buffing the
ice STUNNER's element is not the same as buffing the carry's.

### [COH-03] Delivery is priced at the square root of the L4 coefficient

`MULT`'s values are L4 PAIR-TERM coefficients, not a damage scale — L4 multiplies them by a
consumer weight and sums many of them, so a 116x spread between sheer (81.0 to Yixuan) and ATK
(0.7) is survivable there. Cohesion is a single measure with no such summing: used raw, that
spread made every ATK support read 26-83% utilization and every sheer/ultimate support saturate.

(The original wording said L4 "soft-caps the whole layer at 100", which was true when it was
written. The cap is gone, and the argument does not depend on it — what makes L4 tolerant of the
spread is that it adds many terms together, not that it compressed the total.)

`scaleImpact` therefore uses the SQUARE ROOT of the L4 coefficient. A support's share of a
team's damage is not linear in its pair coefficient, because L4 is one layer among several and
one pair term among many within it. A buff worth `IMPACT_UNIT` still maps to exactly 1.0, so the anchor is unmoved and only
the spread compresses — sheer to 2.1x and ATK to 0.6x rather than 4.5x and 0.35x.



### [COH-05] A DPS supplier's buff: weight 3 asks everyone, below 3 asks the damage dealers

When the supplier is itself a DPS, `computeBuffUtilization` measures its own buffs on a separate
path from a support's. That path used to **average** relevance over every teammate, so a buff
that fully landed on the carry still read half-wasted whenever the third slot was a support.
Yanagi's disorder buff landing on Miyabi beside Yuzuha read 0.5.

The average was not an accident. SAnby (`scaling.buffs: 3`) really does want her support slot
to be Orphie; a non-aftershock support should drag her down. So the rule follows the weight,
which is what `scaling.buffs` was always meant to say (owner ruling, 2026-11-01):

| `scaling.buffs` | relevance | meaning |
|----|----|----|
| 3 | average over **every** teammate, supports included | the kit is defined by the whole team using it |
| 1-2 | **max** over DPS and sub-DPS teammates only | it only needs to reach another damage dealer |

Supports are judged on their own path, which already used a max ("Relevance is combined across
the team as a MAX, never an average" in [buffs and debuffs](../data-model/buffs-and-debuffs.md)).

Measured: 4,985 rows moved, all up, every one holding a sub-3 DPS supplier (Cissia, Jane Doe,
Kafka, Orphie, Promeia) or Nangong (native stun, default 2). Weight-3 suppliers (SAnby, Phoenix,
Remielle) did not move. It is what let Yanagi take `scaling.buffs: 1` without breaking
`yanagi-over-burnice-yuzuha-third`. Mechanics TEST 56 pins it.

**It moved two owner ladders, and both are settled.** Every Nangong team rose about 13.5:

* `Nangong/Miyabi/Sunna` went 3 points above `Miyabi/Remielle/Vivian` for Miyabi's #2 on Butcher
  and Marionettes (rankings TEST 82). Owner: a regression. The rise itself was correct; it exposed
  that the L3 on-element bonus paid the pseudo-DPS Nangong as the carry on ether-weak bosses. That
  is fixed under `[ARCH-02]` ([archetypes](../archetypes/README.md)), and TEST 82 holds again.
* `Nangong/Promeia/Yuzuha` went 0.4 above `Promeia/Vivian/Yuzuha` (TEST 48). Owner: the old
  ordering was never a claim; the two sit within one rank band, both above
  `Nangong/Vivian/Yuzuha`. TEST 48 was rewritten to say exactly that.
