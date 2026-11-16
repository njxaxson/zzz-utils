---
id: SCORE-157
title: Norma's own chain damage never shows up as credit for her sub-DPS output
priority: medium
area: scoring
status: open
opened: 2026-11-16
related: [high-free-chains-undercredited-without-declared-chain-scaling.md]
---

## Symptom

Norma is a stunner and a real sub-DPS with heavy chain damage (`damage.chain: 3`,
`pseudoRole: ["subdps"]`). No line in her score credits that damage. She's paid only as a
consumer of teammates' buffs: Lucia's sheer buff gives her 27, Astra's ATK buff 12.6, most other
supports nothing. Her own contribution to the carry is 19.6, less than half of Ju Fufu's 45.0 or
Dialyn's 43.4.

Owner (2026-11-16): a sub-DPS with high chain damage should get higher burst credit somewhere.

## Reproduction

```bash
node -e "import('./lib/data.js').then(async d=>{const {units,bosses}=await d.loadAllData();const s=await import('./app/public/lib/common/team-scorer.js');const U=n=>units.find(u=>u.name===n);s.scoreTeamForBoss(['Norma','Banyue','Lucia'].map(U),bosses.find(b=>b.id==='butcher'),{debug:true})})"
```

No line credits Norma's chain damage; only `Lucia → Norma: sheer 27.0` does.

## Diagnosis

Not a typo. `damage.chain` is the key the engine reads: `getMaxBurstWeight` and
`getChainMagnitude` in `team-scorer.js`. Starlight Billy, Evelyn, Pyrois and Severian declare
it too. For a carry it sizes what chain buffs are worth (Ju Fufu's chain buff pays 22.8 into
Billy against 17.5 baseline). For Norma, it only sizes the buffs she receives. It never pays for
the damage she deals. Whether and where it should is the open question.

## Resolution

-
