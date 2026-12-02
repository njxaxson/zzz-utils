# `damage` and Burst Throughput

`mechanics.damage` lists the distinctive damage types a unit deals: `enhanced`, `chain`,
`aftershock`, `abloom`, `polarity`, `totalize`, `luminize`, `laceration`, `maim`, `scar`
[BURST-02], and the ultimate variants.

A `damage` weight says how much of the kit delivers that kind of damage: its share of the unit's
output and significance, **not** its modifier (owner ruling). Kafka keeps `polarity: 3` even with
her polarity disorder at 60% of a disorder, because her kit is built around polarity and disorder
damage. Buff weights are the opposite: they track the modifier; see [buff weights](buff-weights.md).

## The three ultimate axes

None is a derived or stronger form of another; never let one leak into another's channel.

| Axis | Where it lives | What it means | Scored by |
|----|----|----|----|
| **Magnitude** | `damage['ultimate:strong'] | ['ultimate:weak']` | How big the in-game modifier is | The **provision** channel |
| **Frequency** | `damage['ultimate:double']` | How many ultimates per window | Burst throughput, and nothing else |
| **Unique benefit** | `scaling.ultimates` — *not* a `damage` key | Whether the unit gets something *beyond* the ultimate's own damage | The **need** channel, annotated values only |

### Magnitude

The `ultimate:strong` rungs track the in-game multiplier. Which unit sits on which rung is in
[burst weights](burst-weights.md); this page owns only what a *free* ultimate is worth per rung:

| `ultimate:strong` | Value |
|----|----|
| `weak` | **0.4** [ULT-02] |
| *(unannotated)* | **1.0** |
| `1` | **1.1** |
| `2` | **1.25** |
| `3`, `4` | **2.0** (placeholder [BURST-01]) |

The small step between unannotated and `1` **must not be collapsed**: it is the only thing that
makes `ultimate:strong: 1` mean anything, and makes Evelyn a slightly better recipient of a free
ultimate than Ellen. Mechanics TEST 11 pins it.

### Frequency

A normal DPS gets one ultimate in a window; a double-ultimate unit gets two.

* Pyrois builds ultimate twice as fast.
* Remielle and Yixuan each have a unique meter that, when full, grants an extra ultimate on top of
  the standard one; in a stun window they fire both.
* YSG's enlightened state, **when opened with an ultimate**, ends with an extra large bonus
  ultimate. Opening it by other means does not.

Large magnitude meeting doubled frequency is why titled units have such high ceilings. Magnitude ×
frequency is **throughput**, and belongs in burst calculations only.

### Why the axes must stay apart

**Pyrois** has a double ultimate yet benefits *less* than most from Dialyn. Two weak ultimates
(2 × \~1600%) put his throughput level with Ellen, but Dialyn's free ultimate is half of what he
wants. Deliberate design: fine without a provisioner, unable to fully exploit one.

**Seed** has no double ultimate and no ultimate scaling, yet benefits tremendously from extra
ultimates, purely on magnitude.

So magnitude, not frequency, predicts provision value. Neither declares `scaling.ultimates`, and
neither should: neither gets anything *beyond* the ultimate's own damage.

### `ultimate:weak` earns a fraction

`ultimate:weak` marks a weak DPS ultimate, under 2500% effective ([burst weights](burst-weights.md)):
Pyrois, Orphie. A free ultimate is worth **0.4** of a normal one to such a unit, not zero [ULT-02].
An `ultimate:strong` overrides it, which is how Pyrois's wind conditional works. Mechanics TEST 12
pins it.

### Two things not to "fix"

**Miyabi carries no** `ultimate:double`. Her enhanced attack has ultimate-sized multipliers, so she
effectively double-ultimates through `damage.enhanced: 3` feeding burst weight. Do not add it.

**Yixuan's two ultimate keys are not double-encoding.** `scaling.ultimates: 2` models enablement of
her annihilation attack; `ultimate:double: 3` her literal extra ultimate.

### Role-inherent keys

`laceration` and `maim` are inherent to [armorers](../concepts/armorer-laceration-gash-maim.md),
`sheer` to rupture. List them only to override the role default.

### Resolution

Conditional `damage` values resolve once per team; no consumer context is needed.

## Burst throughput: the relative-damage scale

**The same ordinal means different things on different keys.** `chain: 3` and
`ultimate:strong: 3` are roughly four rungs apart. Never take a MAX over damage keys: it picks the
biggest *number*, not the biggest *instrument* (Evelyn's chain attack equal to Seed's 6000%
ultimate).

Relative burst damage in rungs (raw game percentages are deliberately not encoded anywhere):

| Rung | What lands here |
|----|----|
| lowest | `chain` at **any** value, `ultimate:weak`, an unannotated **support** ultimate |
| ↓ | `enhanced: 1` |
| ↓ | `enhanced: 2`, an unannotated **DPS or stunner** ultimate |
| ↓ | `enhanced: 3` ≡ `ultimate:strong: 1` ≡ `ultimate:strong: 2` |
| highest | `ultimate:strong: 3` |

**The whole** `chain: 1/2/3` axis spans less than one rung, so chain magnitude earns its keep in
the **provision** channel, like ultimate magnitude.

**An unannotated support ultimate sits among chain attacks.** That is a *role* effect on the
baseline, not a missing annotation: Astra and Sunna contribute nothing to a burst window, while
Rina, who annotates `ultimate:strong: 2`, contributes real damage.

### Unannotated does not mean zero

`damage` records what is *distinctive*. Ellen's `mechanics` is `{}` and she still fires a real
ultimate and chain attack: every instrument has a role-derived baseline.

### Role applies twice

Through the effective-role lookup: it sets those baselines, then scales throughput into impact
(DPS fullest, stunner less, support least), standing in for the base ATK gap. The *effective* role
makes Norma (tagged `stun`, playing sub-DPS) score as a carry.

**Three role tiers, not two.** A stunner's ultimates run slightly under a DPS's *and* their base
ATK is lower, for roughly **75% of an undistinguished DPS like Ellen**. Norma and Nangong reach the
DPS tier through their sub-DPS and pseudo-anomaly roles and must not be caught by this.

Deliberate asymmetry: ultimate *provision* goes to one primary carry, so its role set excludes
`subdps`; the burst model widens the set locally.

### An annotation always overrides the role default

Rina's `ultimate:strong: 2` makes her a genuine free-ultimate recipient; a future support with a
meaningful chain attack must not be zeroed either. Only an *unannotated* non-DPS is the waste case.

### A non-DPS earns burst weight only if it annotates an instrument

Paying every Astra and Lycaon for the ultimate they technically fire is a small unearned bonus on
nearly every team. The annotation **is** the claim that this unit's burst is worth pricing.

## Frequency keys: `ultimate:double` and `chain:extra`

Both say how **many** times a unit fires an instrument in one window, never how hard. Both are
read by the burst model and **nowhere else**. Leaking them into provision or need fabricates an
ultimate need for a large share of the roster.

### Why `chain:extra` is not `utility.chains`

`chain:extra` is Evelyn's self-provisioned chains. Provision is scored supplier → consumer with the
supplier excluded from being its own consumer, so `utility.chains` on Evelyn would hand **Sigrid**
free chains on a Lighter / Sigrid / Evelyn team and give Evelyn nothing.

Chains a *teammate* provides (Astra, Norma) stay out of burst weight; provision prices them.

### Chains and stunless teams

Chain attacks exist only inside a stun window, so a [stunless](../archetypes/stunless.md) carry
gets no chain component. YSG does not open a window — she only inherits the damage multiplier — so
her burst is pure ultimate.

## The mistake to avoid

> `scaling` is a need, never a frequency. `scaling.chains: 3` means Evelyn *wants* chains
> badly, so provisioners are worth more to her. It does **not** mean she fires more of them.
> Identically for `scaling.ultimates`. This is the easiest mistake to make in this part of the
> model.

See [scaling](scaling.md).
