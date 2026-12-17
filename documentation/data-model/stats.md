# `mechanics.stats`

A unit's **stat line** — what it has, as distinct from what it needs (`scaling`) and what it
hands out (`buffs`).

Keys: `atk`, `def`, `hp`, `cr`, `cd`, `pen`, `shred`, `am`, `ap`. The canonical list is `STAT_KEYS` in
`constants.js`, and the pull engine reads the same list.

## Scale

The house 0–3 convention, **with half steps**, exactly like `tier`: enough to say Miyabi's Anomaly
Proficiency is low without saying it is absent.

A value **above 3** is legal for a unit deliberately off the conventional scale. Remielle's
`atk: 4` is the only one: her buff is 40% of her own ATK and needs 4,000 ATK to cap.

> **Half steps must only ever be used arithmetically.** Several scorer tables are
> integer-*indexed* with no fallback (`BURST_ULTIMATE`, `CHAIN_MAGNITUDE` and friends); a 2.5
> returns `undefined` and propagates `NaN`. Never key a table by a stat value.

## Defaults come from the CLASS, not the role

| | what it is | examples | carries stat defaults? |
|----|----|----|----|
| **Class** | the one thing a unit *is*; read from tags, never changes | attack, anomaly, rupture, armorer, stun, support, defense | **Yes** |
| **Role** | what a unit is *doing on this team*; a superset of classes | all of the above, plus `subdps`, plus pseudo-roles | **No** |

A stat line belongs to the unit, not the team: sub-DPS play changes damage dealt
(`BASIC_DAMAGE_BY_ROLE` has a `subdps` entry) but not ATK, so `STAT_BASELINE_BY_CLASS` has none. A
load-time assertion rejects non-class keys; "add the missing `subdps` row" is wrong.

### Always the NATIVE class, never a pseudo-role

Baselines read the unit's own class tag, **not** `getEffectiveRoles`: Soukaku beside Miyabi plays
an anomaly agent with a support's stat line. `getStatBaseline` takes no team and cannot vary by one.

A pseudo-role unit should **declare the overrides that matter** (Nangong and Soukaku do); a unit
that declares nothing takes its class row.

## Every anomaly agent declares `am` and `ap`

All native anomaly agents, plus pseudo-anomaly Nangong and Soukaku: they collect reaction credit,
so a default proficiency would make them behave like full anomaly agents.

## This is not `damage.basic`, and the two must not be collapsed

Nearly every S-rank support's buff is **computed from one of their own stats**, so their stat line
is the engine of what they hand out, not a claim about how hard they hit. Usually that stat is ATK,
which is why a support's ATK sits close to a carry's:

| unit | buff | needs |
|----|----|----|
| Remielle | +1600 ATK | 4,000 ATK (40% of her own) |
| Astra | +1200 ATK | 3,543 ATK |
| Yuzuha | +1200 ATK | 3,000 ATK |
| Sunna | +1050 ATK | 3,500 ATK |
| Soukaku | +1000 ATK | 20% of base, capped at 500, then doubled |
| Pan Yinhu | +540 sheer | 18% of base ATK |

`damage.basic` is the separate, very low modifier that turns that ATK into damage they personally
deal. `atk: 3` and `basic: 0` on the same unit are both correct.

### Two supports run on HP instead, and must override ATK down

| unit | buff | needs |
|----|----|----|
| Lucia | max sheer buff | 24,000 **HP** |
| Zhao | +1000 ATK | 27,000 **HP** |

Both carry an explicit `atk: 1, hp: 3` rather than inherit the ATK baseline. **A future support
whose buff runs off another stat needs the same override**; nothing will warn you.

The engine assumes these stats are maxed, so a buff weight encodes the capped value (Rina's Pen
Ratio buff maxes easily from equipment).

### Zeroes in the table are real, not gaps

`armorer.atk` is **literally zero**, as the character sheet shows: an armorer's page shows
Laceration where ATK would be. Armorer damage scales off DEF. Do not "fix" it to a small value.

### `pen` and `shred`: the unit's own defense bypass

Unlike the 0–3 stats, these are percentages at 10% per point. Only the defense-bypass model reads
them, for a DPS whose archetype the boss bars by defense [SHILL-06].

* **`pen`** is PEN ratio, as geared for endgame: the default loadout's PEN-ratio disc is in it.
  Nearly every unit's is 0, every class baseline included. Yanagi 3.5 (37%), Claret 2.5, Rina 6.5:
  the stat her squad `buffs.pen: 3` is computed from.
* **`shred`** is the unit's own defense shred or defense ignore, reaching its own damage only:
  Sunbringer 2, Ye Shunguang 2 (W1).

## The two anomaly stats

* **`am`** — Anomaly Mastery. Raises the buildup *rate*: how fast you reach a proc. Buildup
  itself is **derived**, not stored, the way `dmg` is derived from ATK.
* **`ap`** — Anomaly Proficiency. Determines how much *damage* a proc does.

Miyabi's buildup and proc damage run off crit, so her AP is genuinely low and she meshes badly
with vortex and Remielle, both AP-scaled.

**Declare the base, not the outcome.** Promeia's *base* AP is ordinary (`ap: 2`); her
`scaling.am: 3` converts Mastery into Proficiency for the rest. Alice and Vivian are the same shape.
Writing the finished number into the base would double-count the conversion.

* **Remielle's `am: 0`** is a fact, not a placeholder: lumen fills no anomaly gauge. Her `ap: 3`
  still matters, because Luminize multiplies her rebound by her own Proficiency.
* **Yanagi's `am: 1.5`**, below the anomaly baseline: her procs come from polarity rather than
  filling a gauge quickly, so a low buildup rate costs her little. Piper is the mirror at `am: 3`:
  spin-to-win applies physical anomalies fast. Her high `am` is a deliberate, harmless fiction:
  nothing in the game buffs Mastery directly, so its only job is to drive the derived buildup.

## Related

* [buffs and debuffs](buffs-and-debuffs.md) — the five senses of "anomaly".
* [scaling](scaling.md) — the need side, and why `scaling.am` is not `stats.am`.
* [anomaly reactions](../concepts/anomaly-reactions.md) — where AP is consumed.

## Code notes

### [AP-01] Effective Anomaly Proficiency is a property of the unit, not the team

`computeEffectiveAP` = base `ap` plus whatever the unit's **own** `scaling.am` converts from its
**own** `stats.am`. No teammate appears in it, because **nobody in the game hands anybody Anomaly
Mastery**; supports buff *buildup*, a different key. Rejected: summing team buildup into the pool,
because it gave Promeia, Alice and Vivian high Proficiency beside Remielle and Velina for no
in-game reason.

Aria keeps the two jobs of Mastery apart: `am: 3` with no `scaling.am`, so she converts
**nothing** and reads her base `ap` straight; her Mastery makes her proc faster instead
(`procRate`, `[AP-04]`). Miyabi is the same shape.

Her base is **3.75**, the highest on the roster, paired with `tier: 0.5`: half a tier less of a
unit, and a better proccer. See [adjudications](../notes/adjudications.md) for the ladder that
forced it and how narrow the window on that 3.75 is.

### [AP-02] Disorder damage reads proc damage; the disorder NEED does not

A disorder's damage comes off the combined damage of the two procs that made it, so the flat
"a disorder happened" bonus scales by `procDamageFactor`. Miyabi's procs run on crit rather than
Proficiency: the best disorder carry in the game and a poor vortex partner. The bonus also applies
to units that declare a `disorders` need; exempting them leaves the hardest-hitting procs earning
nothing.

**The need channel is deliberately NOT scaled by proc damage.** It prices the consumer's
*conversion* (Miyabi turning disorders into enhanced attacks), which depends on how many disorders
arrive, not how hard they hit. Scaling it zeroes a non-anomaly consumer with `ap: 0` (mechanics
TEST 17) and inverts the Yanagi/Burnice rung. Do not "fix" the asymmetry; it is the point.

### [AP-03] Luminize and Refringe scale on Proficiency, never on raw proc damage

Everything Remielle does reads Proficiency. Refringe boosts **every** anomaly proc, Miyabi's
crit-driven ones included, but the size follows the proc's AP, not its whole damage, so it raises
Miyabi's procs far less than anyone else's.

The reading blends presence with `apFactor`: a boost at all is worth something, and its size is
AP-scaled. Rejected: weighting by proc damage (makes Miyabi Remielle's **best** partner, the exact
inversion) and straight multiplication by `apFactor` (too sharp; costs `Miyabi/Remielle/Vivian` its
owner-stated number-two slot).

### [AP-04] Mastery is geometric, buildup buffs saturate, and the curve is anchored at 2

**Mastery** is bounded at 3, so it needs the right step size, not a saturating curve. Owner: high
Mastery lands roughly **20% more procs**. `MASTERY_STEP ** (am - 2)` gives `am 1.5 → 0.91`,
`2 → 1.00`, `2.5 → 1.10`, `3 → 1.20`. Rejected: an exponential `1 + H(1 - exp(-x/S))`, because a 20%
step needs a ceiling of 2.1 to 5.1, far past where frost would clear `VORTEX_PRIMARY_MIN` and
silently delete the wasted-vortex charge.

**Team buildup buffs** stack without limit, so they keep the saturating curve: non-polarity procs
are cooldown-gated, so buildup buys the first proc *sooner*, and a second buff is worth less.

**Anchored on a stock anomaly agent, not on zero:** dividing by the class `am` baseline puts it at
1.0 (roster roughly 0.84–1.13), symmetric with `apFactor` letting Miyabi read 0.50.

**Lumen is off this curve entirely.** Remielle's `am: 0` says she procs nothing; a rate below 1.0
would imply she procs slowly. `computeProcInput` returns null for her. See `[LUM-01]`.
