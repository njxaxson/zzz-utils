---
id: SCORE-151
title: No bucketing test pins Remielle routing to Velina over Miyabi
priority: high
area: bucketing
status: open
opened: 2026-11-03
tags: []
related: []
---

## Symptom

When Remielle is contended for between a Miyabi/Vivian team and a Velina team, the allocation
should send her to **Velina**. Owner: Remielle is ideally routed to Velina over Miyabi. Nothing pins
that today: the Deadly Assault solver's choice is emergent from the scores, and no bucketing test
checks it. Any change to Remielle's, Miyabi's or Velina's scoring could flip the allocation
silently.

## What the test needs

A bucketing test in the style of TESTs 1–2, which pin Dialyn's routing between Thrall and Priest:
a synthetic roster plus `allocate(...)` across three bosses, asserting the boss Remielle lands on.

* **Contention:** a roster where Remielle can join either a Miyabi/Vivian team or a Velina team,
  and the best allocation sends her to Velina.
* **Roster variants**, each a separate part of the one test, adding or removing the units that
  change the alternatives on either side:
  - **Vivian:** Miyabi's partner in Miyabi/Vivian/Remielle; also a Velina partner.
  - **Nangong:** Nangong/Miyabi/Yuzuha and Nangong/Miyabi/Sunna are Miyabi's other top teams.
  - **Yuzuha:** the Nangong/Miyabi/Yuzuha wheelchair.
  - **Astra:** fallback support on both sides.
  - **Promeia, Aria, Phoenix:** Velina-side partners and alternatives.
* **Both directions,** as TEST 2 does for Dialyn: at least one roster where Velina has a
  good-enough alternative and Remielle is correctly freed for Miyabi. That way "always send
  Remielle to Velina" cannot pass for the wrong reason.

[CONFIRM: the three bosses to allocate over, and the expected allocation for each roster variant]

## Diagnosis

`-`

## Resolution

`-`
