---
id: PULL-016
title: Community review — eight Pull Recommendations a player reads as wrong
priority: high
area: pull
status: open
opened: 2026-12-14
tags: [PULL-04, PULL-07, GAP-08, PULL-09, PULL-10, PULL-11]
related: [PULL-017-MEDIUM-velina-shown-as-synergy-with-severian-not-remielle.md, PULL-018-MEDIUM-lighter-offered-as-a-premium-fire-stunner-for-sunbringer.md, PULL-019-HIGH-ye-shunguang-carded-over-sigrid-and-severian-on-a-norma-roster.md, PULL-020-HIGH-nangong-offered-as-a-stunner-to-a-zhu-yuan-roster.md, PULL-021-HIGH-lucia-sunna-and-astra-listed-as-equals-for-a-yixuan-roster.md, PULL-022-MEDIUM-phoenix-over-velina-on-a-remielle-vivian-roster.md, PULL-023-MEDIUM-ju-fufu-listed-level-with-lighter-and-qingyi.md, PULL-024-HIGH-yuzuha-cannot-join-norma-severian.md, PULL-025-HIGH-caesar-hugo-and-yanagi-recommended-as-pulls.md, PULL-026-MEDIUM-stunner-card-says-dialyn-cannot-join-rupture.md]
---

## Symptom

A player reviewed Pull Recommendations and listed eight things that read as wrong to someone who
knows the meta. The engine has had little attention while the scorer was being fixed. Each
complaint is triaged in its own ticket, because they have different causes and different
priorities.

| # | Complaint | Ticket | Priority | State |
|---|----|----|----|----|
| 1 | Velina "has mechanical synergy with Severian", not with the owned Remielle | PULL-017 | medium | fix in place, awaiting owner verification |
| 2 | Lighter offered as a premium option for Sunbringer | PULL-018 | medium | fix in place, awaiting owner verification |
| 3 | Void hunters pushed over Sigrid and Severian, who match Ye Shunguang | PULL-019 | high | fix in place, awaiting owner verification |
| 4 | Nangong offered for "ether stunner coverage" | PULL-020 | high | fix in place, awaiting owner verification |
| 5 | Astra and Sunna offered for rupture in the same tier as Lucia; Pan never | PULL-021 | high | legality fixed; second-stunner question open |
| 6 | Phoenix ahead of Velina on a Remielle + Vivian account | PULL-022 | medium | fix in place, awaiting owner verification |
| 7 | Ju Fufu well below Lighter and Qingyi on a low-stunner account | PULL-023 | medium | fix in place, awaiting owner verification |
| 8 | Yuzuha ignored for attack; Caesar and Lucy favoured | PULL-024 | high | fix in place, awaiting owner verification |

Follow-ups PULL-025 (loss-pool, starter and low-tier pulls) and PULL-026 (one legality rule;
the Dialyn "can't join" wording) have fixes in place, awaiting owner verification.

## Reproduction

Each ticket has its own commands. Every roster includes the starters (Nicole, Anby, Billy). We
do not have the player's real roster, so each one is rebuilt from the complaint.

## Diagnosis

Three causes account for most of the list:

* **Two "you own none" branches skip every legality check.** With no limited stunner, or no
  limited support, the card lists every candidate by tier alone. That is how Nangong reaches a
  Zhu Yuan roster (PULL-020), and how Lucia (who avoids attack) and Sunna sit side by side
  on a Yixuan roster (PULL-021). Most new accounts hit these branches.
* **Fit counts element buffs but not generic damage.** Lighter's fire buff counts in full for
  Sunbringer, while Norma's damage buff counts for nothing (PULL-018). Severian's wind passive
  counts for any wind teammate, including an anomaly sub-DPS (PULL-017).
* **Titled units are sorted first, before tier.** A titled unit also gets its own Depth card
  (PULL-019).

PULL-022 is a codependency gap: Phoenix is capped for lacking Velina, but Velina is never offered.
PULL-023 is presentation: a card answers a gap but does not rank its candidates.

Follow-up from triage: PULL-025. The player implied Caesar was a pull or the basis of one. The
engine recommends T2-or-below, loss-pool and free units, and reasons on behalf of owned T2 units.

**Tests.** Recommendations TESTs 56–64, one per child ticket in order (PULL-017..025). None is `KNOWN_RED`. Each one is a new
`TEST n` with parts, not a split of an existing test.

**Open question for the owner:** PULL-021, a second stunner for rupture without Lucia.

## Resolution

-
