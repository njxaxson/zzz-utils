---
id: PULL-014
title: Velina and Vivian go unnamed beside a T1 anomaly partner once Velina is off banner
priority: low
area: pull
status: deferred
opened: 2026-10-29
tags: [GAP-06, PULL-06]
related: [low-velina-listed-only-as-a-wind-fallback.md, medium-vortex-teams-are-not-a-shape-the-pull-engine-knows.md]
deferred-reason: Found while closing PULL-013; banner-T0 covers Velina today, and the threshold touches every anomaly roster.
---

## Symptom

On a Promeia roster that owns Burnice, the best anomaly team is Burnice / Promeia / Yuzuha
(498.5). Adding Velina makes it Promeia / Velina / Yuzuha (558.2, +60). Adding Vivian makes it
Promeia / Vivian / Yuzuha (536.6, +38). Today Velina shows up only through the banner-T0 entry.
Vivian shows up in no gap. Once Velina leaves the banner, neither one is named.

The Alice + Burnice roster behaves the same way: Alice / Burnice / Yuzuha 416.4,
Alice / Velina / Yuzuha 474.3, Alice / Vivian / Yuzuha 508.1.

## Reproduction

```bash
node pull-debug.js -d -u "Promeia,Burnice,Yuzuha,Nicole,Anby,Billy"
node compositions.js -u "Promeia,Burnice,Yuzuha,Nicole,Anby,Billy" -N 1 -o
node compositions.js -u "Promeia,Burnice,Yuzuha,Nicole,Anby,Billy,Velina" -N 1 -o
node compositions.js -u "Promeia,Burnice,Yuzuha,Nicole,Anby,Billy,Vivian" -N 1 -o
```

Read the `Promeia` block of each: 498.5, 558.2, 536.6.

In the first command, Velina appears only under `banner-t0:velina`. Neither `subdps-anomaly` nor
`anomaly-partner` fires.

## Diagnosis

Burnice (T1) is good enough to fill both anomaly slots. The outclassed rule [GAP-06] needs a
candidate `UPGRADE_TIERS = 1.5` ahead, but Velina is one tier ahead and Vivian none. A ~12% best-team
gain therefore never becomes a gap.

Before anyone changes this, note the
[banner-T0 ruling](../../notes/adjudications.md#a-t0-on-a-banner-is-a-strong-pull-a-t0-off-every-banner-is-noise).
An off-banner T0 is meant to be quiet. Any fix has to come from a measured team gain, not from
tier alone.

## Resolution

-
