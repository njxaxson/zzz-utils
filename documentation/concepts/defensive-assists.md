# Defensive Assists

Some bosses demand a minimum number of units that can defensive-assist. Falling short
disqualifies the team, so this is a legality filter rather than a scoring input.

## The rule

Every unit carries either `assist:defensive` or `assist:evasive`.

A boss can specify a minimum count of defensive-assist units via `mechanics.assists`. Any
team below that threshold is disqualified.

## Units that remove themselves from the rotation

`utility.rotations: "limited"` (Astra, Remielle, Robin) means the unit takes **itself** out of
the assist rotation. Robin's Off-Field Guard, for example, locks out her Defensive Assist.

An assist chain cycles through **every** unit in the rotation. That is why Typhon (3 required)
needs all three units defensive when nobody sits out. So the rule is about the rotation, not the
team:

* **Rotation**: the team minus its limited units.
* **Required**: `min(boss assists, rotation size)`. A chain can't demand more distinct units
  than the rotation holds.
* **Counted**: defensive-assist units *in the rotation* (with the shared-field rule).

The mechanic exists to let an **evasive** unit like Astra play against a defensive-assist boss.
Koleda/Evelyn/Astra on Typhon: Astra sits out, the chain alternates Koleda→Evelyn→Koleda, and
both are defensive, so it passes.

It does nothing for a **defensive** limited unit. Grace/Velina/Remielle fails Typhon: Remielle
sits out, and any chain between Grace and Velina includes Grace's evasive assist.

The alternation also means that **two** assists from a two-unit rotation need both units
defensive. Grace/Velina/Astra fails a 2-assist boss.

A rotation of one (Remielle + Robin + X) needs X defensive. The sat-out units still serve as
swap targets for X to chain off.

| Team | Boss assists | Rotation | Required | Counted | Result |
|---|---|---|---|---|---|
| Koleda/Evelyn/Astra | 3 | Koleda, Evelyn | 2 | 2 | pass |
| Grace/Velina/Remielle | 3 | Grace, Velina | 2 | 1 | DQ |
| Grace/Velina/Astra | 2 | Grace, Velina | 2 | 1 | DQ |
| Remielle/Robin/Velina | 3 | Velina | 1 | 1 | pass |

## The Chain Parry Exception

A boss can set `chainParry: true`, which cancels the sit-out: nobody leaves the rotation, so the
requirement stays at the boss's number and a limited defensive unit counts like any other. For
example, Girtablullu's mechanic needs two genuinely off-field defensive assists happening at
once, so a unit sitting out of the rotation does not help reduce the need for three defensive
assists.

See the [boss object](../data-model/boss-object.md) for where these fields live.

## FYI: why assist types are tags, and Counter Assist is not

Defensive and evasive assist conceptually belong in the `mechanics` block. They sit in `tags`
only because Caesar's join rule ("joins any unit with a defensive assist") has to match them, and
`join` only matches tags.

[Counter Assist](counter-assist.md) shares the name but is a different category. It faces the
boss (it neutralises a Control Skill), it is not an alternative to defensive or evasive, and a
unit can have it alongside either. So it lives in `mechanics.counterAssist`, never in `tags`.

## Code notes

### [DEFA-01] One rotation for requirement and count

`getDefensiveAssistRotation` builds the rotation once and derives the requirement, the reliable
count and the plain defensive count (for the extra-assist bonus) from it.

It replaced `getEffectiveAssists`, which lowered the requirement by one per limited unit
(`R − satOut`) while L1 counted defensive units across the whole team. The two halves described
different rotations, which caused two defects (SCORE-147):

* A sat-out **defensive** unit (Remielle, Robin) was removed from the requirement and still
  counted. Grace/Velina/Remielle passed Typhon.
* `R − satOut` under-asks whenever someone sits out and the boss asks for fewer than three.
  With Astra sitting out on a 2-assist boss, the requirement fell to 1, though the two-unit
  chain hits both units. With a three-unit team, `min(R, rotation)` and `R − satOut` agree only
  when R=3.

The cyclic-chain model, the rotation-of-one case and the chainParry behaviour are owner rulings
(2026-10-29). The fix made 482 (boss, team) rows non-viable: Remielle teams on Typhon and on
2-assist bosses, and Astra teams on 2-assist bosses. A further 113 Remielle rows on Typhon lost
some or all of the extra-assist bonus. Grace/Remielle/Velina is now non-viable on both of
TEST 90's element-neutral bosses, so that test's Grace rung was retired (owner ruling) and only
the disqualification is pinned.

A synthetic `assists` above 3 is capped at the rotation size, so a 3-unit team can never be
"two short of 4". Mechanics TEST 37's 2-of-4 lenient case was dropped for that reason. The same
test still pins "two short" with a bare team (0 of 2).
