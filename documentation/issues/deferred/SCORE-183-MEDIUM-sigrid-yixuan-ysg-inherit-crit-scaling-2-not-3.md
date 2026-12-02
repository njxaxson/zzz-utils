---
id: SCORE-183
title: Top-tier crit carries (Sigrid, Yixuan, Ye Shunguang, Severian) inherit scaling.cd 2 instead of declaring 3
priority: medium
area: data
status: deferred
opened: 2026-12-02
deferred-reason: Owner, 2026-12-02 — filed as deferred
tags: [WEAK-02]
---

## Symptom

Crit damage is a defining stat for the top attack and rupture carries, the same weight Miyabi's
declared `scaling.cd: 3` gives her. None of them declares it. Every attack and rupture DPS inherits
the role baseline `cr: 2, cd: 2` (`getEffectiveScaling`), so the engine reads Sigrid, Yixuan, Ye
Shunguang and Severian as *less* crit-dependent than Miyabi, an anomaly agent.

Inheriting `cd: 2` today (tier in brackets): Sigrid, Ye Shunguang, Yixuan (0); Severian, Starlight
Billy, Yidhari (0.5); Banyue, Cissia, Evelyn, Nekomata, Pyrois, Seed (1); Orphie, SAnby, Soldier 11
(1.5); and every lower-tier attack and rupture unit.
[CONFIRM: which of these should declare 3 — the T0–T1 carries, or every crit carry]

## Reproduction

```bash
node -e "import('./app/public/lib/common/team-scorer.js').then(m=>{const u=require('./app/public/data/units.json');for(const x of u){const cd=m.getEffectiveScaling(x).cd;if(cd)console.log(x.tier,x.name,cd,x.mechanics?.scaling?.cd!=null?'declared':'inherited')}})"
```

Only Miyabi prints `3 declared`.

## Where the value is read

| Consumer | 2 vs 3 |
|----|----|
| `getBuffRelevance('cd')` | No difference: capped at 1 |
| Boss `debuffs.cd` shortfall (corruptive barrier, Horizon) | No difference: the baseline cancels out |
| `critDamageExposure` [WEAK-02] (Infernal Revenant `weak: cd`) | **Differs**: a declared 3 reads 1.5, the attack/rupture fallback 1.0 |
| `computeProcDamage` | Anomaly only; a non-anomaly declaration changes nothing |

So declaring 3 today would mostly lift crit carries on Revenant. Anything added later that grades
`scaling.cd` above 2 would also pick it up.

## Diagnosis

`-`

## Resolution

`-`
