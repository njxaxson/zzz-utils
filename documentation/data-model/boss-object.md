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
    "shill": { "anomaly": 2, "rupture": -2 }, "assists": 2,
    "weak": ["veils"], "anomaly:state": "wind",
    "freezable": true, "chainParry": false, "shillIntensity": 2,
    "control": 2,
    "debuffs": { "cd": 2, "daze": 2 }
  },
  "variations": { "raging": { "enabled": false, "mechanics": { "shill": { "stun": 2 } } } }
}
```

Note that `favored` and `released` are top-level, **not** inside `mechanics`.

## Top-level fields

| Field | Notes |
|----|----|
| `released` | Patch version when the boss was introduced (e.g., 1.0, 2.6, 3.1) |
| `favored` | Array of unit IDs that gain a bonus on this boss |
| `available` | If false, the boss is unreleased and hidden from the UI |

## `shill` — how the boss rates each archetype and role

`shill` is an object of ratings from −2 to +2, plus −1.5 for a carry archetype barred by defense
[SHILL-01] [SHILL-06].

**Keys.**

* Carry archetypes: `attack`, `anomaly`, `rupture`, `armorer`.
* Roles: `stun`, plus `support` and `defense`, which are reserved.
* A missing key is 0.

**Rejected.** The loader throws on:

* a string `shill`;
* a leftover `anti`;
* an unknown key;
* a rating outside −2…+2, or −1.5 on a role or on rupture.

**Variations** replace the whole object (see `variations` below), so a variation spells out every
non-zero key.

| Rating | Carry archetype (the primary carry's) | Role (does the team field it?) |
|----|----|----|
| −2 | Any DPS of it is disqualified (lenient: penalised) | Fielding it is disqualified (lenient: penalised) |
| −1.5 | Barred by defense: disqualified until shred and PEN bypass enough of it, then −1 rising to neutral | Not allowed |
| −1 | A strong factor penalty: disqualified by score, not automatically | A factor penalty when fielded |
| 0 | Neutral | Neutral |
| +1 | A mild factor bonus | A mild factor bonus when fielded |
| +2 | The full shill factor | A hard requirement, plus a small factor when met |

The factor values live in `ARCHETYPE_SHILL_FACTOR` and `ROLE_SHILL_FACTOR` and are still being
fitted [SHILL-02].

**A role at +2 (in practice, stun) is a hard requirement.** No stunner, no score.

**A pseudo-stunner counts** (Caesar), but is credited one level down.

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
| `weak` | Array of mechanic weaknesses — `disorders`, `veils`, `abloom`, `luminize`, `cd`. A boss can have several. `stun` is retired (throws): use `shill.stun` |
| `assists` | Minimum defensive-assist count. See [defensive assists](../concepts/defensive-assists.md) |
| `anomaly:state` | The boss permanently carries this element's anomaly. See [anomaly reactions](../concepts/anomaly-reactions.md) |
| `freezable` | Ice anomaly agents get a large bonus; pseudo-anomaly agents get half |
| `chainParry` | Blocks the limited-rotation reduction to the assist requirement |
| `debuffs.cd` | Penalises crit-damage-scaling carries when the debuff exceeds the team's CD supply |
| `debuffs.daze` | Slows daze accumulation |
| `debuffs.buildup` | Slows anomaly buildup. Proccing anomaly carries pay the shortfall, offset by teammates' `buffs.buildup`. Proc surpluses (Roxy's stat-driven wind, Alice's polarity procs) are untouched. See `[WEAK-03]` |
| `control` | Number of control skills over the fight |
| `shillIntensity` | Multiplies the `favored` bonus. See below |

### `debuffs.daze`

Penalises attack, rupture and armorer carries in proportion to the shortfall. Anomaly carries
are exempt, being less window-dependent.

Unlike a −2 rating, this is **fully mitigable** — bring a high-daze stunner and it goes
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

`shillIntensity` multiplies the flat `favored` bonus. It defaults to 1, and **no boss sets it
today**. It is the release-deadline escape hatch: when a ladder must come out right before a patch
ships and the mechanic that would produce it does not exist yet, this lever buys time until a real
mechanic replaces it (as `weaknesses: ["ice:frost"]` did on Sacrifice Bringer and
`weak: ["luminize"]` on Stagnant Aberrant).

`favored` is a different thing and is **real modelling**: the developers do build bosses that
quietly favour the new banner unit with unadvertised damage or daze bonuses. `favored` says that;
`shillIntensity` says how hard to lean on it.

The first favored unit gets the full multiplier; each later one gets half of the excess above 1.
At intensity 6 the first favored unit earns 6 × its bonus, the rest 3.5 ×. If a ladder looks
lopsided toward one favored unit, check this field first.

### [SHILL-05] Each further favored unit on one team earns less

`FAVORED_BONUS_BY_ORDER`: the first favored unit on a team earns +22, the second +6, the third +2,
each times the multiplier above (owner ruling).

**Why.** Discordant Solo favors Aria, Sunna and Nangong, the whole of Full AoD. A boss favoring
several agents rewards each of them for being there, not a team for stacking all of them; with a
flat bonus Full AoD out-collected Aria/Remielle/Velina, the owner's ideal team there. Only teams
with two or more favored units move, and those are outside the calibration anchors.

Rejected: a half per step, and +22/+8/+3, because both still left Full AoD ahead of
Aria/Remielle/Velina on Solo.

## `variations`

Named alternate configurations, shallow-merged onto the base. An explicit `null` **erases** a
base property.

`enabled: false` hides a variation from the **UI only**. CLI tools ignore the flag and will
always resolve an explicitly requested variation, e.g. `--bosses "butcher:raging"`.

All boss properties are read through accessors, so variation resolution stays transparent to
the scoring code.

## Bosses worth knowing by name

Design intent only. Full weakness and resistance lists and current shill ratings belong in
`bosses.json`, not here.

| Boss | Design intent |
|----|----|
| **Infernal Revenant** | Sigrid and Severian's season-3 home: attack +2, weak to crit damage, buildup debuff against anomaly. Inverse of Scorched Horizon. `Nangong/Miyabi/Yuzuha` is the one anomaly answer and should not beat the best Sigrid or Severian team |
| **Corruptive barrier** (Sweeper, Girtablullu, Stagnant Aberrant, Kusarikku, Blasphemer, Newborn Chain) | The barrier mildly cuts crit damage: attack and rupture rate −1 or lower, plus `debuffs.cd: 1` (Horizon's 2 is stronger). Modelled by effect, with no barrier flag. Anomaly crits are fixed and armorers deal laceration, so both are spared. Miyabi's one good barrier matchup is the Sweeper's stun weakness: `Nangong/Miyabi/Yuzuha` stays Excellent there |
| **Scorched Horizon** | Wind `anomaly:state` boss built to favour Promeia's ice vortex over Miyabi's frost [SHILL-04] |
| **Thrall & Sobek** | `stun: +2`: no stunner disqualifies unless the team fields a stunless carry |
| **Notorious Dead End Butcher** | Variations: one favors non-anomaly stun teams, the other anomaly disorder teams |
| **Notorious Marionettes** | Attack +1 so Sigrid leads Yixuan on her best boss. Owner ruling, against the pre-Season-3 [boss design levers](../concepts/boss-design-levers.md) rule |
| **Typhon Slugger** | `assists: 3` — every unit must have `assist:defensive` |
| **Girtablullu** | `chainParry: true` — limited-rotation units cannot reduce the assist requirement |
| **Sacrifice Bringer** | `freezable`, weak to `ice:frost`: favours Miyabi over Promeia |
| **Discordant Solo** | `weak: veils` for Sunna's ether veils; `control: 2`, the Counter Assist showcase |
| **Primordial Nightmare / Wandering Hunter / Stagnant Aberrant** | Several −2 ratings narrow the field to one viable archetype. Nightmare rates attack +1 ([boss design levers](../concepts/boss-design-levers.md)); Hunter bars attack and armorer by defense (−1.5) |

## Code notes

### [WEAK-01] A boss weakness understands element variants

`bossWeaknessFactor` matches a weakness against both a unit's element and its variant. `ice`
matches every ice unit, Miyabi's frost included; `ice:frost` matches Miyabi in full and a
plain-ice unit at `VARIANT_WEAKNESS_PARTIAL` — half rather than nothing, because a variant is its
own anomaly gauge but a boss built to punish frost is still not indifferent to ordinary ice.

This lets a boss favour one of two same-element agents through a **mechanic** rather than
`shillIntensity` (Sacrifice Bringer).

**Every weakness check goes through it**: the team element factor [ELEM-01], the stunner and
defense on-element bonuses, the L2 reaction-disabled exemption. Never test
`weaknesses.includes(element)` directly: it matches nobody against `ice:frost`.

**A full variant match is a deeper match than a plain one** (owner ruling). `isVariantWeaknessMatch`
is true only when the weakness *is* a variant and the unit is that variant:

| | Team element factor | L3 |
|----|----|----|
| full variant match (Miyabi vs `ice:frost`) | plain on-element | `+VARIANT_WEAKNESS_PREMIUM` (80), primary carry only |
| plain match, including plain ice vs `ice:frost` | plain on-element | none |
| no match | off-element | none |

Promeia's plain ice on Bringer is a full plain match (owner ruling). The premium is **flat**.
Rejected: a multiplicative premium, because it scales what partners add too and made Remielle worth
as much beside Miyabi on Bringer as with Promeia/Velina. 80 is the smallest round value that lifts
`Miyabi/Astra/Yuzuha` on Bringer to **Good**. Pinned by mechanics MB07 and rankings RU09.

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
| **plus** active self-targeted `cd` | `_resolvedSelfBuffs.cd × SELF_CD_EXPOSURE` (0.25). Owner: self crit damage is something the unit *has* going into combat. No unit uses it today: Severian's wind bonus is `dmg` (`[BUFF-09]`) |
| **times** an active sub-DPS role | `CD_WEAK_SUBDPS_SHARE` (0.6), the L3 on-element sub-DPS ratio (17/28) |

It reads `team.filter(isDamageDealer)` ([FUND-01]), not the L3 `dpsUnits` list, because owner
ruling credits every sub-DPS, stunners such as Norma and Roxy included. A double-sub-DPS team
(Norma + Roxy) therefore collects twice; the levers for that are `STUN_CRIT_EXPOSURE` and
`CD_WEAK_SUBDPS_SHARE`, never `CD_WEAK_PER_UNIT`. Teammates' `buffs.cd` are not amplified (owner).

**A second stunner gets a nominal share** (`CD_WEAK_STUN_FALLOFF = [1, 0.15, 0]`, highest exposure
first). Owner: two stunners split the field time one would have had, but the second still beats a
support's zero. A non-damage-dealer stunner (Koleda) is never credited, so `Koleda/Norma/X` counts
Norma as its only stunner.

### [WEAK-03] The buildup debuff: self-excluded, carries only, and it leaves proc surpluses alone

**Shortfall** is `max(0, debuffs.buildup − teamBuildupSupply(unit, team))`. The helper skips the
unit's own buff, so Velina's `buildup: 1` offsets her teammates and not herself — stricter than the
Horizon CD-debuff block, which counts the consumer's own supply, because a buildup buff in this data
model is something a unit hands its teammates.

**Charged to proccing anomaly carries only.** The gate is `getBuffRelevance('buildup')` (so lumen
is exempt: Remielle procs nothing [BUFF-07]) **and** the native `anomaly` tag, which excludes a
pseudo-anomaly stunner — owner ruling is that `Nangong/Miyabi/Yuzuha` pays nothing. Penalty per
carry is `shortfall × BUILDUP_DEBUFF_PER_UNIT`.

**Proc surpluses are not cut** (owner ruling). A `utility["anomaly:<element>"]` surplus never runs
through anomaly buildup. Roxy's wind application is driven by her own Impact, Energy Regen and DEF;
Alice's extra physical procs are polarity procs, free and unrelated to buildup. Rejected: scaling
the surplus by `1 − shortfall / debuff`, because it left Roxy with no wind procs on Revenant, which
misreads her kit. Mechanics MB08 part (c) pins it.

**Severian is unaffected by construction.** His wind-teammate condition is `countTag: "wind"`,
which reads tags.

### [WEAK-04] A content debuff is a mitigable anti-shill: the targeted archetype always pays part of it

**Retired.** The targeted archetype now carries a −1 rating (Revenant anomaly, Horizon attack and
rupture), priced by the shill factor [SHILL-02]. Only the shortfall charges remain ([WEAK-03] for
buildup, the CD-debuff block for Horizon).

The design intent stands (owner ruling): Scorched Horizon and Infernal Revenant are inverses, and
neither is a strict −2, because each is deliberately left open to a carry that can mitigate it.
Horizon is wind- and ice-weak so Sigrid and Severian can take it with crit-damage support; Miyabi
straddles the line on Revenant. A −2 would disqualify exactly those teams. Pinned by rankings
RB14 (e) and (f).

### [SHILL-01] A boss rates each archetype and role, from −2 to +2

`mechanics.shill` is an object of ratings; the loader rejects a `shill` string and an `anti` list.

**Read only through the accessors.** `getBossShillRatings` validates and caches; on top of it sit
`getShillRating`, `getShillKeysRated`, `getTopShilledKey` and `formatShillRatings`.

| Rule | Rating it reads |
|----|----|
| L1 disqualification | carry archetypes at −2, and at −1.5 below the bypass floor |
| L3 shill credit | keys at +2 |
| Pseudo-role penalty | 15 per point below 0 |
| L4 anti-rupture discount | rupture ≤ −1 |
| [COMP-05] rupture-shill multiplier | rupture ≥ 2 |
| [SHILL-06] pseudorupture | carry archetypes at −1.5 |

### [SHILL-02] Ratings price the team through one proportional factor

`computeShillFactor` multiplies the same part of the score as the element factor [ELEM-01]:
`(blended − l3Part) × (1 + element) × shillFactor`.

* **Archetype term:** the primary carry's archetype rating (`getPrimaryCarry` + `carryArchetypes`;
  a multi-tag carry takes its best), looked up in `ARCHETYPE_SHILL_FACTOR`.
* **Role terms:** one per rated role the team fields, from `ROLE_SHILL_FACTOR[role]`. A pseudo-role
  holder is credited one level down (+2 paid as +1, +1 at `PSEUDO_ROLE_PLUS_ONE_SHARE`) and pays a
  negative rating in full. A stunless carry with no stunner meets `stun: +2` (it keeps
  `STUNLESS_SHILL_CREDIT`, [ARCH-01]) but earns no role term.

**Why proportional.** A flat bonus is a rounding error beside a ~500-point score and lands
differently per archetype after calibration; a factor lands alike in every archetype.

| Rating | Archetype | Stun role |
|----|----|----|
| −1 (and −2 in lenient mode) | −14% | −10% |
| +1 | +3% | +3% |
| +2 | +10% | +3% |

Owner intent: −1 strong (disqualifies by score), +1 mild, +2 the full shill. +2 must outweigh the
element bonus, so on its own boss archetype beats weakness ([ELEM-01], [SHILL-03]). −1 at −14% drops
Yixuan on Discordant Solo to Good while Sigrid on Horizon stays Great; the owner accepted the side
effects (Severian and Yidhari to Good on Horizon, attack and rupture lines to OK on Stagnant
Aberrant). Stun-role values are unfitted starting values.

Fit by a full-corpus sweep that refits calibration per candidate, judged by bands and orderings.
**Calibration anchors on totals** (owner): shill is an emergent mechanic, not an escape hatch, so
it is not excluded the way `favored` is.

### [SHILL-03] On its own +2 boss, a carry pays part of its off-element penalty

`OFF_ELEMENT_SHILL_WAIVER` (0.2): in `teamElementFactor`, an off-element primary carry whose
archetype the boss rates +2 pays 80% of the off-element share (anomaly carries 90%).
Sub-DPS, other ratings and on-element carries are untouched.

**Why (owner ruling).** In ZZZ, being on-archetype matters more than being on-weakness. On Miasma
Priest (weak to ether, rupture +2), off-element rupture carries sat under on-element outsiders
(Pyrois, Aria) because element outweighed archetype about 4:1. Fitted together with [ELEM-01]
(0.08) and +2 at 10%.

**Why anomaly gets less (owner).** Anomaly kits have the broadest mechanics, so they earn the most points and
can make up the gap. Fitted between RC01 (Miyabi Great on Fiend) and RP14 (Excellent on Sweeper).

**Why not more.** The owner's principle is archetype over element *across* archetypes. A large
waiver stops element separating two carries of the shilled archetype (rankings RC01, RC02,
RP28, RP29), and keeps off-element carries Excellent where the owner disagrees (Evelyn on Revenant, Yixuan on
Wandering Hunter, Miyabi on Fiend). Rejected: 0, because it drops Starlight Billy out of Excellent
on Priest.

| Carry on Priest (owner's bands) | Band |
|----|----|
| Yixuan, Aria | Excellent |
| Starlight Billy | Excellent (Aria about 4 ahead; accepted, about equal in practice) |
| Pyrois, Banyue | Great (level) |

Pinned by mechanics MB11 (f).

### [SHILL-04] On a wind-state boss, an anomaly carry that can't use the state is rated −1

`OFF_STATE_ANOMALY_RATING` (−1): in `computeShillFactor`, on an `anomaly:state: wind` boss, an anomaly
primary carry whose own element makes a sub-threshold vortex (stored tier below `VORTEX_PRIMARY_MIN`) is
rated anomaly −1 there instead of the boss's rating. Wind and lumen carries are excluded: they don't react
with the state. Today it touches only Miyabi (frost, 0.8) on Scorched Horizon.

**Why (owner ruling).** Horizon is Promeia's release boss, built to block Miyabi: her frost doesn't
detonate with wind, and her disorders are shut off — the anomaly-reaction equivalent of resistance.
"Less credit" isn't enough; the play should be actively discouraged. The boss's anomaly +2 rewards
vortex anomaly, so a carry who can't vortex is off-archetype for it in practice, and −1 is the
existing "disqualified by score" level.

### [SHILL-06] Pseudorupture: a −1.5 carry archetype is barred by defense

A rupture-favouring boss holds attack and armorer back with very high defense, which enough shred
and PEN pierce. −2 stays an absolute ban (Hunter's anomaly, which also meets anomaly resistance);
−1 is not about defense and is never relieved.

* **Bypass**, per DPS, in whole percents: own `stats.shred` plus teammates' `debuffs.defense`, and
  own `stats.pen` plus teammates' `buffs.pen`, at 10% per point. Each pool caps at 100%; the two
  combine as `1 − (1 − shred) × (1 − PEN)`.
* **Below 44%** the DPS is disqualified (lenient: penalised). At 44% the carry is priced as −1,
  ramping to neutral at 66% and never above. Owner ruling: the team spends its slots cancelling a
  penalty, not adding damage.
* Trigger plus Nicole is 65%, the top of the ramp; full relief needs the carry's own shred or PEN
  (Sunbringer, Claret).
* **Spent, not paid twice.** For a barred DPS, L4 prices shred and PEN at 0, the buff × shred
  diametric pair is skipped, and armorer lever supply drops shred and PEN.
* **The archetype is unchanged:** no Sheer, Lucia or [COMP-05] credit, and no off-element waiver.
* **Never coverage (owner ruling).** The pull engine counts carries by tag, so a pseudorupture line
  never closes a rupture gap. `buildCustomBoss` writes only −2 and 0, so a deselected archetype on
  Team Recommendations stays a hard filter.

Pinned by mechanics MB12, rankings RB16 and recommendations TEST 72.
