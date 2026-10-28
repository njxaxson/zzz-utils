---
id: SCORE-148
title: Claret/Sunbringer/Robin outranks every stunner/Sunbringer/support team
priority: medium
area: scoring
status: deferred
opened: 2026-10-27
tags: [ARM-03, CTR-01, SCAL-05]
deferred-reason: 3.4 is still in beta; wait until team compositions settle before choosing a lever.
---

## Symptom

Early beta playtesting prefers a good stunner + Sunbringer + support over Sunbringer paired with
Claret. The engine says the opposite. Measured with preview units included
(`node score-dump.mjs --preview`), after the DEF-lever fix `[ARM-03]`:

| | Kusarikku | Neutral boss |
|----|----|----|
| Claret / Sunbringer / Robin | 625.5 | 503.5 |
| Roxy / Sunbringer / Robin | 504.9 | 431.6 |
| Gap | 120.6 | 71.9 |
| from L4 | +77 | +67 |
| from L3 | +39 | 0 |
| from L2 | +4.5 | +4.5 |

Both teams get the same structure credit (+35, CONVENTIONAL), so structure does not separate them.

## Reproduction

```bash
node score-dump.mjs --preview > matchups/preview.txt
```

Compare the two rows above, or debug-trace each team on `kusa` and read the L3 and L4 sections.

## Diagnosis

**L4: the second armorer is a second consumer, not a better supplier.** Roxy supplies Sunbringer
*more* than Claret does (pair totals 68.8 against 54.0), but Roxy receives nothing. Claret
receives about 95 points on Kusarikku:

* Robin's buffs land twice (+25.5 on Claret, on top of Sunbringer's 25.5).
* Sunbringer's Laceration buff lands on Claret (+36).
* A second Maim reaction (+14). Each armorer counts the other as a Gash builder, exactly as a
  stunner would.
* A second on-element L4 bonus (+11.3).
* Extra `scaling.maim` feeding: +4 for Sunbringer, and Robin goes from +4 to +8 `[SCAL-05]`.

**L3: Kusarikku only.** It names Claret in `favored` (+22) and is weak to both electric and
fire, so both carries take an on-element bonus (+17 for the second). Bosses without that shape
show only the L4 gap.

## Levers (none applied)

Listed most principled first. Each one moves every team with two armorers, or every armorer team
without a stunner, so predict exactly that set with `score-delta.mjs --predict` before applying.

1. **A no-stunner structure factor for armorers.** This would sit alongside `NO_STUN_RUPTURE`
   (0.92) and `NO_STUN_ATTACK` (0.75) in `STRUCTURE_FACTOR`. The engine already treats armorers as
   stun-window dependent (L3, "armorer's Maim is stun-assisted"), yet "two armorers + support" is
   CONVENTIONAL (`classifyTeamStructure`, the `nArm >= 2` branch). The factor multiplies the whole
   score. At 0.85 it flips the neutral boss (428 against 431.6) but not Kusarikku (532 against
   505); Kusarikku alone needs ≤ 0.80. This is the closest match to "armorers want a stunner".
2. **Treat Maim as one shared pool.** [The armorer doc](../../concepts/armorer-laceration-gash-maim.md)
   says every Gash meter draws on one pool of marks, yet each armorer collects a full Maim
   reaction (`MAIM_BASE` + `MAIM_ENABLER_BONUS` per builder). A falloff for the second armorer,
   like `COUNTER_ASSIST_FALLOFF`, takes about 14 off the double team and is faithful to the doc.
3. **Weight stunners above armorers as Gash builders.** Today Claret is worth exactly as much as
   Roxy toward Sunbringer's Maim builder count. A stunner premium in the builder count shifts a
   few points toward stunner teams on every armorer team, Claret's included.
4. **Pay the secondary armorer as a sub-DPS consumer in L4.** `isForcedSecondaryDPS` already picks
   out the lower-tier armorer for tier credit, but L4 pays her as a full consumer. Paying her at
   the sub-DPS share (0.6, as for a sub-DPS stunner `[BUFF-11]`) cuts roughly 25-30 points, mostly
   Robin's second landing and Sunbringer's Laceration. This touches the general dual-carry model,
   so measure the whole corpus first. Related:
   [sub-DPS tier halved](high-sub-dps-tier-is-halved-beside-a-same-type-carry.md).

Levers 1 and 2 together should flip both bosses for reasons the docs already state.

**Not a lever:** Sunbringer's own data (`scaling.maim`, `buffs.laceration`). It reflects the kit
as it stands, and kit data is not tuned to move rankings.

## Resolution

-
