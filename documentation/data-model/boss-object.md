# The Boss Object

Read from `app/public/data/bosses.json`. A boss is mostly a set of filters and modifiers
applied to a team that has already been scored on its own merits.

## Shape

```json
{
  "id": "vesper", "name": "Discordant Solo", "shortName": "Discordant Solo",
  "image": "./assets/bosses/solo.webp",
  "released": 2.6,
  "favored": ["Aria", "Sunna", "Nangong"],
  "available": true,
  "mechanics": {
    "weaknesses": ["ether", "wind"], "resistances": ["ice", "fire"],
    "shill": "anomaly", "anti": ["rupture"], "assists": 2,
    "weak": ["veils"], "anomaly:state": "wind",
    "freezable": true, "chainParry": false, "shillIntensity": 2,
    "control": 2,
    "debuffs": { "cd": 2, "daze": 2 }
  },
  "variations": { "raging": { "enabled": false, "mechanics": { "anti": null } } }
}
```

Note that `favored` and `released` are top-level, **not** inside `mechanics`.

## Top-level fields

| Field | Notes |
|----|----|
| `released` | Patch version when the boss was introduced (e.g., 1.0, 2.6, 3.1) |
| `favored` | Array of unit IDs that gain a bonus on this boss |
| `available` | If false, the boss is unreleased and hidden from the UI |

## `shill` — the role this boss prefers

The rule differs by role type, and the difference matters a lot.

**A DPS shill is a bonus with no penalty for mismatching.** Teams compete on merit.

**A non-DPS shill — in practice, stun — is a hard requirement.** No stunner, no score.

The requirement exists because a stun-shill boss gives you few damage openings. You stun it,
and the stun multiplier lets you dump a burst into that window. Without a stunner you cannot
open windows reliably, so your damage never lands.

**A stunless carry is exempt.** It holds the stun multiplier permanently and bursts without
needing a window at all, so it satisfies the shill by itself. It also earns *more* than a
stunner team does, because it keeps the slot — see [stunless](../archetypes/stunless.md).

The exemption is stun-specific and requires an actual stunless **DPS**. Every other stunnerless
team is still disqualified.

## The rest of `mechanics`

| Field | Effect |
|----|----|
| `weaknesses` / `resistances` | Element match bonus; a resisted carry is disqualified. See [element resistance and role](../engine/element-resistance.md) |
| `anti` | Carry archetypes disqualified outright |
| `weak` | Array of mechanic weaknesses — `disorders`, `veils`, `stun`, `abloom`, `luminize`, `cd`. A boss can have several |
| `assists` | Minimum defensive-assist count. See [defensive assists](../concepts/defensive-assists.md) |
| `anomaly:state` | The boss permanently carries this element's anomaly. See [anomaly reactions](../concepts/anomaly-reactions.md) |
| `freezable` | Ice anomaly agents get a large bonus; pseudo-anomaly agents get half |
| `chainParry` | Blocks the limited-rotation reduction to the assist requirement |
| `debuffs.cd` | Penalises crit-damage-scaling carries when the debuff exceeds the team's CD supply |
| `debuffs.daze` | Slows daze accumulation |
| `debuffs.buildup` | Slows anomaly buildup. Charges proccing anomaly carries and cuts proc surpluses, offset by teammates' `buffs.buildup`. See `[WEAK-03]` |
| `control` | Number of control skills over the fight |
| `shillIntensity` | Multiplies the `favored` bonus. See below |

### `debuffs.daze`

Penalises attack, rupture and armorer carries in proportion to the shortfall. Anomaly carries
are exempt, being less window-dependent.

Unlike an `anti` entry, this is **fully mitigable** — bring a high-daze stunner and it goes
away.

### `weak: cd`

Weak to crit damage: every damage dealer earns a bonus scaled by its crit exposure — 1.0 for an
attacker or rupture carry, `scaling.cd / 2` for a declarer (Miyabi 1.5), 0.3 for anomaly, 0 for
an armorer, less for a stunner and for any sub-DPS. Teammates' `buffs.cd` are not amplified.
Bonus only. See `[WEAK-02]`.

### `control`

A control skill locks the player out of everything except dodging, parrying and assisting, and
lands without the telegraph players normally react to. Timing it correctly is a large part of a
good clear.

A [Counter Assist](../concepts/counter-assist.md) intercepts a control skill and reduces it to
a simple quicktime event, so a counter-assister's value rises with this count. Every armorer has
one by default, and other units declare `mechanics.counterAssist`. The bonus scales with `control`
per counter-assister, with a steep falloff — the second gets 25%, the third nothing — since one
interceptor already covers the fight.

**Bonus only.** A team without a counter-assister is never penalised for it.

### Element weaknesses understand variants

A weakness may name an element (`ice`) or a specific variant (`ice:frost`). A variant is its own
anomaly gauge, so a boss can be built to punish one of two same-element agents:

| boss weakness | Miyabi (`ice:frost`) | Promeia (plain `ice`) |
|----|----|----|
| `ice` | full | full |
| `ice:frost` | full **+ variant premium** | **half** |

Half rather than nothing, because a boss weak to frost in particular is still not indifferent to
ordinary ice. This is what lets Sacrifice Bringer favour Miyabi through a mechanic — see
`[WEAK-01]`.

### `shillIntensity` — a working field, deliberately kept

`shillIntensity` multiplies the flat `favored` bonus. It defaults to 1, so most bosses are
unaffected.

**No boss sets it today.** That is not a sign the field is dead. It is the release-deadline
escape hatch: when a ladder has to come out right before a patch ships and the mechanic that
would produce it does not exist yet, this is the lever that buys the time. Two bosses used it
until the anomaly overhaul replaced both with mechanics:

| Boss | was | now |
|----|----|----|
| Sacrifice Bringer | `shillIntensity: 6` (+132 to Miyabi) | `weaknesses: ["ice:frost"]` |
| Stagnant Aberrant | `shillIntensity: 3` (+66 to Remielle) | `weak: ["luminize"]` |

Both keep their `favored` entry, which is a different thing and is **real modelling**: the
developers do build bosses that quietly favour the new banner unit with unadvertised damage or
daze bonuses. `favored` says that; `shillIntensity` says how hard to lean on it.

The first favored unit on the team gets the full multiplier; each subsequent one gets half of
the excess above 1. With the base favored bonus at 22 and an intensity of 6, that is:

| Favored units present | Multiplier | Bonus |
|----|----|----|
| First | 6 | +132 |
| Second and later | 3.5 | +77 each |

That is a large number, so if a ladder for Sacrifice Bringer or Stagnant Aberrant looks
lopsided toward one unit, this field is the first thing to check.

## `variations`

Named alternate configurations, shallow-merged onto the base. An explicit `null` **erases** a
base property.

`enabled: false` hides a variation from the **UI only**. CLI tools ignore the flag and will
always resolve an explicitly requested variation, e.g. `--bosses "butcher:raging"`.

All boss properties are read through accessors, so variation resolution stays transparent to
the scoring code.

## Bosses worth knowing by name

| Boss | Why it is interesting |
|----|----|
| **Infernal Revenant** | The inverse of Scorched Horizon. Weak to crit damage (a bonus) where Horizon debuffs it, and debuffs anomaly buildup where Horizon shills anomaly. Favors attack and rupture; `Nangong/Miyabi/Yuzuha` is the one anomaly answer, because it offsets the debuff and Miyabi scales on crit damage |
| **Scorched Horizon** | The wind `anomaly:state` boss. Team-side reactions suppressed, disorders replaced by vortex, polarity damage gutted, plus a CD debuff. Designed to favour Promeia (pure ice vortex) over Miyabi (frost, a much weaker multiplier) |
| **Thrall & Sobek** | `shill: stun`, a hard requirement. No stunner is a disqualification unless the team fields a stunless carry |
| **Notorious Dead End Butcher** | The first boss with a variation, one that favors non-anomaly stun-based teams and another that favors anomaly-based disorder teams |
| **Typhon Slugger** | `assists: 3` — every unit must have `assist:defensive` |
| **Girtablullu** | `chainParry: true` — the assist requirement cannot be reduced by limited-rotation units |
| **Sacrifice Bringer** | `freezable`, so ice anomaly agents get a large bonus. Weak to `ice:frost` specifically, which favours Miyabi over Promeia |
| **Discordant Solo** | `weak: veils`, built around Sunna's ether veil stacking. Also `control: 2`, the highest in the roster, so it is the best showcase for the Counter Assist quicktime bonus |
| **Primordial Nightmare / Wandering Hunter / Stagnant Aberrant** | Multiple `anti` entries narrow the field to a single viable archetype |

Full weakness and resistance lists and current `anti` sets belong in `bosses.json`, not here.
## Code notes

### [WEAK-01] A boss weakness understands element variants

`bossWeaknessFactor` matches a weakness against both a unit's element and its variant. `ice`
matches every ice unit, Miyabi's frost included; `ice:frost` matches Miyabi in full and a
plain-ice unit at `VARIANT_WEAKNESS_PARTIAL`.

Half rather than nothing, because a variant is its own anomaly gauge but a boss built to punish
frost is still not indifferent to ordinary ice.

This exists so a boss can favour one of two same-element agents through a **mechanic** rather
than through `shillIntensity`. Sacrifice Bringer's `shillIntensity: 6` became
`weaknesses: ["ice:frost"]` in phase 3 of the anomaly overhaul, which is what the field replaced
there. `shillIntensity` itself stays available and no boss sets it — it is the release-deadline
lever, kept by owner ruling.

**Every weakness check goes through it.** Until 2026-10-08, only the L3 DPS bonus did. The L4
element modifier, the L3 stunner and defense on-element bonuses, and the L2 reaction-disabled
exemption still compared `weaknesses.includes(element)`. `ice:frost` therefore matched nobody, and
Miyabi was charged **off-element** in L4 on the one boss built for her. The fix is consistent and
complete, and there is now no exact-match weakness test left in the engine.

**A full variant match is a deeper match than a plain one** (owner ruling, 2026-10-08).
`isVariantWeaknessMatch` is true only when the weakness *is* a variant and the unit is that
variant:

| | L4 element multiplier | L3 DPS on-element bonus |
|----|----|----|
| full variant match (Miyabi vs `ice:frost`) | `VARIANT_ELEMENT_L4` ×1.30 | full × `VARIANT_WEAKNESS_PREMIUM` (2.25) |
| plain match, including plain ice vs `ice:frost` | `ON_ELEMENT_L4` ×1.15 | full, or ×0.5 for the plain-vs-variant case |
| no match | `OFF_ELEMENT_L4` ×0.85 | none |

L4 deliberately pays a plain-ice unit on Bringer the **regular** ×1.15. Owner: "Promeia on Bringer
should get the regular ice-on-ice match." L3's half credit for that case is unchanged.
`VARIANT_WEAKNESS_PREMIUM` is fitted: 2.25 is the smallest round value that lifts
`Miyabi/Astra/Yuzuha` on Bringer to **Good** with a few points of margin (raw 464.7, calibrated
295.7). Mechanics TEST 41 and rankings TEST 96 pin both changes.

### [WEAK-02] The crit-damage weakness pays every damage dealer by crit exposure

`critDamageExposure` is close to `getBuffRelevance('cd')` but uncapped, so Miyabi's declared
`scaling.cd: 3` reads 1.5 against an attacker's 1.0. In order:

| Unit | Exposure |
|----|----|
| armorer | 0 — armorer crit damage is fixed; only initial CD converts, never a runtime buff |
| declares `scaling.cd` | `cd / 2` |
| attack / rupture | 1.0 |
| anomaly | `ANOMALY_CRIT_DMG_EFFICIENCY` (0.3) [BUFF-02] |
| stunner | `STUN_CRIT_EXPOSURE` (0.5): a stunner's crit rate is lower, so extra crit damage lands less often (owner) |
| **plus** active self-targeted `cd` | `_resolvedSelfBuffs.cd × SELF_CD_EXPOSURE` (0.25). Owner: self crit damage is something the unit *has* going into combat, so the boss multiplies it like base crit damage. No unit uses it today: Severian's wind bonus is `dmg` (`[BUFF-09]`) |
| **times** an active sub-DPS role | `CD_WEAK_SUBDPS_SHARE` (0.6), the L3 on-element sub-DPS ratio (17/28) |

It reads `team.filter(isDamageDealer)` ([FUND-01]), not the L3 `dpsUnits` list, because owner
ruling credits every sub-DPS, stunners such as Norma and Roxy included. A double-sub-DPS team
(Norma + Roxy) therefore collects twice; the levers for that are `STUN_CRIT_EXPOSURE` and
`CD_WEAK_SUBDPS_SHARE`, never `CD_WEAK_PER_UNIT`.

Teammates' `buffs.cd` are deliberately not amplified (owner).

**A second stunner gets a nominal share** (`CD_WEAK_STUN_FALLOFF = [1, 0.15, 0]`, highest exposure
first). Owner: in a single-stunner team the third slot is a support that does not hog field time.
Two stunners split the field time one would have had, so part of the second stunner's credit is
already counted in the first. The second gets something, which is more than a support's zero. At
today's 0.3 exposure that is +1 raw, the same as at 10%, and 25% was too high. A non-damage-dealer
stunner (Koleda) is never credited, so `Koleda/Norma/X` counts Norma as its only stunner.

### [WEAK-03] The buildup debuff: self-excluded, carries only, and it cuts proc surpluses

**Shortfall** is `max(0, debuffs.buildup − teamBuildupSupply(unit, team))`. The helper skips the
unit's own buff, so Velina's `buildup: 1` offsets her teammates and not herself. That is stricter
than the Horizon CD-debuff block, which counts the whole team's supply including the consumer,
and the difference is deliberate: a buildup buff in this data model is something a unit hands
its teammates.

**Charged to proccing anomaly carries only.** The gate is `getBuffRelevance('buildup')` (so
lumen is exempt: Remielle procs nothing [BUFF-07]) **and** the native `anomaly` tag. The second
half excludes a pseudo-anomaly stunner: Nangong activates `anomaly` beside Miyabi, and without
it `Nangong/Miyabi/Yuzuha` paid 48 for Nangong against the owner ruling that NMY pays nothing.
Penalty per carry is `shortfall × BUILDUP_DEBUFF_PER_UNIT`.

**Proc surpluses are cut by the same ratio.** Every `utility["anomaly:<element>"]` is read through
`procSurplus`, scaled by `_procSurplusScale = 1 − shortfall / debuff`, resolved onto the unit
context before conditional damage so `provisions` predicates (Pyrois) see it. Its readers are
`computeProcInput`, `getProcElements`, `unitProvidesIdentifier` and the anomaly-quantity supply.
Roxy alone delivers no wind procs on Revenant; beside Yuzuha she delivers half. The cut reaches
L2 and the teamwork multiplier wherever a proc element decides a reaction (a Vivian beside Roxy
loses her reaction partner). Not routed through `procRate`: that curve saturates with 0.20 of
headroom, so buffs could barely offset it.

**Severian is unaffected by construction.** His wind-teammate condition is `countTag: "wind"`,
which reads tags; Roxy is wind whether or not she procs.

**Alice is a known limitation.** Her `utility["anomaly:physical"]` comes from polarity, which
bypasses buildup, so in game the debuff should not touch it. The data cannot tell polarity from
buildup surpluses, and Revenant resists physical, so she never reaches L3 in strict mode. See
[the deferred issue](../issues/deferred/low-alice-polarity-surplus-is-cut-by-buildup-debuffs.md).
