---
id: SCORE-155
title: Enhanced-attack credit is paid in full when the carry's scaling is unmet
priority: low
area: scoring
status: deferred
opened: 2026-11-15
deferred-reason: Owner, 2026-11-15 — likely too big an impact to take on now; reassess after the next release
---

## Symptom

A carry's enhanced attacks only land properly when their scaling is met: Severian needs a quick
assist, Miyabi needs Disorders. The owner's model: when scaling is unmet, enhanced credit should
be **partial**, with no penalty, just less credit.

The engine doesn't do that. `damage.enhanced` feeds only the carry's burst weight
(`getMaxBurstWeight`, `BURST_ENHANCED`), and that is paid in full whatever the teammates supply.
An unmet need costs only its own need-fulfilment line ("Disorder need" for Miyabi, the
quick-assist need for Severian since [COMP-03]). So "Miyabi doesn't get full enhanced credit
without Disorders" is true of her score as a whole, not of the enhanced channel.

## Reproduction

-

## Diagnosis

Not a defect in the current design: burst and needs are separate channels on purpose. The
owner's model is a **new rule** that links them, which is why this is filed as a deferred change,
not a bug.

Affected units are those with both `damage.enhanced` and declared `scaling`, as of 2026-11-15:

* Alice (e2)
* Aria (e2)
* Harumasa (e3)
* Miyabi (e3)
* Promeia (e2)
* Severian (e2)
* Sigrid (e3)
* Sunbringer (e3, preview)
* Yixuan (e2)

Questions to settle before measuring:

* **Which scaling counts?** `greedy` is a meta-flag, not a need, and Miyabi's crit keys are
  stat appetites. Probably only needs that teammates supply.
* **How partial?** Scale burst by need coverage, or by a floor plus coverage? Severian's need
  is small (`quick-assists: 1`), so a large cut would turn a "tiny" fall into a big one.
* **Double-counting.** The need line already pays for coverage, so cutting burst too charges
  the same gap twice. The two may need re-weighting together.

## Resolution

-
