---
id: PULL-019
title: Ye Shunguang gets her own card over Sigrid and Severian, who out-team her on a Norma roster
priority: high
area: pull
status: tentatively-resolved
opened: 2026-12-14
tags: [GAP-08]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

The player: "Why does this recommend void hunters (besides Remielle) so aggressively, when
Sigrid and Severian match Ye Shunguang in power?"

On a roster with Norma, Caesar and Lucy, Ye Shunguang gets her own Medium card. Sigrid and
Severian share the generic "Attack DPS" card. On almost every roster, titled units also sort
first in any list they appear in. In "Rupture DPS", Yixuan leads Starlight Billy and Yidhari,
though all three are T0.5.

The scorer disagrees. Best team each carry makes on this roster:

| Added carry | Best team | Score | With Sunna also owned | Score |
|----|----|----|----|----|
| Ye Shunguang | Norma / YSG / Caesar | 354.8 | YSG / Nicole / Sunna | 486.7 |
| Sigrid | Norma / Sigrid / Nicole | 510.1 | Norma / Sigrid / Sunna | 560.5 |
| Severian | Norma / Severian / Nicole | 529.0 | Norma / Severian / Sunna | 579.4 |

## Reproduction

```bash
node pull-debug.js -10 -o -u "Nicole,Anby,Billy,Norma,Caesar,Lucy"
node compositions.js -N 1 -o -u "Nicole,Anby,Billy,Norma,Caesar,Lucy,Ye Shunguang"
```

The first prints `#5 [MED] Ye Shunguang` and `#6 [MED] Attack DPS … Sigrid T0, Severian T0.5`.
Swap the last name in the second command for Sigrid or Severian to get the other rows.

## Diagnosis

Two rules favour titled units without checking team value.

* `sortCandidates` sorts by "titled" before tier and fit. Every card built with it puts void
  hunters first.
* The Depth gap's titled-T0 bypass [GAP-08] gives a titled T0 carry a "would unlock entirely new
  team compositions" card, whatever the roster can actually field around her. Ye Shunguang
  needs Sunna or Zhao to work, and this roster has neither.

Remielle is the case the player agrees with. She changes what anomaly teams can do. The rule
was written for her kind of unit, and the "title" tag stands in for that.

**Owner ruling.** Sigrid and Severian are not quite at Ye Shunguang's level, but their damage
potential is roughly the same. The engine is there to fill gaps in an account, and for this gap
"any of the above" is the correct recommendation. Over-advocating Ye Shunguang is wrong, all the
more because she depends heavily on specific teammates (Sunna or Zhao). So on this roster:

* she shares the attack card with Sigrid and Severian, with no card of her own;
* she is not listed first, or rated higher, just because she is titled.

Still open for the fix: whether the titled-T0 Depth bypass survives in some form, for example
only when her codependent partners are owned. Remielle keeps her own route through the
[partner ladder](../../recommendations/partner-ladder.md); this ruling does not touch her.

**Test:** recommendations TEST 58, `KNOWN_RED` for part (c) only. (a) Removing the title tag from every
unit but Remielle leaves every non-Depth list in the same order. (b) Sigrid and Severian are not
rated below Ye Shunguang (passes today, a guard). (c) The card holding Ye Shunguang also offers
Sigrid and Severian.

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

Owner walk: every banner T0 sits on one Top-Tier Banner Agent card. Element stunner gaps
("no limited Ether stunner") are removed: stunners are chosen by archetype. Pinned by TEST 57
and TEST 70 (PULL-019 walk rows, and a check every row runs).

Partly fixed. `sortCandidates` no longer sorts titled units first [PULL-09]; (a) and (b) pass.

(c) is fixed by keeping every unit on its gap's card with its own verdict and note [PULL-02]; the
card ranks as its best unit. The titled-T0 Depth bypass now fires only for a unit on a current or
upcoming banner [GAP-08]; off-banner, Ye Shunguang competes in her ordinary coverage gaps. No
partner card is offered for her while she is unowned [PULL-10]. TEST 58 passes in full and is out
of `KNOWN_RED`.
