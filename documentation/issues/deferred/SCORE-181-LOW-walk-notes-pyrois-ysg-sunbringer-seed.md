---
id: SCORE-181
title: Walk notes from 2026-11-30 — Pyrois under Excellent, YSG over on Solo, Sunbringer on Thrall, Seed on Nightmare
priority: low
area: scoring
status: deferred
opened: 2026-11-30
deferred: 2026-11-30
deferred-reason: Owner, 2026-11-30 walk: observations, not issues; every board approved. Collected here so they aren't lost.
tags: [PIPE-09]
related: [../resolved/SCORE-169-MEDIUM-sunbringer-overcredited-on-revenant.md]
---

## Symptom

Four observations the owner raised during the 2026-11-30 delta walk. Every board involved was approved.

**1. Pyrois sits under Excellent where the owner expects Excellent.**

| Boss | Pyrois's best | Calibrated |
|----|----|----|
| UCC | — | 336.8 Great |
| Marionettes | Ju Fufu/Norma | 346.9 Great (Norma + Roxy carrying Pyrois: 352.0) |
| Discordant Solo | Roxy/Sunna | 340.0 Great; owner: "probably should be excellent" |
| Revenant | Ju Fufu/Roxy | 351.9 Great, 1.1 under the line |

Owner: investigate tier-shifting Pyrois to 0.5 [PIPE-09], "not for now".

**2. YSG is Excellent on Discordant Solo**, 354.6 with Dialyn/Sunna. Owner: "isn't quite Excellent in this
matchup".

**3. Sunbringer is Excellent on Thrall & Sobek**, 357.9 with Roxy/Robin. That's 34 under Severian, the next carry
up. Owner: "an oddity here but I can live with it". This is the same over-credit family as the SCORE-169 note.

**4. Seed dropped on Primordial Nightmare.**

| Team | Was (2026-11-26) | Now |
|----|----|----|
| Seed + Orphie | 308.7 Good | 280.6 OK |
| Seed + Cissia | 300.6 Good | 273.3 OK |

The cause was attack +2 becoming +1, which took away the off-element waiver. Owner: "I would have expected Seed
to be higher here … not going to sweat it".

## Reproduction

```bash
node top-teams.mjs boss vesper 40 3
node top-teams.mjs boss ucc 16 3
node top-teams.mjs boss marionettes 16 3
node top-teams.mjs boss revenant 16 3
node top-teams.mjs boss thrall 16 3
node top-teams.mjs boss nightmare 16 3
```

## Diagnosis

-

## Resolution

-
