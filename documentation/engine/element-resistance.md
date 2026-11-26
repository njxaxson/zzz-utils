# Element Resistance and Role

A boss that resists your carry's element ends the run. A boss that resists your support's
element barely matters. This page is about where the line sits, and it is narrower than you
would guess.

## The rules

**Pure support and defense units are not disqualified** by element resistance. They contribute
buffs and utility, not damage. Defense units keep a small on-element bonus, since they do deal
a little damage; support units get nothing either way.

**Any support or defense unit with meaningful `damage` still takes a damage-proportional
penalty** when resisted.

**Standard sub-DPS units are disqualified when resisted**, like any carry. Only pseudo-supports
bypass it.

## The narrow check

The disqualification reads a dedicated `isDamageDealer` test — a primary carry role *or* a
sub-DPS pseudo-role — and that test is used by the resistance disqualification and nothing else.

It matters that the general DPS-role list does **not** absorb `subdps`: ultimate provision is
limited to one primary carry, and widening that list would break it. See
[the two-channel model](ultimates-two-channel.md).

### The Norma case

Norma is tagged `stun` with an active `subdps` pseudo-role. Before the narrow check existed she
survived a fire-resistant boss on nothing but the flat stunner penalty, and kept appearing in
Yixuan's rankings on Miasmic Fiend.

A **pure** stunner keeps that flat penalty and stays viable — her job is the window, and a
resisted element does not take that away.

So on a fire-resistant boss:

| Unit | Outcome | Why |
|----|----|----|
| Norma | Disqualified | Stun tag, but an active sub-DPS pseudo-role |
| Koleda, Ju Fufu | Merely penalised | Pure stunners |
| Orphie | Untouched | Fire, sub-DPS pseudo-role, but playing support |

## Lenient mode

For players with limited rosters. Violations that would remove a team from the ranking become
costs where the engine can price them, so teams stay in the ranking and relative quality remains
visible.

| Strict | Lenient |
|----|----|
| Stun-shill boss, no stunner and no stunless carry: disqualified | Kept, at a flat -8 [LEN-01] |
| Fewer reliable defensive assists than the boss requires: disqualified | One short is allowed: 2 of 3, 1 of 2, 0 of 1 [LEN-02] |
| A DPS the boss resists, or is anti-typed against: disqualified | Kept, at -40 per such DPS [LEN-03] |
| `synergy.avoid` (unit) disqualification | A heavy penalty |
| L2 low-tier penalties | Shrunk |
| Off-element DPS | No charge: only a weakness match moves the element factor [LEN-05] |
| **L1 disqualifications** (illegal join with no valid pair, no DPS, triple DPS, two or more assists short) | **Still disqualified** |

The base score also starts higher in lenient mode (250 against 175), so a lenient score is not
comparable with a strict one.

The Deadly Assault page also uses lenient scoring for a **pinned** team that strict scoring cannot
place, so a player's own plan is answered rather than refused. A pinned team lenient mode still
cannot score is shown as Abysmal; see [bucketing/deadly-assault](../bucketing/deadly-assault.md#custom-plans-pins).

## Code notes

### [LEN-01] Why lenient mode keeps a stunnerless team on a stun-shill boss

A stun-shill boss only takes real damage inside stun windows, so strict mode treats a stunner (or
a stunless carry) as a hard requirement. That is the right call for ranking a roster, and
rankings TESTs 50 and 75 pin it.

Lenient mode exists to keep teams in play, and this requirement is not a verdict on whether the
team can clear. `Yixuan / Pan Yinhu / Lucia` has no stunner and clears Thrall in the real game: a
tier-0 rupture carry with a double-rupture support does not need a window. Lenient therefore keeps
the team and charges a flat `LENIENT_MISSING_SHILL_PENALTY` of -8, on top of the credit it
forgoes. The owner set -8 after the figure was measured: -30 and -60 each moved that team down a
band, and with no penalty it scored Great, beneath the same carry given a stunner.

### [LEN-02] Why lenient mode allows one missing defensive assist

Assists are a count the boss demands, and a roster one short of it is usually still playable: the
player parries or dodges the gap by hand. Lenient mode therefore lowers the bar by exactly one
(`max(0, required - 1)`), so a boss declaring 3 accepts a team with 2, a boss declaring 2 accepts
1, and a boss declaring 1 accepts none. Two short is still disqualified. No score penalty is
applied. Strict mode is unchanged. Pinned by test-mechanics TEST 37.

### [LEN-03] Why lenient mode prices a resisted or anti-typed DPS instead of disqualifying it

Strict mode drops a team whose DPS is anti-typed for the boss (an anomaly DPS on Wandering Hunter)
or whose element the boss resists (Ye Shunguang against a physical-resistant boss). That is the
right default for ranking a roster, but neither is a guaranteed fail in the real game: Miyabi
clears Hunter on weakness and her damage ceiling, Yanagi and Rina clear it by stacking up to 75%
penetration past Hunter's defense (as rupture teams do), and Ye Shunguang clears physical-resistant
bosses outright.

Lenient mode therefore charges `LENIENT_BLOCKED_DPS_PENALTY` (-40) per offending DPS and keeps the
team. The penalty is applied before the teamwork multiplier, as every L1 term is, and counts a
DPS once per rule it breaks, so a unit both anti-typed and resisted pays twice. Strict mode is
unchanged. Pinned by test-mechanics TEST 38.

### [LEN-04] Why a lenient result is never labelled better than OK

Lenient scoring keeps a team in play by relaxing a rule (a resisted carry, a missing stunner, an
assist short), so its number says "the least bad available", not "recommended". Left alone, a
lenient score can still land in Great or Excellent because the base score starts higher (250
against 175) and the penalties are modest: a Miyabi team on Wandering Hunter could read
Excellent. `getStrengthRating` therefore takes `lenient` and holds the label at **OK**: a score
already at or below OK keeps its label, and Abysmal (unscorable) still outranks the cap. Every
page that shows a strength label passes the flag (Deadly Assault, Agent Teams, Team
Recommendations); the label keeps its `*`. The number itself is untouched, so sorting and
allocation are unaffected. Pinned by test-mechanics TEST 39.

### [ELEM-01] The element matchup is one factor per team

Whether the team's damage dealers match the boss is a matchup decision, so it is priced once, in
one place: a factor on the team's score, `teamElementFactor` (owner, 2026-11-19, SCORE-162).

| Unit | On-element | Merely not weak | Resisted |
|----|----|----|----|
| primary carry (several carries average) | `+k` | `-k` | disqualified, as before |
| native sub-DPS (Cissia beside Seed, Velina) | `+k/2` | 0 | `-k/2` |
| pseudo-DPS (Nangong) or borrowed lumen element (Remielle) | `+k/4` | 0 | `-k/4` |

`k` is `ELEMENT_MATCH_RATE` (0.08; was 0.12 until 2026-11-25, see below); sub-DPS together move the factor by at most `k/2`. Stunners are
not counted: their own L3 on-element bonus covers them, and counting Roxy as a sub-DPS lifted her
lines about 6% and broke the Thrall ladders. The factor multiplies everything except L3, whose other
terms (a resisted stunner's -80, a stunner's +15) are already absolute.

**Why proportional.** It replaced three charges sized separately: a per-unit L3 bonus (28 / 17),
a flat L3 penalty (45 on one weakness, 30 on two, halved for a titled carry) and an L4 multiplier
(x1.15 / x0.85 / x1.3). Calibration is a per-archetype multiplier on raw, so flat charges landed
unevenly: on single-weakness bosses the on/off swing for top teams was 110 calibrated for anomaly
and 60 for rupture. A proportional factor lands the same share for every archetype.

**Why 0.08 (2026-11-25).** Owner rule: in ZZZ, being on-archetype matters more than being on-weakness
(though a resisted element is worse than a resisted archetype). 0.12 was fitted when an archetype
match was worth a flat +8, so element was the only matchup lever and carried boss preference that
now belongs to the shill factor [SHILL-02]. At 0.12 an off-element carry on its own +2 boss
(×0.88 × 1.07) lost to an unrated on-element one (×1.12) by about 19%, roughly 4:1 element over
archetype. 0.08, with +2 at 10% and the half waiver [SHILL-03], restores the owner's ordering:
at equal tier, on-archetype beats on-weakness. Fitted with the shill sweep, judged in bands. The
original reasoning below is kept for the tier-spread rule it encodes.

**Why 0.12 (historical).** Owner rule: among the upper tiers an on-element team can beat an off-element team about
a tier stronger, and no T2.5 beats a T0. From neutral-boss best lines and different-element pairs
only, the window is about 0.10 (Banyue on beats Yixuan off) to 0.13 (on-element Hugo stays under
off-element Sunbringer). Sizing on same-element pairs (Pyrois and Yixuan, Hugo and Sigrid) is
meaningless; it happened once.

**Why sub-DPS are not averaged with the carry.** An average cannot tell Seed and Cissia both hitting
the weakness from SAnby hitting it while Orphie's fire is resisted (rankings TEST 19). A flat half
for every sub-DPS over-pays pseudo-DPS and borrowed elements: Nangong's ether and Remielle's
mutated ice moved Remielle off Promeia/Velina in bucketing TEST 2. Pinned by mechanics TESTs 41 and 57.

### [ELEM-02] On a wind-weak boss, an anomaly carry beside wind anomaly is not off-element

Wind anomaly does its damage through vortexes, and a vortex needs a non-wind anomaly partner whose
element sets how hard it hits. So on any wind-weak boss, a team with a wind anomaly unit (Velina)
does not charge its anomaly carry for being off-element: Phoenix, Aria, Promeia and the rest count as
neutral beside her, not as a bonus. A carry that is on-element anyway keeps its credit (Yanagi beside
Velina on electric/wind Typhon). Owner, 2026-11-22: without it Girtablullu, weak to wind only, had no
Excellent team at all. Pinned by mechanics TEST 57 (g)-(i).

An off-element anomaly *sub-DPS* beside an on-element carry needs no rule: an off-element sub-DPS is
never charged unless its element is resisted [ELEM-01].

### [LEN-05] Lenient mode never charges for element

A lenient result is already the least bad available, so being off-element costs nothing there. A
weakness match still lifts the factor; a resisted DPS keeps its `[LEN-03]` cost.
