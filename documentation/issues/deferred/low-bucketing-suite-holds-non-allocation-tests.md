---
id: SCORE-152
title: The bucketing suite still holds tests that check neither allocation nor scoring
priority: low
area: tests
status: open
opened: 2026-11-03
deferred-reason: Owner, 2026-11-03 — not now
tags: []
related: []
---

## Symptom

`test-bucketing.mjs` is meant to test Deadly Assault **allocation**: which team goes to which boss.
An audit on 2026-11-03 found two tests that check neither allocation nor scoring:

* **TEST 12** (plan module): duplicate picks are rejected, off or empty plans give no pins, and only
  pinned agents count as owned. It is arguably at home here, because the plan becomes the solver's
  pins, but it tests the plan module rather than the solver.
* **TEST 13** (share link): plan encoding round-trips, only selected bosses are written, and bad
  entries are dropped. This is URL encoding for the UI. It conflicts with the standing rule that UI
  helpers get no tests, and in any case has nothing to do with allocation.

Bucketing TEST 5 had the same problem and was moved to rankings TEST 106 on 2026-11-03.

## To decide

For each test: keep it in bucketing, move it to a suite of its own, or delete it.

## Diagnosis

`-`

## Resolution

`-`
