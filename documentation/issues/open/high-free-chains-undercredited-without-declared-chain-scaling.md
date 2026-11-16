---
id: SCORE-156
title: Free chains pay almost nothing unless the carry declares scaling.chains
priority: high
area: scoring
status: open
opened: 2026-11-16
related: [high-ju-fufu-may-be-overcredited-on-conventional-attackers.md]
---

## Symptom

Norma's headline utility is extra free chains (`utility.chains: 2`). Into most carries it pays
**0.8** (1.0 into Starlight Billy). Every DPS benefits from extra chains, just as every DPS
benefits from extra ultimates, so that's far too low (owner, 2026-11-16).

The engine prices the neighbouring mechanics very differently:

| Supply | Into a carry without a declared need | Into a carry that declares the need |
|----|----|----|
| Norma free chains (`utility.chains: 2`) | 0.8 | 16.8 as `need(chains)`, covering 67% (Evelyn, Sigrid: `scaling.chains: 3`) |
| Ju Fufu chain buff (`buffs.chains: 3`) | 17.5 to every carry; 22.8 with `damage.chain: 2` (Billy), 25.4 into Evelyn | the same |
| Dialyn free ultimate (`utility.ultimates: 3`) | 23.4 to every carry | plus `need(ultimates)` 19.2 into Yixuan |

So a buff to existing chains, and free ultimates, both pay a baseline to every carry. Free chains
pay only when the carry declares a chain appetite. Only Evelyn and Sigrid declare
`scaling.chains`, which is why they are the only modern attackers that prefer Norma over Ju Fufu.

Astra is the other `utility.chains` supplier (2), and pays 0.8 too. Her scores are likely
affected the same way.

## Reproduction

```bash
node -e "import('./lib/data.js').then(async d=>{const {units,bosses}=await d.loadAllData();const s=await import('./app/public/lib/common/team-scorer.js');const U=n=>units.find(u=>u.name===n);for(const t of [['Norma','Banyue','Lucia'],['Ju Fufu','Banyue','Lucia'],['Norma','Evelyn','Astra']])s.scoreTeamForBoss(t.map(U),bosses.find(b=>b.id==='butcher'),{debug:true})})"
```

Read the `Norma → <carry>: chains` line against `Ju Fufu → <carry>: chain-buff`, and the
`need(chains)` line for Evelyn.

## Diagnosis

-

## Resolution

-
