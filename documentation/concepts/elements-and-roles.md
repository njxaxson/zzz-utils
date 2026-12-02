# Elements and Roles

Element decides whether a unit is welcome against a boss; role decides what it is *for*.

## The seven elements

fire, ice, electric, ether, physical, wind, **lumen**.

A DPS whose element matches a boss weakness gets a bonus. A DPS whose element is resisted is
**disqualified outright**. Supports and defenders are only penalised, because their damage is not
the point (see [element resistance and role](../engine/element-resistance.md)).

No boss has a lumen weakness or resistance. Lumen has [its own page](lumen.md).

## Element variants

Four units fill a *separate* anomaly gauge that still counts as their base element for weakness
and resistance. The flag is `mechanics.elementalVariant`.

| Unit | Base element | Variant | Why it matters |
|----|----|----|----|
| Miyabi | ice | `frost` | Frost and ice are different gauges, so Miyabi disorders with Soukaku |
| Yixuan | ether | `auricInk` | Rarely relevant |
| Ye Shunguang | physical | `honedEdge` | Rarely relevant |
| Sunbringer | fire | `genesisFlare` | Rarely relevant: an armorer, so she never procs a vortex |

Variants matter in deciding whether two units [react](anomaly-reactions.md), and in picking a
vortex tier: frost tiers far worse than ice, which is part of why Promeia outscores Miyabi against
wind bosses (the rest is Miyabi's low AP). See
[anomaly reactions](anomaly-reactions.md#vortex-tiers).

## The seven roles

Four deal the damage:

* **Attack** — on-field damage from basics, chains and ultimates, mostly in stun windows.
* **Anomaly** — damage from anomaly buildup, disorders and enhanced attacks.
* **Rupture** — Sheer damage, which **ignores enemy defense**; shred and PEN are dead weight.
* **Armorer** — Laceration damage, scales off DEF. See
  [armorer, laceration, gash and maim](armorer-laceration-gash-maim.md).

Three do not:

* **Stun** — creates the damage window; stunners also deal real damage.
* **Support** — buffs and utility, negligible personal damage.
* **Defense** — shields, healing and mitigation, usually with buffs. The game rewards aggression,
  so a defender is in practice an alternate support that hits slightly harder.

## Pseudo-roles

`mechanics.pseudoRole` adds roles. Once activated, a pseudo-role **is** the unit's role for
scoring: every role test (`isDPS`, `isSupport`, …) reads activated roles first. See
[pseudoRole](../data-model/pseudorole.md) and
[role activation ripple effects](../engine/role-activation-ripple.md).

## Code notes

### [FUND-01] isDamageDealer is deliberately narrower than isDPS

Used only by the element-resistance disqualification in L1. Norma is tagged `stun` with an active
`subdps` pseudo-role, so `isDPS(Norma)` is false; without this she would survive a fire-resistant
boss on the flat -80 stunner penalty. A pure stunner's job (the stun window) survives a resisted
element, but a subdps IS a damage dealer and her value craters.

`DPS_ROLES` itself must not absorb `subdps`, for the same reason ultimate provision stays limited
to one primary carry — see `isBurstDPS` in team-scorer.js and
[the ultimates two-channel model](../engine/ultimates-two-channel.md).
