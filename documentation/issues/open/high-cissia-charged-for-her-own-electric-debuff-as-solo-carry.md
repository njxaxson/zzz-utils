---
id: SCORE-154
title: Solo-carry Cissia is charged about 32 raw points because her own electric debuff counts as wasted
priority: high
area: scoring
status: open
opened: 2026-11-04
tags: [COH-01, COH-05]
related: []
---

## Symptom

Cissia playing as the only carry in a wheelchair team (Trigger/Cissia/Sunna, Dialyn/Cissia/Sunna)
scores far below her Seed lines, even on electric-weak bosses. On Typhon Slugger (weak to electric
and wind) Trigger/Cissia/Sunna is 263.8 calibrated, below the off-element physical
Ye Shunguang/Zhao/Sunna at 306.0.

Owner's playtesting contradicts that ([attack.md](../../archetypes/attack.md), 2.7): "Cissia can
actually play as a solo carry, and is actually stronger than expected. She slots into traditional
attacker wheelchair compositions such as **Dialyn/Cissia/Sunna.**"

Most of the gap is two charges for one thing: the engine treats Cissia's electric debuff as wasted
whenever no *other* damage dealer is electric. The debuff lands on the enemy, so it raises Cissia's
own damage whoever else is on the team.

## Reproduction

```bash
node matchups.js -t "Trigger/Cissia/Sunna,Dialyn/Cissia/Sunna,Trigger/Cissia/Seed" -b Typhon,Defiler -o
node matchups.js -t "Trigger/Cissia/Sunna" -b Typhon --debug
```

| Team | Typhon (calibrated / raw) | The Defiler (calibrated / raw) |
|----|----|----|
| Trigger / Cissia / Seed | 308.7 / 401.5 | 317.2 / 412.5 |
| Trigger / Cissia / Sunna | 263.8 / 343.1 | 272.0 / 353.7 |
| Dialyn / Cissia / Sunna | 263.1 / 342.1 | 282.2 / 367.0 |

The debug trace for Trigger/Cissia/Sunna on Typhon:

```
      Cissia: wasted DPS buff penalty -17 (util 77%, wasted 1.2)
      Cissia buffs: util 0.77 → 0.767 ×0.5
    Teamwork multiplier: 0.959 (structure=1, cohesion=0.95, diametric=1)
  RAW SCORE: 357.9
  FINAL SCORE: 343.1
```

Seed lines do not pay this: beside a second electric attacker, Cissia's support pseudo-role
activates and she is measured support-side ([COH-01]).

## Diagnosis

`computeBuffUtilization` (`team-scorer.js`), DPS branch (`isDPS(supplier) && !isSupport(supplier)`):

1. Generic buffs (`atk`, `cr`, `cd`, `pen`, `stun-multiplier`, `vortex`, `dmg`) are skipped, so of
   Cissia's offerings only `debuffs.electric: 2` is evaluated.
2. Consumers are `team.filter(t => t !== supplier)`: Cissia is excluded from her own debuff. Of the
   rest, only a DPS or sub-DPS counts, and Trigger (stun) and Sunna (support) are neither.
3. So relevance is 0, `baseUtil = 0.65`, and with `scaling.buffs: 2` utilisation is
   `1 - 0.35 × 2/3 = 0.767`.

That 0.767 is charged twice:

| Where | Charge | Raw |
|----|----|----|
| L2 wasted-DPS-buff penalty | `(1 − 0.767) × (cr 1 + cd 4 weight) × 15` | −17 |
| Teamwork multiplier | Cissia's cohesion term 0.767 at weight 0.5 → ×0.959 | about −15 |

There are two distinct problems:

* **Self-consumption.** An enemy debuff of the supplier's own element is consumed by the supplier.
  Excluding the supplier makes sense for a teammate buff, but not for this. The cohesion doc encodes the
  current behaviour on purpose ("Wasting buffs is wasting carry potential … Cissia's electric
  debuff … that carry was fielded on the wrong team"), and that predates the playtesting above.
* **Mismatched sizing.** Utilisation is measured on the debuff alone, but the L2 penalty is sized
  from the unit's `mechanics.buffs` weight (`cr` + `cd`), the generic buffs the measurement skipped.
  A small unconsumed debuff therefore draws a penalty scaled by a large, unrelated buff budget.

Removing both charges would put Trigger/Cissia/Sunna at roughly 288 calibrated on Typhon (estimate:
357.9 + 17 raw, teamwork 1.0, same calibration factor; not measured). That is still below her Seed
lines and Ye Shunguang/Zhao/Sunna, so it does not by itself change who gets Sunna between Ye Shunguang
and Cissia.

Not yet checked: which other carries take the same path (a DPS whose own-element enemy debuff is
its only evaluatable offering), and whether rankings or cohesion fixtures pin the current
behaviour. Measure with `score-dump.mjs` / `score-delta.mjs` before changing anything, and read
[known pitfalls](../../notes/known-pitfalls.md) first.

## Resolution

`-`
