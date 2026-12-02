# Defensive Assists

Some bosses demand a minimum number of units that can defensive-assist. Falling short disqualifies
the team: a legality filter, not a scoring input.

## The rule

Every unit carries either `assist:defensive` or `assist:evasive`. A boss can set a minimum count of
defensive-assist units via `mechanics.assists`; any team below it is disqualified.

## Units that remove themselves from the rotation

`utility.rotations: "limited"` (Astra, Remielle, Robin) means the unit takes **itself** out of the
assist rotation (Robin's Off-Field Guard locks out her Defensive Assist).

An assist chain cycles through **every** unit in the rotation, which is why Typhon (3 required)
needs all three units defensive when nobody sits out. So the rule is about the rotation:

* **Rotation**: the team minus its limited units.
* **Required**: `min(boss assists, rotation size)`.
* **Counted**: defensive-assist units *in the rotation* (with the shared-field rule).

This lets an **evasive** limited unit like Astra play a defensive-assist boss: Koleda/Evelyn/Astra
on Typhon alternates Koleda and Evelyn, both defensive, and passes. It does nothing for a
**defensive** limited unit: Grace/Velina/Remielle fails Typhon, because any Grace–Velina chain
includes Grace's evasive assist. Two assists from a two-unit rotation need both defensive. A
rotation of one (Remielle + Robin + X) needs X defensive; the sat-out units are still swap targets.

| Team | Boss assists | Rotation | Required | Counted | Result |
|---|---|---|---|---|---|
| Koleda/Evelyn/Astra | 3 | Koleda, Evelyn | 2 | 2 | pass |
| Grace/Velina/Remielle | 3 | Grace, Velina | 2 | 1 | DQ |
| Grace/Velina/Astra | 2 | Grace, Velina | 2 | 1 | DQ |
| Remielle/Robin/Velina | 3 | Velina | 1 | 1 | pass |

## The Chain Parry Exception

`chainParry: true` cancels the sit-out: nobody leaves the rotation, the requirement stays at the
boss's number, and a limited defensive unit counts like any other. Girtablullu's mechanic needs two
genuinely off-field defensive assists at once, so sitting out does not reduce the need. See the
[boss object](../data-model/boss-object.md).

## A unit that keeps the whole chain: `"selfish"`

`utility.rotations: "selfish"` is the opposite of `"limited"`: the unit **takes every assist** in
the rotation. Only Sunbringer has it — three characters in one slot, who defensive-assists into
herself (Eldreda → Dracaene) ahead of her teammates. On a chain parry she brings in whichever two of
her three are not on field. See `[DEFA-02]`.

| Selfish unit's assist | Teammates | Result |
|---|---|---|
| Defensive (Sunbringer) | anything, both evasive included | every requirement met, chain parry included |
| Evasive (hypothetical) | anything, both defensive included | **zero** defensive assists |

## FYI: why assist types are tags, and Counter Assist is not

Defensive and evasive assist conceptually belong in `mechanics`. They sit in `tags` only because
Caesar's join rule ("joins any unit with a defensive assist") has to match them, and `join` only
matches tags.

[Counter Assist](counter-assist.md) is a different category: boss-facing (it neutralises a Control
Skill) and held alongside either assist type. It lives in `mechanics.counterAssist`.

## Code notes

### [DEFA-01] One rotation for requirement and count

`getDefensiveAssistRotation` builds the rotation once and derives the requirement, the reliable
count and the plain defensive count (for the extra-assist bonus) from it. Requirement and count must
describe the same rotation. Rejected: lowering the requirement by one per limited unit
(`R − satOut`), because it lets a sat-out **defensive** unit both drop the requirement and still
count, and under-asks a 2-assist boss whose two-unit chain hits both units.

The cyclic-chain model, the rotation-of-one case and the chainParry behaviour are owner rulings.
Grace/Remielle/Velina is non-viable on both of rankings TEST 90's element-neutral bosses, so that
test pins only the disqualification.

A synthetic `assists` above 3 is capped at the rotation size, so a 3-unit team can never be "two
short of 4". Mechanics TEST 37 pins "two short" with a bare team (0 of 2).

### [DEFA-02] A selfish unit's assist type decides the whole chain

`getDefensiveAssistRotation` checks for a `rotations: "selfish"` unit first. If there is one, the
rotation is irrelevant: `required` is `min(boss assists, team size)`, and both `defensive` and
`reliable` equal `required` when the selfish unit has a defensive assist, or 0 when it does not.
Chain parry changes nothing, because she supplies the parrying characters herself.

Teammates' assists never count beside her, in either direction, so a Sunbringer team earns no
extra-defensive-assist bonus from a defensive teammate (owner: she takes all the assists).
Mechanics TEST 58 pins both directions; rankings TEST 103 pins `Roxy/Sunbringer/Rina` on Kusarikku.
