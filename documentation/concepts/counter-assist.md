# Counter Assist

A Counter Assist is an assist that fires when the on-field character, or the assister, is about
to be hit by certain enemy **Control Skills**. It starts a clash. If the clash succeeds, the
control skill is neutralised and reduced to a simple quicktime event.

It is **not** a third kind of defensive or evasive assist. Those two describe how a unit answers
an ordinary attack, and every unit has exactly one of them. A Counter Assist is boss-facing and
sits alongside either one. See the FYI in [defensive assists](defensive-assists.md).

## Who has it

| Source | Units |
|----|----|
| Role default | Every armorer |
| Declared | `mechanics.counterAssist: true`: Robin (3.4). Caesar and Seth are expected to get it at 3.4 launch |

The developers have signalled that Counter Assist will eventually reach every defense agent, a
few at a time. When that lands, add `defense` to the role default list rather than declaring the
flag on each unit. `mechanics.counterAssist: false` opts a unit out of its role default.

## Scoring

A Counter Assist's value rises with the boss's `mechanics.control`, the number of control skills
in the fight. See the [boss object](../data-model/boss-object.md). The bonus is
`control × CONTROL_QUICKTIME × falloff`, paid per counter-assister. The falloff is steep
(`[1, 0.25, 0]`) because one interceptor already covers the fight. Every counter-assister earns
the same value, so the team total does not depend on order.

**Bonus only.** A team without a counter-assister is never penalised for it.

## Code notes

### [CTR-01] `CONTROL_QUICKTIME` is 17, just above the rest of its family

Formerly `[ARM-02]`, written when only armorers had a Counter Assist.

A control skill locks the player out of everything but dodge/parry/assist and arrives without the
usual telegraph. A Counter Assist intercepts it and reduces it to a quicktime event, which is a
real part of a good clear. At `10` it was worth about 2% of a ~450 raw score, which did not match
that claim. The rest of `BOSS_WEAK` sits at 4-16 (`STUN_BONUS` 15, `FREEZE_BONUS` 15,
`CD_DEBUFF` 16).

When it moved from 10 to 17, six bosses declared `control`, and `vesper` declared **2**, so the
bonus was paid twice there:

| boss | control | shill |
|----|----|----|
| vesper | 2 | anomaly |
| nightmare, sweeper, horizon, aberrant, kusa | 1 | attack / anomaly / anomaly / anomaly / armorer |

Measured at the time: 685 team-boss rows moved, all upward, every one containing Claret, confined
to `sweeper`, `kusa`, `vesper` and `nightmare`. Horizon and Aberrant had no viable Claret team at
all (Aberrant is `anti: [armorer]`). Claret took #1 on none of them except Kusarikku, which shills
her archetype and names her in `favored`.

**Do not ratchet this constant again** if a later change drops a counter-assister back under a
label boundary. The value was chosen against a real claim about control skills, not to clear a
threshold. The underlying reason armorer ceilings are low is the support-feeding gap: Rina into
Claret contributes 28.8 where Lucia into Yixuan contributes 81.0, on a unit whose own data says she
wants crit rate and defense and that Rina is her best partner. That gap is the fix when it next
matters.

### [CTR-02] Counter Assist is a role default plus an explicit override

`hasCounterAssist` reads `mechanics.counterAssist` first and falls back to
`COUNTER_ASSIST_ROLES`, the same explicit-then-role shape as `isOnField`. Armorers are on the list
because every armorer has had one since the class launched.

It lives in `mechanics` rather than `tags` because it is not an assist *type*: defensive and
evasive are tags only so that Caesar's `join` can match them.
