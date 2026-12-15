---
id: PULL-016
title: Community review — eight Pull Recommendations a player reads as wrong
priority: high
area: pull
status: open
opened: 2026-12-14
tags: [PULL-04, PULL-07, GAP-08]
related: [PULL-017-MEDIUM-velina-shown-as-synergy-with-severian-not-remielle.md, PULL-018-MEDIUM-lighter-offered-as-a-premium-fire-stunner-for-sunbringer.md, PULL-019-HIGH-ye-shunguang-carded-over-sigrid-and-severian-on-a-norma-roster.md, PULL-020-HIGH-nangong-offered-as-a-stunner-to-a-zhu-yuan-roster.md, PULL-021-HIGH-lucia-sunna-and-astra-listed-as-equals-for-a-yixuan-roster.md, PULL-022-MEDIUM-phoenix-over-velina-on-a-remielle-vivian-roster.md, PULL-023-MEDIUM-ju-fufu-listed-level-with-lighter-and-qingyi.md, PULL-024-HIGH-yuzuha-cannot-join-norma-severian.md, PULL-025-HIGH-caesar-hugo-and-yanagi-recommended-as-pulls.md]
---

## Symptom

A player reviewed Pull Recommendations and listed eight things that read as wrong to someone who
knows the meta. The engine has had little attention while the scorer was being fixed. Each
complaint is triaged in its own ticket, because they have different causes and different
priorities.

| # | Complaint | Ticket | Reproduced | Priority |
|---|----|----|----|----|
| 1 | Velina "has mechanical synergy with Severian", not with the owned Remielle | PULL-017 | yes | medium |
| 2 | Lighter offered as a premium option for Sunbringer | PULL-018 | yes | medium |
| 3 | Void hunters pushed over Sigrid and Severian, who match Ye Shunguang | PULL-019 | yes | high |
| 4 | Nangong offered for "ether stunner coverage" | PULL-020 | yes, and wider | high |
| 5 | Astra and Sunna offered for rupture in the same tier as Lucia; Pan never | PULL-021 | yes | high |
| 6 | Phoenix ahead of Velina on a Remielle + Vivian account | PULL-022 | yes; Phoenix's partner ceiling never recommends Velina | medium |
| 7 | Ju Fufu well below Lighter and Qingyi on a low-stunner account | PULL-023 | yes; cards show no relative strength within a gap | medium |
| 8 | Yuzuha ignored for attack; Caesar and Lucy favoured | PULL-024 | yes; Yuzuha is flex 1, and the pull engine ignores flex | high |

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

Side finding, not in the review: on a Yixuan + Dialyn roster the stunner card says "Dialyn
can't join your rupture teams". Dialyn joins rupture. The real reason is that no owned third
agent fits (Nicole avoids rupture, Billy is an attack carry). The wording blames the wrong unit.

**Tests.** Recommendations TESTs 56–64, one per child ticket in order (PULL-017..025), all `KNOWN_RED` until fixed. Each one is a new
`TEST n` with parts, not a split of an existing test.

**Owner rulings** are recorded in PULL-019, 022, 023 and 024. Open questions remain in PULL-017,
018, 020 and 021.

## Resolution

-
