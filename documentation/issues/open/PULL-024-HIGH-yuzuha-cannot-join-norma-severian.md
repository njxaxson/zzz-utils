---
id: PULL-024
title: Yuzuha never joins Norma / Severian unless FLEX is on, and the pull engine ignores FLEX
priority: high
area: pull
status: open
opened: 2026-12-14
closed: 2026-12-15
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

The player: "Why is Yuzuha ignored for attack teams, with Caesar and Lucy favoured over her?
She is meant for anomaly, but she is a better attack buffer than Caesar in some teams, because
Norma and Roxy deal a lot of damage and Yuzuha buffs them too. And in almost all cases Yuzuha >
Lucy."

The scorer agrees with the player when the team exists:

| Team (Thrall & Sobek) | Raw |
|----|----|
| Norma / Severian / Yuzuha | 490.1 |
| Norma / Severian / Caesar | 440.7 |
| Norma / Severian / Lucy | 415.7 |
| Roxy / Sigrid / Yuzuha | 483.7 |
| Roxy / Sigrid / Caesar | 413.1 |
| Roxy / Sigrid / Lucy | 410.5 |

By default, the Yuzuha rows are **never generated**. On a roster owning all six, the best Thrall
team is Norma / Severian / Nicole at 454.4. With Yuzuha marked FLEX, Norma / Severian / Yuzuha is
first. Pull Recommendations never offers Yuzuha to an attack roster, FLEX or not.

## Reproduction

```bash
node matchups.js -b Thrall -o -5 -u "Norma,Severian,Yuzuha,Caesar,Lucy,Nicole,Anby,Billy"
node matchups.js -b Thrall -o -5 -u "Norma,Severian,Yuzuha,Caesar,Lucy,Nicole,Anby,Billy" -f Yuzuha

node pull-debug.js -12 -u "Nicole,Anby,Billy,Norma,Severian,Caesar,Lucy"
```

The first lists no Yuzuha team. The second puts Norma / Severian / Yuzuha first at 490.1.

## Diagnosis

Yuzuha's `join` is `[anomaly, faction]`, so beside Norma and Severian her
[Additional Ability](../../concepts/additional-abilities-join.md) is off and the team is illegal.
Caesar's `join` includes `assist:defensive`, which both meet, so he is legal. That part is the
designed rule.

The designed escape is FLEX: a flex unit may join any pair that joins both ways, and Norma /
Severian is one. Yuzuha's `flex` weight is **1**, meaning "can be marked, but her kit suffers off
her usual teams" ([roster FLEX](../../ux/roster-flex.md)). So she is off unless the player turns
her on. The player is telling us her kit does *not* suffer much there.

Two gaps remain:

* **The pull engine never reads FLEX.** Its legality check [PULL-07] uses `isValidTeam` with no
  flex units, so Yuzuha is never an attack-support candidate.
* **The scorer never reads FLEX either.** A flexed Yuzuha is scored *with* her Additional
  Ability, so 490.1 may be generous. That is a known, documented limit, not new.

**Owner ruling.**

* **Yuzuha is flex 2. Her weight of 1 is a data bug.** She pairs with attack teams, and no
  attacker cares about losing her anomaly buildup buff.
* **The pull engine treats units of flex weight 2 or more as joinable.** Such a unit can take the
  third slot beside any pair that joins both ways. This is for the pull engine's legality only.
  The scorer's default roster still pre-selects only weight 3, so default boss boards do not move.

Changing `units.json` trips the calibration fingerprint. Regenerate, and confirm only
`engineFingerprint` and `generated` change, since the scorer does not read `flex`.

**Test:** recommendations TEST 63, `KNOWN_RED` until fixed. (a) Data: Yuzuha's flex weight is 2.
(b) With a flex-2 Yuzuha, she is an attack-support candidate for a Norma / Severian / Caesar /
Lucy roster. (c) With a flex-1 copy she is not (passes today, a guard), so the change must come
from the flex weight, not from editing her `join`.

## Resolution

Fix in place; open until the owner verifies it.

Yuzuha's `flex` is 2. The pull engine's legality treats a flex 2+ unit as a legal third beside any pair that joins both ways, and as one of a pair with a legal third (`isLegalTrio`, [PULL-09]). TEST 63 passes, with (c) confirming a flex-1 Yuzuha is still not offered.
