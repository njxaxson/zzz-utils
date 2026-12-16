---
id: PULL-023
title: Ju Fufu is listed level with Lighter and Qingyi — cards show no relative strength
priority: medium
area: pull
status: tentatively-resolved
opened: 2026-12-14
closed: 2026-12-15
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md, PULL-020-HIGH-nangong-offered-as-a-stunner-to-a-zhu-yuan-roster.md]
---

## Symptom

The player, incredulous: Ju Fufu is very strong now that she has her P6, so why put Lighter and
Qingyi at the same level as her for a low-stunner account?

On a low-stunner roster, the stunner gap lists eight candidates:
Norma, Dialyn, Roxy, Ju Fufu, Nangong, Trigger, Lighter, Qingyi. The card shows the first five as
a flat list. All of them get the same verdict label (all Low or all Medium, depending on the
roster). Nothing on the page says Ju Fufu is a clearly better pull than Lighter or Qingyi.

## Reproduction

```bash
node pull-debug.js -o -u "Nicole,Anby,Billy,Ellen,Soukaku,Lycaon"
node pull-debug.js -o -u "Nicole,Anby,Billy,Zhu Yuan,Seth"
```

Both print `stunner … → Norma, Dialyn, Roxy, Ju Fufu, Nangong, Trigger, Lighter, Qingyi`.

## Diagnosis

The player half-misreads the page, but the fault is ours. Pull Recommendations is built on roster
gaps, not on unit strength. Any of these stunners fills the gap, and the card makes no claim about
which is better. A player reasonably reads "listed together" as "about equal".

**Owner ruling.** Cards keep answering gaps, but they must show relative strength inside each
gap, with the same operators as the tier-list [ladders](../../ux/ladders.md): `>>` much better,
`>` better, `~` / `=` about equal. That makes it clear the recommendation is for a gap, and that
the candidates within it are not interchangeable.

It may also be semantically correct to show a unit in **every** card whose gap it fills, each time
with its standing inside that gap. That reverses "a unit appears in exactly one card"
([cards and priority](../../recommendations/cards-and-priority.md)). It is the owner's stated
direction, not yet a decision; settle it when designing the fix.

Open for the fix: where a gap's ladder comes from. Candidates are: tier and fit, a measured team
gain, or the existing `ladders.json` rungs restricted to the gap's candidates.

**Test:** recommendations TEST 62, `KNOWN_RED` until fixed. On both rosters the stunner gap carries
a ladder string (`gap.ladder`, in ladder syntax) that puts Ju Fufu strictly above Lighter and
Qingyi (a `>` or `>>` between them). The field name is the test's proposal; rename it in the fix
if a better one emerges.

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

Every gap and every card with more than one unit carries a `ladder` string in ladder syntax, ordered by tier: same tier grouped, half a tier `>`, a tier or more `>>` [PULL-11]. The page shows it under the reasons. Showing a unit in every card it fits is not done. TEST 62 passes.
