# Boss design levers: how the game favours an archetype

How Hoyo makes a Deadly Assault boss favour or resist each archetype, and what that means for a
boss's `shill` ratings (owner ruling). Read this before rating a boss's `attack` or `armorer`.

## Each archetype has its own lever

* **Anomaly: buildup.** Only anomaly is heavily affected by buildup weakness or resistance.
* **Rupture: defense and HP.** Rupture trades lower raw damage for bypassing defense.
  * **Favouring rupture:** very high defense (Wandering Hunter, about 60% above most bosses).
    Enough shred and PEN pierce it, so such a boss rates attack and armorer −1.5, barred by
    defense, not −2 [SHILL-06]. Anomaly is −1.5 too unless the boss also resists anomaly (Hunter: −2).
  * **Normal defense:** the bypass balances the lower raw damage; level with attack and armorer.
  * **Resisting rupture:** half the usual defense and much more HP. Score is damage relative to
    max HP, so high-raw-damage archetypes win and the bypass is worth little.
* **Attack and armorer: no natural lever.** They differ in how they calculate damage (ATK or DEF),
  not in what they put out against the same defense.

## Attack and armorer are favoured only by artificial mechanics

Season 3 bosses add mechanics aimed at one of them:

* **Infernal Revenant** boosts crit damage: inflates attackers (and rupture and Miyabi), not
  armorers.
* **Kusarikku and Knot** boost laceration damage, armorer's crit damage; modelled as armorer +2.
* **Season 3 Deadly Assault buffs** are often naked statements, such as "attack agents do 20% more
  wind damage" (pro-Severian).

**Before Season 3 there was no way to favour attackers.** An "attack" boss from that era resists
rupture and anomaly, leaving attack as what you're forced into. Rate it attack and armorer equally,
usually +1 each, not attack +2.

## Primordial Nightmare, the worked example

Nightmare shuts out rupture and anomaly, then resists ice and ether to deny Miyabi and Yixuan (also
sinking Hugo, Ellen and Zhu Yuan) — a boss built for Ye Shunguang. Nekomata matched on paper but
was T3 before P6; otherwise you brought an off-element carry: Seed, Soldier 0 Anby, Evelyn, Banyue.

Its rating is **attack +1**. Attack +2 would grant attackers the off-element waiver [SHILL-03],
putting Evelyn over Claret on a boss that treats them the same; armorer +1 puts Sunbringer in
Excellent.

## High HP magnifies the element gap (not modelled)

Deadly Assault points get harder to earn as the score climbs, so a 15% on-element edge is worth
more on a high-HP boss such as Nightmare. The engine has no HP field and applies the same element
factor everywhere [ELEM-01].
