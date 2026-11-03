---
id: SCORE-150
title: Crit damage buffs look overpriced against ATK and general damage
priority: medium
area: scoring
status: open
opened: 2026-11-03
deferred-reason: Owner, 2026-11-03 — not now; noted as a candidate reprice and possibly a foundational correction lever
tags: [BUFF-16]
related: [../open/high-roxy-trails-ju-fufu-beside-rupture-carries.md]
---

## Symptom

Per weight, a crit-damage buff pays `MULT.CD_BUFF` 0.7 × relevance 2 = **1.4** into an attacker.
That is about the same as general damage (`MULT.DMG_BUFF` **1.5**) and flat ATK (`MULT.ATK_BUFF`
**1.4** since [BUFF-16]). The in-game effects are far apart:

| Buff | In-game effect | Engine credit into an attacker |
|----|----|----|
| +20% general damage (`dmg: 2`) | +20%, a final multiplier (owner) | 3.0 |
| +1000–1200 ATK (`atk: 3`) | roughly +35% on a ~3,400 ATK carry | 4.2 |
| +30–35% crit damage (`cd: 3`) | roughly +10% at ~75% crit rate and ~180–200% crit damage | 4.2 |

[CONFIRM: typical carry crit rate, crit damage and ATK]

## Why it matters

Crit damage is the main buff of Ju Fufu (`cd: 5`, 7.0 into an attacker), Roxy, Cissia, Lucia,
Seed and Astra. An overprice inflates them against general-damage and ATK suppliers. That may be
behind some razor margins, for example Ju Fufu beside YSG in rankings TEST 4.

## Measured, not applied

Tried on 2026-11-03 with `CD_BUFF` 0.25 (about the formula estimate) and the
[PIPE-05] factor at 0.969:

* It opened the then-closed TEST 4 window and passed bucketing TEST 5.
* It broke rankings **TEST 95**: Roxy/Severian/Sunna 436.5 vs Norma/Severian/Sunna 438.3 on
  Thrall. The owner holds that Roxy should still win there, because she is a strong sub-DPS and a
  wind-weak boss amplifies her own damage. So a crit-damage reprice must come with whatever credits
  Roxy's sub-DPS damage on a wind-weak boss. Today she is priced only as a stunner, and her own
  damage reaches the score through her tier alone.

TEST 4 was later fixed without it, by re-sizing [PIPE-05] to 0.959.

## Diagnosis

`-`

## Resolution

`-`
