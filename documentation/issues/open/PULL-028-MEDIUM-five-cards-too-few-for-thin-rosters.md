---
id: PULL-028
title: Five cards is too few to describe a thin roster's gaps
priority: medium
area: pull
status: open
opened: 2026-12-16
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

The page shows the top five cards. A thin roster has many real gaps: no carry in two or three
archetypes, no stunner, one support card per archetype it plays [PULL-14], several missing
elements. Five cards show a fraction of that, so the picture of the account is incomplete.

## Reproduction

```bash
node pull-debug.js -o -5 -u "Nicole,Anby,Billy,Aria"
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Aria"
```

The first is what the page shows. The second lists every gap: Armorer DPS (raw 100, no armorer
at all) and every element card fall below the cut.

## Owner direction

Choose the number of cards from roster depth instead of a fixed five. Not designed yet; raised
while fixing PULL-024.
