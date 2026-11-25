# Team Archetypes

These are the shapes good teams take. Read them as *expected output*, not as rules the engine
follows.

## They are emergent, not templated

The engine hardcodes no composition templates beyond a structure classifier that counts how
many carries, stunners and supports a team has. Every pattern below falls out of the
mechanical interactions modelled in the data.

That matters when you are debugging. If Astra + Nicole scores highly behind an attacker, that
is *evidence the mechanics are modelled well* — nobody told the engine that pairing was good.
If it stops scoring highly, the fault is in a mechanic, not in a missing template.

There is exactly one deliberate exception to this, `mechanics.archetypes`, which declares
support-by-carry fit directly. See
[declared archetypes](../data-model/declared-archetypes.md) for why it exists and what it is
allowed to do.

## The roster

| Archetype | Shape |
|----|----|
| [Attack](attack.md) | Stunner + attacker + support or defense |
| [Armorer](armorer.md) | Stunner + armorer + support or defense, or double-armorer with stun, support or defense in the third slot |
| [Anomaly (modern)](anomaly.md) | Stunner + anomaly carry + anomaly support (also documents double-anomaly teams) |
| [Anomaly (triple)](triple-anomaly.md) | Three primary-anomaly units, enabled by Remielle |
| [Rupture](rupture.md) | Stunner + rupture carry + sheer support |
| [Totalize](totalize.md) | Carry + **double stunner** |
| [Stunless](stunless.md) | Carry + **double support**, no stunner at all |
| [Monoshock](monoshock.md) | Hybrid anomaly and attack |

## The seven classes

Every unit has exactly one role, and each role has a page here. The first four deal the damage;
the last three fill the other slots.

The distinction to keep straight: the four carry classes each *imply* a team shape, so their
pages double as archetype pages. The three enabler classes do not — they are slots that the
shapes above are built around.

| Class | Page | What it is for |
|----|----|----|
| Attack | [attack.md](attack.md) | On-field damage from basics, chains and ultimates, mostly inside a stun window |
| Anomaly | [anomaly.md](anomaly.md) | Damage from anomaly buildup and reactions |
| Rupture | [rupture.md](rupture.md) | Sheer damage, which ignores enemy defense |
| Armorer | [armorer.md](armorer.md) | Laceration damage, scales off DEF, detonates a shared meter |
| Stun | [stun.md](stun.md) | Creates the damage window — and deals real damage besides |
| Support | [support.md](support.md) | Buffs and utility; judged on fit, not on size |
| Defense | [defense.md](defense.md) | Shields and mitigation, in practice an alternate support |

The role definitions themselves live in
[elements and roles](../concepts/elements-and-roles.md); a unit can also gain a second role at
runtime through [pseudoRole](../data-model/pseudorole.md).

The four DPS archetypes are not all calibrated the same way: one with a small number of carries cannot anchor
itself, so **armorer is currently pooled into attack**. See [CAL-02](../engine/calibration.md).

## Wheelchairs

[Wheelchairs](wheelchairs.md) are support pairings that uplift almost any compatible carry.
They cut across the archetypes above.

## Code notes

### [ARCH-01] Stunless shill credit sizing

`STUNLESS_SHILL_CREDIT` is worth far more than the plain shill match because a stunless carry
meets a stun-shill requirement without spending a slot on a stunner — the freed slot takes a
second support. It is sized at roughly what that support contributes end-to-end: for Ye
Shunguang/Zhao/Sunna on Thrall, Zhao's contribution after the L4 element modifier (no soft cap),
plus his L2 tier and rank. Target: the two archetypes land within one rank band on Thrall, with
the dedicated stunner line still the better.

Reachable only by a stunner-free team holding a stunless unit on a stun-shill boss — today that is Ye Shunguang on Thrall and butcher:raging.
Primary calibration dial for the stunless archetype; raising it makes stunless carries compete
with stunner lines.

### [ARCH-02] Primary carry selection ignores pseudo-DPS

`getPrimaryCarry` (team-scorer.js) picks the team's hub by tier among units TAGGED with a DPS
role only. Owner: "we don't build teams around pseudo-DPS agents... even on
Miyabi/Vivian/Remielle, Rem is the support agent." So a pseudo-anomaly stunner (Nangong) is
never the hub, however good its tier.

### [ARCH-03] The monoshock calibration override

`getPrimaryCarry` picks by tier, so a monoshock team — built around an attacker that scales off
anomaly procs, not around reactions — labels `anomaly` whenever its anomaly unit outranks the
attacker. For calibration it belongs on attack's scale, because the attacker is the hub.

`isMonoshockTeam` uses the definition from the monoshock branch of `classifyTeamStructure`, but
on raw tags rather than activated roles, matching how `carryArchetypes` reads tags — so it does
not depend on `_activatedRoles` having been populated. `getTeamArchetype` applies the override;
it is deliberately separate from `carryArchetypes` (which feeds `scoreArchetypeFit` and must keep
reading the carry's own tags), since conflating them would change what a monoshock team's
supports are charged for. Teams that merely contain an anomaly and an attack unit without meeting
the full predicate are ordinary anomaly teams and must NOT be overridden.

### [ARCH-04] Archetype fit calibration: intended is zero, avoid is -40

`ARCHETYPE_INTENDED_BONUS` is zero on purpose: fitting the carry's archetype is the BASELINE a
support is expected to meet, not a bonus — the owner's rarity-vs-importance point (see
[buffs and debuffs](../data-model/buffs-and-debuffs.md)) one level up. A positive bonus carries no
fixture judgement (the avoid penalty does all the discrimination) and inflates well-matched teams
past their ceilings.

`ARCHETYPE_AVOID_PENALTY` = -40 is calibrated, bracketed by two tests: deep enough to hold
`Nangong/Yixuan/Sunna` at or below a ceiling, shallow enough to keep `Yixuan/Lucia/Yuzuha` at or
above a floor on Wandering Hunter.

**The term is applied flat, not scaled by the teamwork multiplier.** `scoreTeamForBoss` computes
`rawScore * teamwork + archetype`, so its bite is the same on cohesive and incohesive teams. That
is deliberate — see [declared archetypes](../data-model/declared-archetypes.md). Any phrasing
claiming it is "scaled by the teamwork multiplier" is stale.

### [ARCH-05] The titled off-shill bonus is half the shill bonus, and used to be double it

**Retired 2026-11-25** (owner): graded shill ratings [SHILL-02] supersede it. The note below is history.

A titled carry that is on-element against a boss shilling a **different** DPS archetype collects
`TITLED_OFF_SHILL_BONUS`. The credit is real: a Void Hunter on a boss built for somebody else is
still worth bringing, where an ordinary carry gets nothing. It is **derived** from
`SHILL_MATCH_BONUS` (half), so "off-shill credit < on-shill credit" cannot break by editing one
constant; as a bare `15` against 8 it once made Ye Shunguang and Yixuan prefer Miasmic Fiend over
bosses shilling their own archetype.

**Only a titled T0 collects it** (owner, 2026-11-17). The bonus says a titled T0 outclasses an
ordinary T0; a titled unit below T0 no longer excels beyond the norm, so it gets nothing. Since
3.4 that excludes Miyabi (T0.5), whose lines lost it on Infernal Revenant, the one boss where she
is on-element under another archetype's shill.

**Remielle triggers this rule**, which is not obvious — she is lumen and no boss is lumen-weak.
`getElement` reads `_morphedElement` first, so Attribute Mutation makes her read as a teammate's
element, and beside Nangong she is on-element on every ether-weak boss; Miasma Priest is the only
one shilling a non-anomaly DPS archetype. Yixuan still ranks Fiend above Priest on legitimate
grounds: Fiend is weak to ether **and** physical, covering Yixuan, Lucia and Dialyn.

**The same rule governs element.** A pseudo-DPS (Nangong) is never the carry in the team element
factor: it moves the factor by a quarter rate, a native sub-DPS by half, the carry by the full
rate, in any team order [ELEM-01]. Pinned by mechanics TEST 57.

**No cut for a second on-element DPS** (owner, 2026-11-19). Before the element factor, the L3 bonus
dropped to 0.6 for each on-element DPS after the first on two-weakness bosses, an anomaly holdover
that hit every archetype and depended on team order. Rankings TEST 82 holds Miyabi/Vivian/Nicole and
Nangong/Miyabi/Vivian as one rung.
