---
id: PULL-022
title: Phoenix is recommended on a Remielle + Vivian roster, and Velina, whom she needs, is not
priority: medium
area: pull
status: tentatively-resolved
opened: 2026-12-14
closed: 2026-12-15
tags: [CODEP-03, CODEP-04]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md, PULL-014-LOW-velina-and-vivian-hidden-beside-a-t1-partner-off-banner.md]
---

## Symptom

The player: "For an account with Remielle and Vivian, recommending Phoenix before Velina...?"

On a roster that owns Remielle and Vivian, Phoenix gets a Low card: "no primary anomaly DPS to
lead your teams", with the note "Reaches full potential with Velina". Velina herself is in **no
gap at all**, and her verdict is "No".

That is backwards. Phoenix gets almost nothing without Velina. A player would never be told to
pull Phoenix to build Phoenix / Vivian / Remielle; with that base it is a stopgap at best. So
the card tells you to pull a unit and, in small print, that she needs a second pull the page
never recommends.

## Reproduction

```bash
node pull-debug.js -o -u "Nicole,Anby,Billy,Remielle,Vivian"
```

Prints `#7 [LOW] Phoenix … ⚠ Reaches full potential with Velina [Velina]`. No gap lists Velina.

## Diagnosis

Phoenix declares her partners as a ceiling [CODEP-03] [CODEP-04]: Velina + Remielle uncapped,
Velina alone Medium, Remielle alone Low, neither never (recommendations TEST 53, owner-approved).
This roster has Remielle, so Phoenix is capped at Low, correctly.

The fault is that the ceiling only caps Phoenix. Nothing turns the missing partner into a
recommendation. Velina reaches a card only through the anomaly sub-DPS and reaction-partner gaps.
Both need an anomaly carry first, and this roster has none: Vivian and Remielle are sub-DPS.

**Owner ruling.** Vivian is never a primary carry; that stays. The engine should not really
recommend Phoenix without Velina. If it does, it must also recommend Velina, and Phoenix's
recommendation cannot outrank her.

Note for the fix: the scorer puts Phoenix / Remielle / Vivian at 626.0. That number is not the
reason for the card (the pull engine never scores teams), so it is out of scope here.

**Test:** recommendations TEST 61, `KNOWN_RED` until fixed. (a) On this roster, if Phoenix has a
verdict, Velina's is at least as high. (b) For every recommended card whose dependency note names
missing partners, at least one of them is recommended too (Ye Shunguang's Sunna and Zhao already
are).

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

A capped or dropped codependent now brings a `partner-<id>` gap listing the partners it lacks, at its own gap score [PULL-10]. On Remielle + Vivian, "Partner for Phoenix: Velina" sits above Phoenix's Low card. TEST 61 passes: (a) Velina at least as high as Phoenix; (b) every dependency note on a card has a recommended provider (YSG's partner gap also names Sunna and Zhao).
