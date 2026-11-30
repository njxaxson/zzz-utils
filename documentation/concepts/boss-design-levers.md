# Boss design levers: how the game favours an archetype

How Hoyo makes a Deadly Assault boss favour or resist each archetype, and what that means for a boss's
`shill` ratings. Owner, 2026-11-26. Read this before rating a boss's `attack` or `armorer`.

## Each archetype has its own lever

* **Anomaly: buildup.** Anomaly is the only archetype that buildup weakness or resistance affects
  heavily, so one factor makes a boss anomaly-friendly or anomaly-hostile.
* **Rupture: defense and HP.** Rupture trades lower raw damage for bypassing defense.
  * **Favouring rupture:** very high defense, as on Wandering Hunter (about 60% above most bosses).
    Attack, anomaly and armorer hit a wall; rupture pierces it.
  * **On normal defense:** bypassing defense balances rupture's lower raw damage, so it lands roughly
    level with attack and armorer.
  * **Resisting rupture:** half the usual defense and much more HP. Score is damage relative to the boss's
    max HP. High-raw-damage archetypes tear through the low defense. Rupture's bypass is worth little, and
    its lower raw damage is dwarfed by the HP.
* **Attack and armorer: no natural lever.** They differ in how they calculate damage (ATK or DEF based),
  not in what they put out. Both hit the same defense, the same way, on the same raw damage scale.

## Attack and armorer are favoured only by artificial mechanics

Because nothing in the damage model separates them, Season 3 bosses add mechanics aimed at one of them:

* **Infernal Revenant** boosts crit damage. That inflates attackers, doesn't help armorers at all, and as
  a side effect also inflates rupture and Miyabi.
* **Kusarikku and Knot** boost laceration damage, armorer's version of crit damage. It's so specific that it
  is modelled as armorer +2.
* **Season 3 Deadly Assault buffs** are often naked statements, such as "attack agents do 20% more wind
  damage" (pro-Severian).

**Before Season 3 there was no way to favour attackers.** An "attack" boss from that era doesn't favour
attackers at all. It resists rupture and anomaly, which leaves attack as what you're forced into. Rate
such a boss for what it actually does: attack and armorer equally, usually +1 each, not attack +2.

## Primordial Nightmare, the worked example

Nightmare shuts out rupture and anomaly, then resists ice and ether as well, to deny Miyabi and Yixuan.
That also sank Hugo, Ellen and Zhu Yuan. What was left was a boss built for one agent, Ye Shunguang:

* **Nekomata** matched on paper, but before P6 she was a T3 attacker, rescued only at high investment.
* **Otherwise** you brought an off-element fire or electric carry: Seed, Soldier 0 Anby, Evelyn or Banyue.

So its rating is **attack +1** (2026-11-30). It was attack +2, then attack +1 and armorer +1 (2026-11-26).
The +2 gave attackers the off-element waiver [SHILL-03], which put Evelyn over Claret on a boss that treats
them the same. Armorer +1 came off once Robin's damage annotation was corrected (SCORE-175): her best
partner no longer paid a resisted-damage charge, so the +1 had put Sunbringer in Excellent.

## High HP magnifies the element gap (not modelled)

Deadly Assault points aren't linear in damage: each extra point gets harder to earn as the score climbs.
On a high-HP boss, a 15% on-element edge is worth many more points than on a normal one, and those points
sit higher on the curve. So being off-element costs more on high-HP bosses such as Nightmare. The engine
has no HP field and applies the same element factor everywhere [ELEM-01].
