---
id: PULL-018
title: Lighter is offered as a premium fire stunner for Sunbringer, ahead of Norma
priority: medium
area: pull
status: tentatively-resolved
opened: 2026-12-14
closed: 2026-12-15
tags: [PULL-07]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

On a Sunbringer roster that owns Sons of Calydon agents, the "Fire Stunner" card says "You have
no limited Fire stunner — a premium option would strengthen your Fire team flexibility". It
offers **Lighter only**. Norma and Ju Fufu are not listed.

Players do not consider Lighter a premium partner for Sunbringer. Norma is the expected answer.

## Reproduction

```bash
node pull-debug.js -o -u "Nicole,Anby,Billy,Sunbringer,Piper,Pulchra,Lucy,Soukaku"
```

Prints `stunner-element-fire … → Lighter`.

Pair fit for Sunbringer:

| Stunner | Fit | What the fit counts |
|----|----|----|
| Lighter | 31.6 | fire buff 3, ice buff 3, recovery debuff 3 |
| Norma | 17.8 | recovery debuff 2 (her `dmg` 2 is not counted) |
| Ju Fufu | 7.3 | crit damage, which armorer does not use |

## Diagnosis

There are two separate faults.

**1. The Fire Stunner gap uses the old legality check.** PULL-015 made the synergy detector ask
whether the stunner *joins toward* the carry. `detectStunnerElementGap` still asks only whether
the two can *share a team* with some owned third. Lighter passes through Pulchra (same faction).
Norma joins Sunbringer directly, but fails because no owned third makes the trio legal: Lucy
avoids armorer, Piper is an anomaly carry, and Pulchra, Soukaku and the starters do not join.
So the agent who needs a third gets in, and the one who does not is shut out.

**2. Fit counts element buffs but not generic damage.** That is a deliberate choice
([mechanics fit score](../../recommendations/mechanics-fit-score.md)), but it means Lighter's
fire buff is worth full value to a fire armorer, while Norma's damage buff is worth nothing.

**Question for the owner:** in game, does Lighter's fire DMG bonus reach Sunbringer's armorer
damage at full value? If not, the fix belongs in fit. If it does, Lighter's fit is right, and
only the gap's legality and the word "premium" are wrong.

**Test:** recommendations TEST 57, `KNOWN_RED` until fixed. It asserts Lighter is not a Fire Stunner candidate on this roster. Whether Norma should be offered instead waits on the question above.

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

`detectStunnerElementGap` now asks `joinsTowardOrDirect`: the stunner must join the carry directly or through a legal third [PULL-09]. Lighter reaches Sunbringer only through Pulchra and is gone; Norma joins directly and is offered. Fit is unchanged. Owner ruling: Lighter's fire buff and debuff would help Sunbringer, but no realistically good team joins the two, so legality is the whole fix. TEST 57 passes.
