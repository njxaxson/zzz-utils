# Counter Assist

A Counter Assist fires when the on-field character, or the assister, is about to be hit by certain
enemy **Control Skills**. It starts a clash; if it succeeds, the control skill is neutralised and
reduced to a simple quicktime event.

It is **not** a third kind of defensive or evasive assist. Those describe how a unit answers an
ordinary attack, and every unit has exactly one. A Counter Assist is boss-facing and sits alongside
either. See the FYI in [defensive assists](defensive-assists.md).

## Who has it

| Source | Units |
|----|----|
| Role default | Every armorer |
| Declared | `mechanics.counterAssist: true`: Robin, Caesar, Seth |

The developers have signalled that Counter Assist will eventually reach every defense agent. When
that lands, add `defense` to the role default list rather than declaring the flag per unit.
`mechanics.counterAssist: false` opts a unit out of its role default.

## Scoring

Value rises with the boss's `mechanics.control`, the number of control skills in the fight (see the
[boss object](../data-model/boss-object.md)). The bonus is `control × CONTROL_QUICKTIME × falloff`,
per counter-assister. The falloff is steep (`[1, 0.25, 0]`) because one interceptor covers the
fight. Every counter-assister earns the same value, so order does not matter.

**Bonus only.** A team without a counter-assister is never penalised.

## Code notes

### [CTR-01] `CONTROL_QUICKTIME` is 17, just above the rest of its family

A control skill locks the player out of everything but dodge/parry/assist and arrives without the
usual telegraph. Intercepting it is a real part of a good clear, so it is priced just above the
rest of `BOSS_WEAK` (4–16: `STUN_BONUS` 15, `FREEZE_BONUS` 15, `CD_DEBUFF` 16). A boss with
`control: 2` (Vesper) pays it twice.

**Do not ratchet this constant** if a later change drops a counter-assister under a label boundary.
The value was chosen against a claim about control skills, not to clear a threshold. Low armorer
ceilings come from the support-feeding gap (Rina into Claret contributes far less than Lucia into
Yixuan, though Claret's own data says Rina is her best partner); fix that gap instead.

### [CTR-02] Counter Assist is a role default plus an explicit override

`hasCounterAssist` reads `mechanics.counterAssist` first and falls back to
`COUNTER_ASSIST_ROLES`, the same explicit-then-role shape as `isOnField`. Armorers are on the list
because every armorer has one.

It lives in `mechanics` rather than `tags` because it is not an assist *type*: defensive and
evasive are tags only so that Caesar's `join` can match them.
