# FEATURE: Nuanced Archetype Shill

**Status:** **implemented** on `post34` (2026-11-25), resolving SCORE-163. Details and the values in force:
[SHILL-01], [SHILL-02], [SHILL-03] in [boss object](../data-model/boss-object.md), [ELEM-01] and
[CAL-05]. The examples below are the original proposal; several ratings changed after review
(Priest and Defiler rupture, UCC rupture 0, Solo rupture −1), and `bosses.json` is the source of truth.

## The problem

Today, a boss optionally lists a single shill and potentially multiple antis, indicating their archetype preference. Antis drive archetype disqualifications and shills drive bonuses. 

The problem is that this is very black-and-white. Not every boss strictly shills one archetype, and not every boss that has anti mechanics strictly disqualifies those archetypes. In some cases, workarounds had to be made (e.g. Infernal Revenant). 

## The solution 

Under `boss.mechanics`, the `shill` variable becomes an object instead that encompasses the previous `shill` and `anti` tags (for example, assume Infernal Revenant):

```
"shill" : {
    "attack" : 2, 
    "anomaly" : -1, 
    "armorer" : 0, 
    "rupture" : 1
}
```

Each archetype gets a score ranging from -2 to +2: 
- A -2 means heavily anti and means this archetype is disqualified. 
- A -1 means this archetype is decently penalized but not disqualified. A strong enough team in this archetype might not do great, but they could theoretically play ball if they were strong enough. This is effectively where the blanket penalties that currently live on Revenant's buildup debuff and Horizon's CD debuff should move to. 
- A 0 means neutral: no penalty, but also no bonus. 
- A +1 means a moderate bonus for that archetype. For example, it might let a T1 agent of this archetype align with a T0.5 agent of a neutral archetype. 
- A +2 means a heavily shilled archetype. 

Let's use some examples. UCC:
```
"shill" : {
    "attack" : 0, 
    "anomaly" : -1, 
    "armorer" : 0, 
    "rupture" : 1
}
```
UCC is mildly antagonistic to anomaly but not so much that it is inherently disqualifying. It also has a mild shill for rupture but not so much that it is essential. 

Here is Fiend:
```
"shill" : {
    "attack" : 0, 
    "anomaly" : 2, 
    "armorer" : 0, 
    "rupture" : 1
}
```

Here is Thrall:
```
"shill" : {
    "attack" : 1, 
    "anomaly" : -2, 
    "armorer" : 0, 
    "rupture" : 1,
    "stun" : 2
}
```

Hunter:
```
"shill" : {
    "attack" : -2, 
    "anomaly" : -2, 
    "armorer" : -2, 
    "rupture" : 2
}
```

Nightmare:
```
"shill" : {
    "attack" : 2, 
    "anomaly" : -2, 
    "armorer" : 1, 
    "rupture" : -2
}
```

Girtablullu & Aberrant:
```
"shill" : {
    "attack" : -1, 
    "anomaly" : 2, 
    "armorer" : -1, 
    "rupture" : -1
}
```

Overall, this provides a much more nuanced approach. For example, it lets Kafka/Vivian/Remielle play on UCC: yes, UCC is anti-anomaly to an extent, but this team is going to hit very hard and will also be fully on-weakness that they can overcome the disadvantage. 

This has some pretty interesting expected outcomes: some teams that were previously disqualified will no longer be, although the relevant penalties may still push them from viability. It may also tweak cross-archetype rankings. There will be fallout and adjustments will likely be needed to achieve proper alignments - although that realignment will at least result in a more correct emergent system. 


