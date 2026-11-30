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

`shill` is an object of ratings from −2 to +2 [SHILL-01].

**Keys.**

* Carry archetypes: `attack`, `anomaly`, `rupture`, `armorer`.
* Roles: `stun`, plus `support` and `defense`, which are reserved.
* A missing key is 0.

**Rejected.** The loader throws on:

* a string `shill`;
* a leftover `anti`;
* an unknown key;
* a rating outside −2…+2.

**Variations** replace the whole object (see `variations` below), so a variation spells out every
non-zero key.

| Rating | Carry archetype (the primary carry's) | Role (does the team field it?) |
|----|----|----|
| −2 | Any DPS of it is disqualified (lenient: penalised) | Fielding it is disqualified (lenient: penalised) |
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

`shillIntensity` multiplies the flat `favored` bonus. It defaults to 1, so most bosses are
unaffected.

**No boss sets it today.** The Blasphemer carried `shillIntensity: 5` from 2026-11-22 to 2026-11-26, so
the favoured Phoenix would beat Sunbringer. It was retired once calibration targets [CAL-05] and the
tier shift [PIPE-09] put Phoenix ahead without it (SCORE-171). It is the release-deadline
escape hatch: when a ladder has to come out right before a patch ships and the mechanic that
would produce it does not exist yet, this is the lever that buys the time — until a real
mechanic replaces it, as `weaknesses: ["ice:frost"]` did on Sacrifice Bringer and
`weak: ["luminize"]` on Stagnant Aberrant.

Both keep their `favored` entry, which is a different thing and is **real modelling**: the
developers do build bosses that quietly favour the new banner unit with unadvertised damage or
daze bonuses. `favored` says that; `shillIntensity` says how hard to lean on it.

The first favored unit on the team gets the full multiplier; each subsequent one gets half of
the excess above 1. With the base favored bonus at 22 and an intensity of 6, that is:

| Favored units present | Multiplier | Bonus |
|----|----|----|
| First | 6 | +132 |
| Second and later | 3.5 | +77 each |

That is a large number, so if a boss's ladder looks lopsided toward one favored unit, this field
is the first thing to check.

### [SHILL-05] Each further favored unit on one team earns less

`FAVORED_BONUS_BY_ORDER` (owner, 2026-11-29): the first favored unit on a team earns +22, the second +6,
the third +2, each times the multiplier above.

**Why (2026-11-29, SCORE-168).** Discordant Solo favors Aria, Sunna and Nangong, the whole of Full AoD, so
AoD collected +66 where Aria/Remielle/Velina (the owner's ideal team there) collected +22. A boss favoring
several agents rewards each of them for being there, not a team for stacking all of them. Only teams with
two or more favored units move, and those are outside the calibration anchors, so no factor changes.

**Measured.** On Solo, Aria/Remielle/Velina (440.9) now leads Full AoD (439.9); AoD had led by 32.
Nangong/Pyrois/Sunna sits 25.7 raw under Dialyn/Pyrois/Sunna, because Nangong and Sunna are both Solo-favored,
so rankings TEST 98's tolerance went from 25 to 27 (owner). Tried first: a half per step left AoD 4 ahead,
and +22/+8/+3 left it 0.8 ahead.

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
| **Infernal Revenant** | The inverse of Scorched Horizon. Weak to crit damage (a bonus) where Horizon debuffs it, and debuffs anomaly buildup where Horizon shills anomaly. `shill: { "attack": 2 }`, `favored: ["Sigrid", "Severian"]`: built as their season-3 home, while the other season-3 bosses shill anomaly or armorer. Neutral to rupture, which gains naturally from the crit weakness. `Nangong/Miyabi/Yuzuha` is the one anomaly answer: Nangong and Yuzuha only return Miyabi to baseline, and she works because she scales on crit damage. She should not beat the best Sigrid or Severian team, and since [WEAK-04] Yidhari's best is level with hers or above |
| **Scorched Horizon** | The wind `anomaly:state` boss. Team-side reactions suppressed, disorders replaced by vortex, polarity damage gutted, plus a CD debuff. Designed to favour Promeia (pure ice vortex) over Miyabi (frost, a much weaker multiplier). Miyabi is rated anomaly −1 there [SHILL-04] |
| **Thrall & Sobek** | `stun: +2`, a hard requirement. No stunner is a disqualification unless the team fields a stunless carry |
| **Notorious Dead End Butcher** | The first boss with a variation, one that favors non-anomaly stun-based teams and another that favors anomaly-based disorder teams |
| **Notorious Marionettes** | Rates attack +1 (owner, 2026-11-29, SCORE-172) so Sigrid handily leads Yixuan on her best boss. It is from 1.0 and resists nothing, so this goes against the [boss design levers](../concepts/boss-design-levers.md) rule for pre-Season-3 bosses; the owner proposed it |
| **Typhon Slugger** | `assists: 3` — every unit must have `assist:defensive` |
| **Girtablullu** | `chainParry: true` — the assist requirement cannot be reduced by limited-rotation units |
| **Sacrifice Bringer** | `freezable`, so ice anomaly agents get a large bonus. Weak to `ice:frost` specifically, which favours Miyabi over Promeia |
| **Discordant Solo** | `weak: veils`, built around Sunna's ether veil stacking. Also `control: 2`, the highest in the roster, so it is the best showcase for the Counter Assist quicktime bonus |
| **Primordial Nightmare / Wandering Hunter / Stagnant Aberrant** | Several −2 ratings narrow the field to a single viable archetype. Nightmare rates attack +1: a pre-Season-3 "attack" boss only resists the others ([boss design levers](../concepts/boss-design-levers.md)); armorer +1 came off with SCORE-175 |

Full weakness and resistance lists and current shill ratings belong in `bosses.json`, not here.
## Code notes

### [WEAK-01] A boss weakness understands element variants

`bossWeaknessFactor` matches a weakness against both a unit's element and its variant. `ice`
matches every ice unit, Miyabi's frost included; `ice:frost` matches Miyabi in full and a
plain-ice unit at `VARIANT_WEAKNESS_PARTIAL` — half rather than nothing, because a variant is its
own anomaly gauge but a boss built to punish frost is still not indifferent to ordinary ice.

This lets a boss favour one of two same-element agents through a **mechanic** rather than
`shillIntensity` (Sacrifice Bringer). `shillIntensity` stays available, unused, as the
release-deadline lever, by owner ruling.

**Every weakness check goes through it**: the team element factor [ELEM-01], the stunner and
defense on-element bonuses, the L2 reaction-disabled exemption. An exact
`weaknesses.includes(element)` test matches nobody against `ice:frost`; none is left in the engine.

**A full variant match is a deeper match than a plain one** (owner ruling). `isVariantWeaknessMatch`
is true only when the weakness *is* a variant and the unit is that variant:

| | Team element factor | L3 |
|----|----|----|
| full variant match (Miyabi vs `ice:frost`) | plain on-element | `+VARIANT_WEAKNESS_PREMIUM` (80), primary carry only |
| plain match, including plain ice vs `ice:frost` | plain on-element | none |
| no match | off-element | none |

Promeia's plain ice on Bringer is a full plain match (owner, 2026-11-19). The premium is **flat**,
not part of the factor: a multiplicative premium scales what partners add too, and at x3 it made
Remielle worth as much beside Miyabi on Bringer as with Promeia/Velina, flipping bucketing TEST 2.
80 is fitted: the smallest round value that lifts `Miyabi/Astra/Yuzuha` on Bringer to **Good**
(70 gave 286.6 calibrated against Good at 291.3). Pinned by mechanics TEST 41 and rankings TEST 96.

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
first). Owner: two stunners split the field time one would have had, so part of the second's
credit is already counted in the first — but it still beats a support's zero. A non-damage-dealer
stunner (Koleda) is never credited, so `Koleda/Norma/X` counts Norma as its only stunner.

### [WEAK-03] The buildup debuff: self-excluded, carries only, and it leaves proc surpluses alone

**Shortfall** is `max(0, debuffs.buildup − teamBuildupSupply(unit, team))`. The helper skips the
unit's own buff, so Velina's `buildup: 1` offsets her teammates and not herself. That is
deliberately stricter than the Horizon CD-debuff block, which counts the consumer's own supply: a
buildup buff in this data model is something a unit hands its teammates.

**Charged to proccing anomaly carries only.** The gate is `getBuffRelevance('buildup')` (so lumen
is exempt: Remielle procs nothing [BUFF-07]) **and** the native `anomaly` tag, which excludes a
pseudo-anomaly stunner — Nangong activates `anomaly` beside Miyabi, and owner ruling is that
`Nangong/Miyabi/Yuzuha` pays nothing. Penalty per carry is `shortfall × BUILDUP_DEBUFF_PER_UNIT`.

**Proc surpluses are not cut** (owner, 2026-11-18). A `utility["anomaly:<element>"]` surplus
never runs through anomaly buildup, so the debuff does not reach it. Roxy's wind application is
driven by her own Impact, Energy Regen and DEF, which anomaly buildup buffs and debuffs do not
affect. Alice's extra physical procs are polarity procs: free, instant, and unrelated to buildup. Until 2026-11-18 the surplus was scaled by
`1 − shortfall / debuff`, which left Roxy delivering no wind procs on Revenant; that misread her kit.
It also resolves the deferred Alice limitation (ENG-012). Mechanics TEST 46 part (c) pins it.

**Severian is unaffected by construction.** His wind-teammate condition is `countTag: "wind"`,
which reads tags.

### [WEAK-04] A content debuff is a mitigable anti-shill: the targeted archetype always pays part of it

**Retired 2026-11-25.** The blanket became a −1 rating on the targeted archetype (Revenant anomaly,
Horizon attack and rupture), priced by the shill factor [SHILL-02]. The shortfall charges stay. The note below is history.

Owner (2026-11-18). Scorched Horizon and Infernal Revenant are inverses. Horizon's crit-damage debuff
is aimed at attack and rupture; Revenant's buildup debuff is aimed at anomaly. Neither is a strict
`anti` label, because each boss is deliberately left open to a carry that can mitigate it: Horizon is
wind- and ice-weak so Sigrid and Severian can still take it with crit-damage support, and Miyabi
straddles the line on Revenant. A strict label would disqualify exactly those teams.

So the debuff is charged in **two layers**:

1. **The shortfall charge** (unchanged; [WEAK-03] for buildup, the CD-debuff block for Horizon): what
   the team's supports fail to offset.
2. **A blanket share**, on top: every team whose **primary carry** is of the targeted archetype pays
   `ANTI_SHILL_SHARE` (**0.4**) × the full, unmitigated cost (debuff × its per-unit rate). Revenant:
   anomaly teams pay 0.4 × 6 × 16 = 38. Horizon: attack and rupture teams pay 0.4 × 2 × 16 = 13;
   armorers are exempt (they do not scale on crit damage).

Supports can cancel the shortfall but never the blanket, so only a carry with its own edge on the
boss climbs back into contention. Miyabi pays the anomaly price on Revenant and still digs out on the
crit-damage weakness; Promeia stays buried.

| Revenant, calibrated | Before | After |
|----|----|----|
| Roxy / Severian / Sunna | 423.2 | 423.2 |
| Norma / Sigrid / Sunna | 417.1 | 417.1 |
| Norma / Yidhari / Lucia | 380.0 | 380.0 |
| Nangong / Miyabi / Yuzuha | 396.8 | 373.8 |
| Promeia / Remielle / Velina | 341.9 | 318.8 |

0.4 is "heavy enough to be honestly anti, not so heavy it is unmitigable" (owner). At 0.25 Miyabi still
led Yidhari by 2.6. On Horizon, rupture's best (345.4) now sits 1.6 under the exempt armorer line.
4,349 rows moved, all down: Revenant anomaly-carry teams and Horizon attack/rupture-carry teams (44
monoshock teams on Revenant are calibrated as attack but led by an anomaly carry, and pay). Pinned
by rankings TEST 100 (e) and (f).

### [SHILL-01] A boss rates each archetype and role, from −2 to +2

`mechanics.shill` replaced the old single `shill` string and the `anti` list (2026-11-25). The
conversion was mechanical: the old shill became +2 and each old `anti` entry −2. It was proven
score-neutral: 412,298 scores (strict and lenient, preview units, every variation) were identical
to the old scorer on the old data.

**Read only through the accessors.** `getBossShillRatings` validates and caches; on top of it sit
`getShillRating`, `getShillKeysRated`, `getTopShilledKey` and `formatShillRatings`.

**Current rules, all expressed in ratings:**

| Rule | Rating it reads |
|----|----|
| L1 disqualification | carry archetypes at −2 |
| L3 shill credit | keys at +2 |
| Pseudo-role penalty | 15 per point below 0, so −2 keeps the old −30 |
| L4 anti-rupture discount | rupture ≤ −1 |
| [COMP-05] rupture-shill multiplier | rupture ≥ 2 |

The proportional ±1 factor, and the retirement of [WEAK-04] and [ARCH-05], follow in the
nuanced-archetype-shill work.

### [SHILL-02] Ratings price the team through one proportional factor

`computeShillFactor` multiplies the same part of the score as the element factor [ELEM-01]:
`(blended − l3Part) × (1 + element) × shillFactor`.

**Two kinds of term:**

* **Archetype term:** the primary carry's archetype rating (`getPrimaryCarry` + `carryArchetypes`;
  a multi-tag carry takes its best). Looked up in `ARCHETYPE_SHILL_FACTOR`.
* **Role terms:** one per rated role the team fields, looked up in `ROLE_SHILL_FACTOR[role]`.
  * A pseudo-role holder counts, but is credited one level down: +2 is paid as +1, and +1 is paid
    at `PSEUDO_ROLE_PLUS_ONE_SHARE`. It pays a negative rating in full.
  * A stunless carry with no stunner meets `stun: +2` (it keeps `STUNLESS_SHILL_CREDIT`, [ARCH-01]),
    but earns no role term.

**Why proportional.** A flat +8 was a rounding error beside a ~500-point score, and landed
differently per archetype after calibration (SCORE-163). A factor lands alike in every archetype.

**What it replaced:**

* `SHILL_MATCH_BONUS` (+8);
* the `weak: stun` +15;
* the [WEAK-04] blankets;
* the ×5 rupture-shill multiplier on [COMP-05];
* `TITLED_OFF_SHILL_BONUS` [ARCH-05].

**Fitted values, first pass (2026-11-25):**

* **Archetype:** −1 is −12%, +1 is +3%, +2 is **+10%** (+7% until the element re-fit, 2026-11-25).
  Owner intent: −1 strong (disqualifies by score), +1 mild, +2 the full shill. +2 must outweigh
  the element bonus, so on its own boss archetype beats weakness ([ELEM-01], [SHILL-03]).
* **Fitting method:** a full-corpus sweep that refits calibration for each candidate, judged by
  bands and orderings, not absolute scores.
* **Why these values:** against −15/+3/+10, they put Sigrid on Horizon in Great (the owner's
  target), keep UCC anomaly and Girtablullu attack at Good or under, and inflate the anchors
  less.
* **−1 is −14% since 2026-11-29** (was −12%; SCORE-172). Yixuan on Discordant Solo drops to Good (317.5),
  while Sigrid on Horizon stays Great (322). The owner accepted the side effects: Severian to Good on
  Horizon (317) and Girtablullu (314), Yidhari to Good on Horizon, and the attack and rupture lines on
  Stagnant Aberrant to OK. Lenient mode charges −2 at the same value.
* **Stun role:** still on starting values, +3% for +1 and +2 and −10% for −1 and −2.

**Calibration anchors on totals** (owner): shill is an emergent mechanic, not an escape hatch, so
it is not excluded the way `favored` is. On the first run this moved the factors as simulated:
attack −4.2%, anomaly −7.0%, rupture +1.4%.

### [SHILL-03] On its own +2 boss, a carry pays part of its off-element penalty

`OFF_ELEMENT_SHILL_WAIVER` (0.2 since 2026-11-29; 0.5 before): in `teamElementFactor`, an off-element
primary carry whose archetype the boss rates +2 pays 80% of the off-element share. Its rating's factor applies as usual.
Sub-DPS, other ratings and on-element carries are untouched.

**Why (owner, 2026-11-25).** In ZZZ, being on-archetype matters more than being on-weakness. On
Miasma Priest (weak to ether, rupture +2), the off-element rupture carries were under on-element
outsiders (Pyrois, Aria) because element outweighed archetype about 4:1. Re-fitted together with
[ELEM-01] (0.12 → 0.08) and +2 at 10%.

**Lowered to a quarter (2026-11-29, SCORE-174).** At half, off-element carries on their own +2 boss kept
Excellent the owner disagreed with: Evelyn on Revenant and Yixuan on Wandering Hunter. The rupture no-fuss
change [COMP-05] had already lifted Starlight Billy and Banyue on Priest, so half was no longer what held Priest:

| Carry | Waiver 0.5 | Waiver 0.25 |
|----|----|----|
| Evelyn, Revenant | 355 Excellent | 349 Great |
| Yixuan, Hunter (off-element) | 359 Excellent | 352 Great |
| Starlight Billy, Priest | 363 Excellent | 355 Excellent |
| Banyue / Pyrois, Priest | 355 Excellent / 344 Great | 348 / 344, both Great |
| Claret, Knot (armorer +2) | 354 Excellent | 347 Great |
| Miyabi, Fiend | 360 Excellent | 353.4 Excellent, 0.1 over |

Priest lands on the owner's table below. At 0 the waiver drops Billy out of Excellent on Priest.

**Then to a fifth (owner, same day)** for Miyabi on Fiend: 353.4 → 352.1 Great. Two other carries slip a band
on Blasphemer: Alice 319.1 Great → 317.9 Good, and Yanagi 292.3 Good → 291.1 OK. Billy on Priest stays
Excellent (353.9).

**Why half, not full (2026-11-25).** The owner's principle is archetype over element *across* archetypes. With
the full waiver, element nearly stopped separating two carries of the shilled archetype: Miyabi
lines rose against on-element anomaly on Fiend and Girtablullu, and Alice on Solo (rankings TESTs 28,
47, 83 and 90). At half, those orderings hold. Priest stays where the owner wants it in bands:

| Carry on Priest | Band |
|----|----|
| Yixuan | Excellent |
| Aria | Excellent |
| Starlight Billy | Excellent (Aria about 4 ahead in the same band; accepted, they are about equal in practice) |
| Pyrois | Great |
| Banyue | Great (level with Pyrois) |

**The package landed in four measured steps** (element rate, waiver, +2 value, anomaly target), each
with its predicted movers checked against `score-delta`. Every exception was a Bad-band row where a
negative part of the score flips the factor's direction. Pinned by mechanics TEST 64 (f).

### [SHILL-04] On a wind-state boss, an anomaly carry that can't use the state is rated −1

`OFF_STATE_ANOMALY_RATING` (−1): in `computeShillFactor`, on an `anomaly:state: wind` boss, an anomaly
primary carry whose own element makes a sub-threshold vortex (stored tier below `VORTEX_PRIMARY_MIN`) is
rated anomaly −1 there instead of the boss's rating. Wind and lumen carries are excluded: they don't react
with the state. Today it touches only Miyabi (frost, 0.8) on Scorched Horizon.

**Why (owner, 2026-11-26).** Horizon is Promeia's release boss, built to block Miyabi: her frost doesn't
detonate with wind, and her disorders are shut off. That's the anomaly-reaction equivalent of resistance,
the inverse of SCORE-173. "Less credit" isn't enough; the play should be actively discouraged, like a
cohesion hit. The boss's anomaly +2 rewards vortex anomaly, so a carry who can't vortex is off-archetype for
it in practice, and −1 is the existing "disqualified by score" level.

**Measured.** 158 rows moved, every one a Horizon team with Miyabi as primary carry; 0 exceptions (4
already non-viable rows moved toward 0). Nangong/Miyabi/Astra 350 Great → 291 OK. Promeia/Remielle/Vivian
stays 433.
