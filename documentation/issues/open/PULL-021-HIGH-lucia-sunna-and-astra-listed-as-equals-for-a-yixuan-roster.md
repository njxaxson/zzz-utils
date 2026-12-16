---
id: PULL-021
title: Lucia, Sunna and Astra are listed as equals for a Yixuan roster
priority: high
area: pull
status: tentatively-resolved
opened: 2026-12-14
tags: [PULL-07]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md, PULL-020-HIGH-nangong-offered-as-a-stunner-to-a-zhu-yuan-roster.md]
---

## Symptom

The player: "Recommending Astra or Sunna for rupture, in the same tier as Lucia? When Pan is
better unless the S-ranks get mindscapes? Or frankly 2 stunners may be a better pick if one
doesn't have Lucia."

On a roster whose only carry is Yixuan (rupture), the "Premium Support" card reads
**Cecilia, Lucia, Robin, Sunna, Astra**. Cecilia, Sunna and Astra are attack supports. Robin is
an armorer support. Only Lucia is for rupture.

It is wrong the other way too. On an attack roster (Zhu Yuan, Ellen, Soldier 11) the same card
offers Lucia, who declares `avoid: attack`.

## Reproduction

```bash
node pull-debug.js -o -u "Nicole,Anby,Billy,Yixuan"
node pull-debug.js -o -u "Nicole,Anby,Billy,Zhu Yuan,Ellen,Soldier 11"
```

Both print `support … → Cecilia (upcoming), Lucia, Robin, Sunna, Astra`.

## Diagnosis

`detectSupportGaps` has the same blind branch as the stunner gap (PULL-020). When the roster
owns no limited support, it lists every unowned limited support by tier, with no legality and no
fit. The branch for rosters that *do* own a support already filters by legality and sorts by fit
per archetype. The blind branch is just older.

Two parts of the complaint are not bugs in a branch. They are scope questions:

* **Pan Yinhu.** Candidates are unowned limited S-ranks only, so an A-rank can never be
  recommended, however well it fits.
* **Two stunners.** The engine has no "second stunner for rupture" recommendation. A
  double-stunner rupture team ([totalize](../../archetypes/totalize.md)) is a shape the scorer
  knows and the pull engine does not.

**Questions for the owner:** should standard A-ranks like Pan ever be a recommendation, or
only mentioned as "you already have a stopgap"? And should a rupture roster without Lucia be
told to pull a second stunner?

**Test:** recommendations TEST 60 (passes). (a) On the Yixuan roster every support card leads with Lucia and lists none of Sunna, Astra, Cecilia or Robin. (b) On the attack roster Lucia is not listed. Pan and the second stunner wait on the questions above.

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

Partly fixed. The no-owned-support branch of `detectSupportGaps` now checks legality per owned
carry and keeps supports within 75% of the best legal fit [PULL-09]: Lucia alone for Yixuan,
Cecilia / Sunna / Astra for attack, never Lucia. TEST 60 passes. Owner ruling on Pan: A-ranks are never
pulls, because any banner's featured A-rank can be chosen at will; candidates already exclude
them. Still open: should a rupture roster without Lucia be told to pull a second stunner?
