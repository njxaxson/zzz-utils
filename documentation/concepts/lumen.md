# Lumen

Lumen is the seventh element and behaves unlike the other six. Remielle exemplifies it.

## Attribute Mutation

Lumen damage morphs into the element of the **next agent in team order**. It counts as that element
for weakness and resistance, but **does not fill that element's anomaly gauge**.

* A lumen unit generates no disorders and no vortex.
* A lumen unit is excluded from element-diversity checks.
* The scorer tries every morph target and keeps the best, assuming sensible team order.
* A lumen unit is only disqualified if **all** morph targets are resisted.

## Lumiflux Buildup and Refringe

When a *non-lumen* anomaly teammate procs while Lumiflux is up, the proc deals a large extra hit.
Disorder and vortex damage derive from proc damage, so Refringe **cascades** into reactions. Hence
multi-element partners win: Alice / Vivian / Remielle has disorders to cascade into; Alice / Jane /
Remielle does not.

## Reading a lumen unit's element in code

Morph scoring assigns a morph target and re-enters the scoring pass, so *inside* a pass a lumen
unit's element is the **morph target**.

Anything meaning "natively lumen" must test tags via `isNativeLumen()`. The one exception is the
morph search itself, which uses `isUnmorphedLumen()` and terminates because that goes false once a
target is assigned. Getting this backwards silently disables both reaction guards, the
element-diversity filter and the Refringe bonus; the two names exist so the choice can't be made by
accident.

## Luminize

A lumen-only damage type. For Remielle it is **anomaly rebound**: she tracks the last three
mutations, combines their Refringe-boosted damage, multiplies by her Proficiency, and delivers it
as one hit.

| Axis | Field | Meaning |
|----|----|----|
| The hit itself | `damage.luminize` | Raw output of the rebound |
| Its dependence on teammates | `scaling.anomaly: 3` | She needs a high volume of teammate procs |

She supplies none of that proc volume, so the anomaly-quantity supply count excludes lumen.

## Related

* [Elements and roles](elements-and-roles.md)
* [Anomaly reactions](anomaly-reactions.md)
* [The triple-anomaly archetype](../archetypes/triple-anomaly.md) — where Remielle's partner choice
  gets decided.

## Code notes

### [LUM-01] Lumen is exempt from the subdps "no reaction" cohesion charge

A native-anomaly subdps that generates no reaction is charged an unmet need in
`computeTeamworkMultiplier` — only when anomaly is genuinely its job. A stunner with an anomaly
pseudo-role (Roxy) is valued as a wind ENABLER, so she is not charged.

Native lumen gets a stronger exemption: it cannot react at all, so there is no output going nowhere.
Remielle's value is the Luminize rebound, priced in the anomaly-quantity channel via
`scaling.anomaly`. Without this, every lumen team would pay for a mechanical impossibility.

### [LUM-02] No proc-damage buff reaches lumen, by any route

Lumen never touches an anomaly gauge — `getProcElements` returns an empty set — and luminize runs
strictly on Proficiency. So a buff to anomaly **proc damage** has nothing to land on.

The direct `anomaly:<element>` channel's gate is `getBasicDamage(consumer) / 3`, a generic "does
this unit deal damage" test that Remielle passes, so it must exclude lumen explicitly. A
proc-damage buff likewise scales the proc and the vortex built on it, **not** Refringe's
increment, so Phoenix does not reach Remielle through Refringe either.

Consequence: on a Remielle/Velina team a universal proc-damage buff reaches only Velina (Remielle
excluded here, the wind enabler by `[VTX-05]`, a self-landing buff discounted by `[BUFF-08]`).

**So Phoenix is priced on her stats, not by inflating that buff** — a key that lands on one teammate
is not a way to price a unit. Her stats reach vortex, abloom, refringe, her own proc rate and her
weight in Remielle's anomaly supply.

**One exception, narrowly.** An anomaly **crit** (`buffs["anomaly-crit…"]`) is not a proc-damage
buff. Luminize hits count as anomaly damage of the morph target, so a covering crit reaches
Remielle, priced by `MULT.ANOMALY_CRIT_LUMINIZE`. See `[BUFF-10]`.
