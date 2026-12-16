---
id: PULL-024
title: Yuzuha never joins Norma / Severian unless FLEX is on, and the pull engine ignores FLEX
priority: high
area: pull
status: open
opened: 2026-12-14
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

Scorer (before and after Yuzuha's flex change):

```bash
node matchups.js -b Thrall -o -5 -u "Norma,Severian,Yuzuha,Caesar,Lucy,Nicole,Anby,Billy"
node matchups.js -b Thrall -o -5 -u "Norma,Severian,Yuzuha,Caesar,Lucy,Nicole,Anby,Billy" -f Yuzuha
```

The first lists no Yuzuha team. The second puts Norma / Severian / Yuzuha first at 490.1.

**Before the fix** (commit 8d54c32: `git archive 8d54c32 | tar -x -C <dir>`, then run from `<dir>`):

```bash
node pull-debug.js -o -12 -u "Nicole,Anby,Billy,Norma,Severian,Caesar,Lucy"
```

Attack Support suggests Sunna, Astra, Zhao. Yuzuha appears nowhere.

**Still reproduces today.** The pull engine treats Yuzuha as worth less than Caesar for attack:

```bash
node pull-debug.js -o -14 -u "Nicole,Anby,Billy,Norma,Severian,Caesar"
node pull-debug.js -o -14 -u "Nicole,Anby,Billy,Norma,Severian,Yuzuha"
node pull-debug.js -o -14 -u "Nicole,Anby,Billy,Norma,Severian"
```

| Roster | Attack Support card today | Wrong because |
|----|----|----|
| + Yuzuha | "You have no attack support"; `Cecilia > Sunna > Astra` | an owned Yuzuha counts for **nothing** |
| + Caesar | identical | Caesar is a pseudo-stunner, not a support; Yuzuha is not offered |

So the engine can neither count Yuzuha as attack coverage, nor rank her consistently as a
candidate, nor explain her place. TEST 63 passes only because it checks that she is a candidate
somewhere on the Caesar roster.

## Diagnosis

Yuzuha's `join` is `[anomaly, faction]`, so beside Norma and Severian her
[Additional Ability](../../concepts/additional-abilities-join.md) is off and the team is illegal.
Caesar's `join` includes `assist:defensive`, which both meet, so she is legal. That part is the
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

## Model (approved, built)

Yuzuha's flex 2 [PULL-09] and the faction-join fix [TEAM-01] are in. The rest is proposed. It
uses existing data only; no per-unit tier keys.

**Support slot.** Tagged `support` or `defense`, or an unconditional `pseudoRole: support`
(Remielle). A `pseudoRole: stun` unit is not a support (Caesar).

**Dedicated.** `archetypes.intended` covers the archetype and `avoid` does not.

**Alternate.** Neither intended nor avoided, legal for a carry of that archetype, and at least
one of its highest-weight buffs lands at full value there, by the scorer's archetype
efficiencies (ATK on rupture 0.33, on armorer 0.5). An element qualifier does not disqualify a
buff: Nicole's Ether buff counts. Legal means the pull engine's `serves` test (direct join, or
the intent-gated bridge below), not any legal trio. Rupture gets no alternate: the attack
supports' flagship ATK does not land, and Zhao's DMG does but she never serves a rupture carry
(no join, no rupture intent; Yidhari / Lucia / Zhao is a bridge she does not intend).

| | Dedicated | Alternate |
|----|----|----|
| Attack | Cecilia, Sunna, Astra, Zhao, Orphie | Yuzuha |
| Anomaly | Remielle, Yuzuha, Sunna, Zhao | Cecilia, Astra |
| Rupture | Lucia | none (Pan, A-rank) |
| Armorer | Robin | none |

Rina, Nicole, Soukaku, Lucy and Pan place the same way; rank sets their coverage level.
Nicole is an alternate for attack, anomaly and armorer (she avoids rupture).

**Sunna and anomaly** follow from legality. Her join is attack / faction, so she serves an
anomaly carry only on a legal team: beside Aria directly, or through an owned Nangong or
Cecilia. A unit serves a carry through an owned third when the three are legal and the unit's
`intended` covers the carry's archetype: Sunna serves Miyabi beside an owned Cecilia; Lighter,
who declares no intent, never serves Sunbringer.

**Coverage has four levels.** An owned support's level comes from rank, tier and fit with the
owned carries; the best owned support sets the archetype's level.

| Level | Who | Card |
|----|----|----|
| Full | Limited S-rank, dedicated, top-tier fit (Sunna for attack, Lucia for rupture) | no support card |
| Partial | Other S-ranks: a standard S dedicated (Rina), a weaker dedicated (Zhao), a limited alternate (Yuzuha on attack) | score drops, by less than one priority level |
| Stopgap | A-ranks, dedicated or alternate (Pan, Soukaku, Lucy) | score drops less than for partial |
| None | No support for the archetype, or only an avoider or a non-support (Caesar) | full score |

So Rina covers more than Pan does. A carry that wants a specific unit still gets its synergy line.

**Coverage is not recommendability.** A unit that is never recommended and never the basis of
a recommendation (Nicole as an initial unit, Harumasa, SAnby) still counts as the coverage it
gives. Nicole is always owned, so attack, anomaly and armorer are never below stopgap. Reasons
acknowledge her without naming her: "You have only A-rank anomaly supports".

**Candidates** are limited S-ranks better than the owned coverage: dedicated first, alternates
on a lower rung with a line ("Yuzuha works on attack teams, but Cecilia, Sunna and Astra are
built for them"). The existing never-pull rules still apply.

## Verification

Run each command and read the support card for the carry's archetype. "No card" means the
archetype is fully covered.

**The reported rosters**

```bash
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Norma,Severian,Yuzuha"
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Norma,Severian,Caesar"
```

* With Yuzuha: Attack Support raw 64, "Your best attack support is Yuzuha, who works on attack
  teams but isn't built for them"; ladder `Cecilia > Sunna > Astra`.
* With Caesar: raw 72, "You have only A-rank attack supports"; Caesar never named; ladder
  `Cecilia > Sunna > Astra > Yuzuha` with "Yuzuha works on attack teams, but Cecilia, Sunna and
  Astra are built for them".

**One roster per coverage level**

| Roster | Expected support card |
|----|----|
| `Severian,Sunna` | no Attack Support card (full) |
| `Sunbringer,Rina` | Armorer Support raw 64, "Rina, a standard S-rank" (partial) |
| `Yixuan,Pan Yinhu` | Rupture Support raw 72, "Pan Yinhu, an A-rank stopgap" (stopgap) |
| `Yixuan,Astra` | Rupture Support raw 80, "You have no rupture support"; Lucia only (none) |
| `Yixuan,Lucia` · `Miyabi,Yuzuha` · `Sunbringer,Robin` | no support card for that archetype (full) |

**Anomaly supports and Sunna's legality**

| Roster | Expected Anomaly Support card |
|----|----|
| `Miyabi` | raw 72; `Yuzuha > Astra`; "Astra works on anomaly teams, but Yuzuha is built for them"; no Sunna |
| `Miyabi,Nangong` | `Yuzuha > Sunna > Cecilia > Astra`; "Sunna and Cecilia support anomaly teams alongside your Nangong" |
| `Miyabi,Sunna` | raw 72; `Yuzuha > Cecilia > Astra`; "Cecilia supports anomaly teams alongside your Sunna" |
| `Miyabi,Cecilia,Lycaon` | raw 64, Cecilia "works on anomaly teams but isn't built for them"; `Yuzuha > Sunna`; "Sunna supports anomaly teams alongside your Cecilia" |
| `Aria` | `Sunna > Yuzuha > Cecilia > Astra`; "Sunna and Cecilia support anomaly teams alongside your Aria" |
| `Kafka` | `Yuzuha > Astra`; no Cecilia (Anby is the only stunner) |

**Bridges through a third unit**

| Roster | Expected stunner card |
|----|----|
| `Sunbringer,Rina` | ladder `[Norma, Roxy] > Trigger` |
| `Sunbringer,Caesar` | ladder `Roxy > Norma`; no Lighter |
| `Sunbringer,Claret` | Trigger listed only as "synergy with your Claret", never Sunbringer |

Every command is `node pull-debug.js -o -16 -u "Nicole,Anby,Billy,<roster>"`.

A TEST 70 row per cell pins the four levels for each archetype: the card's presence, the
wording that names the owned support's level, and the score order none > stopgap > partial where the levels exist,
with no card at full.

| | Full | Partial | Stopgap | None |
|----|----|----|----|----|
| Attack (Severian) | + Sunna | + Yuzuha; + Rina | alone (Nicole); + Lucy; + Caesar | impossible: Nicole |
| Anomaly (Miyabi) | + Yuzuha | + Rina; + Cecilia, Lycaon; + Zhao | alone (Nicole); + Soukaku; + Cecilia | impossible: Nicole |
| Rupture (Yixuan) | + Lucia | no unit exists | + Pan | alone; + Astra; + Zhao |
| Armorer (Sunbringer) | + Robin | + Rina | alone (Nicole) | impossible: Nicole |

The empty and impossible cells are facts about today's data and are asserted as such, so a new
unit that fills one shows up as a test to update. Stopgap rows also assert Nicole is not named.

Also pinned: Miyabi offered Yuzuha; Promeia / Velina `Remielle > Yuzuha`;
Sunna beside Aria, and beside Miyabi only with Nangong or Cecilia owned; no rupture
alternate; Lighter never for Sunbringer.

## Resolution

Fix in place; open until the owner verifies it.

Built as approved, with two changes found while building:

* The bridge was reworked with the owner: a third must be better than T2, and the offered unit
  or the third must be built for the archetype (Trigger / Sunbringer / Rina yes; Anby, Claret,
  Caesar as thirds no). Rows in TEST 70 pin each ruled team.
* An alternate support may use the intent bridge too, and the old "a support off its `intended`
  never serves" rule exempts alternates. Without both, Cecilia never serves Miyabi, even in
  Miyabi / Cecilia / Sunna.
* The Cecilia partial cell is `Miyabi + Cecilia + Lycaon`. With only the starters, no legal
  Miyabi / Cecilia team exists, so `Miyabi + Cecilia` alone is stopgap (Nicole).
