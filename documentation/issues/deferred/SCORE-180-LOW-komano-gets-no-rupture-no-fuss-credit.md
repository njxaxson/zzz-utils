---
id: SCORE-180
title: Komano gets no rupture no-fuss credit (tier gate), so the gap to Banyue and Yidhari widened
priority: low
area: scoring
status: deferred
opened: 2026-11-30
deferred: 2026-11-30
deferred-reason: Owner, 2026-11-30 walk: investigate a taper on the tier gate later.
tags: [COMP-05, COMP-01]
---

## Symptom

Owner, 2026-11-30 walk (Thrall): "Komano doesn't get this credit, too? He should be receiving it, no? If not,
we can fix that - make a note to investigate."

On Wandering Hunter, Komano (T2.5 fire rupture) fell from Good 297.2 to **OK 281.6**. Over the same period
Banyue and Yidhari rose to 409.5, because the rupture no-fuss credit went from 18 to 50 (SCORE-173).

## Reproduction

```bash
node matchups.js -b hunter -t norma/komano/lucia -o --debug   # no "rupture no-fuss fit" line
node matchups.js -b hunter -t norma/banyue/lucia -o --debug   # "Banyue (rupture no-fuss fit): 50.0"
```

## Diagnosis

The credit is tier-gated by design: `ruptureFitCredit` in `team-scorer.js` pays

| Scoring tier | Credit |
|----|----|
| T1 or better | 50 |
| T1.5 | 25 |
| T2 and below | 0 |

This mirrors the conventional-fit credit [COMP-01]. Komano's kit qualifies: no scaling needs, and a fit stunner
and support beside him. Only the gate stops it. Raising the credit from 18 to 50 made the gate six points'
worth of gap into a 50-point one.

The question for the owner is whether the gate should taper (for example T2 a quarter, T2.5 an eighth)
rather than stop at T1.5. Measure across all T2+ rupture carries before changing it; today Komano is the only
one.

## Resolution

-
