# `buffs` and `debuffs`

What a unit does for its teammates, and what it does to the enemy. For which weight a given
in-game value should get, see [buff weights](buff-weights.md).

**Buff keys:** `atk`, `buildup`, `anomaly:<element>`, `anomaly-crit:<element>`, `aftershock`, `abloom`, `chain`, `chains`, `sheer`,
`laceration`, `pen`, `def`, `stun-multiplier`, `cr`, `cd`, `dmg`, `disorders`, `vortex`, plus
element names.

**Debuff keys:** `defense`, `recovery`, `dmg`, plus element names.

## Six senses of "anomaly"

The stem is overloaded and easy to misread. All six are distinct:

| Key | Means |
|----|----|
| `buffs.buildup` | Anomaly **buildup** — the rate at which procs accrue |
| `buffs["anomaly:<element>"]` | **Proc damage** of that element — Grace, Rina, Sunna (bare key) |
| `buffs["anomaly-crit:<element>"]` | Anomaly **damage** of that element can crit — Jane (physical), Phoenix (bare key). See `[BUFF-10]` |
| `mechanics.stats.am` / `.ap` | The **stat levels** this unit has. See [stats](stats.md) |
| `utility["anomaly:<element>"]` | Extra procs **produced** |
| `scaling.anomaly` | Procs **needed** |

Buildup has its own key, not `buffs.anomaly`, because `:` is a **classifier** in this data model:
`anomaly:wind` and `anomaly:electric` are both anomalies, so the bare `buffs.anomaly` means proc
damage of any element and cannot also mean buildup.

The two anomaly stats do different jobs and the distinction is load-bearing:

* **Anomaly Mastery** raises the buildup *rate* — how fast you reach a proc.
* **Anomaly Proficiency** determines how much *damage* a proc does.

Buildup is derived from Mastery without being identical to it, the same way damage is derived
from ATK. Buildup and quantity are causally connected — more buildup means more procs — but
only up to a point, because non-polarity procs are cooldown-gated in game.

## `vortex` is excluded from cohesion

One buff key behaves unlike the rest. `vortex` — Jane Doe's retroactive vortex crit,
generalised — is a contextual bonus. It scores only when consumers actually generate vortex in
that fight, scaled by tier, and it carries **no cohesion penalty when it does not apply**.

## Baseline buffs, and why rarity is not importance

The baseline buff keys are `atk` and `sheer`. At annotation weight 3 or more they are
*flagship-eligible*: if one of them lands on an actual damage dealer, the unit's flagship
offering has landed, whatever else missed.

Almost every S-rank support buffs ATK at weight 3, so ATK is **not what discriminates** between
two supports. You pick Yuzuha over Astra on crit damage, or on anomaly and disorder buffs;
never on ATK.

But common is not the same as unimportant. ATK is the baseline every support is paid for, and a
support whose ATK buff does not reach the carry has had the rug pulled out from under it.
`sheer` is the rupture-side equivalent — Lucia carries `sheer: 3` and no ATK at all.

So there are two questions, and they need different answers:

| Question | Answered by |
|----|----|
| Which support is best on this team? | The discriminating buffs |
| Is this support doing their job at all? | The baseline |

The flagship test asks the second one. Weight 3 is the bar in **both** directions — Pan Yinhu's
`sheer: 2` is a token amount and does not qualify, so he stays useless on an attack team.

## Buff relevance

Buff relevance is where the role asymmetries live:

| Consumer | Effect |
|----|----|
| Rupture | Reduced ATK efficiency |
| Armorer | **Zero** ATK efficiency |
| Anomaly | Low CR and CD relevance — their damage comes from ATK, AP and reactions, not crits |

Miyabi is the exception to the anomaly rule: she has effectively 100% crit rate and explicit
`scaling.cr` and `scaling.cd`, so both are fully valuable to her. Note that the exception is
**declared in her data**, never special-cased by name. 

`disorders` are always relevant to anomaly-role units, and relevant to others only
if they carry matching damage types.

Generic `dmg` is a universal multiplier relevant to every carry, and counts in
[cohesion](../engine/cohesion.md) like any other buff; a support whose designed buffs miss is
caught by the baseline rule above, not by hiding `dmg`. Debuff-side `dmg` is worth slightly less
than buff-side: a buff helps against every enemy, a debuff marks only one. That is irrelevant on
single-target Deadly Assault and real on Shiyu Defense.

### Relevance is combined across the team as a MAX, never an average

The question is "did anybody here want this", not "how much of the roster wanted it".
Averaging punishes a support for the composition of her own team: Astra's `dmg` would be charged
0.50 beside Evelyn and Norma the stunner, half credit for a buff that fully landed on the only
unit it could land on.

A **DPS** supplier is judged on its own path, by its `scaling.buffs` weight: weight 3 still
averages over every teammate (SAnby really wants Orphie), below 3 takes the max over damage
dealers. See `[COH-05]` in [cohesion](../engine/cohesion.md).

## Two things the flagship test requires

**It must reach an actual damage dealer.** Non-carry teammates get half credit for scoring
purposes, and half credit lands exactly on the 0.5 threshold. Judging the flagship on the
team-wide figure would let a support "do her job" by buffing the stunner.

**A declared conditional overrides everything.** If a buff is written as
`buffs.<key>.cases` — Remielle's gated ATK — the designer gated it deliberately, so it is the
unit's identity by construction. See [predicates](predicates.md).

## Who receives a buff: `target`

By default, a buff goes to the unit's **teammates** and never to the unit itself. Some kits buff
their owner instead. Severian is the first: when another teammate is wind, *he* gets +30% DMG. Roxy does not get it, and neither does his support.

That is written on the buff spec, the same way `optional` is:

```json
"buffs": {
  "dmg": {
    "target": "self",
    "cases": [
      { "when": { "countTag": "wind", "minCount": 2 }, "value": 3 },
      { "value": 0 }
    ]
  }
}
```

| `target` | Who receives it |
|----|----|
| *(absent)* | Teammates only (the default) |
| `"self"` | The declaring unit only |

Nothing else is defined. `"all"` (teammates **and** self) is the natural next value, and is also
the way around the one limit here: a key holds one spec, so a unit cannot give teammates `cd`
**and** give itself `cd` today.

The unconditional form is `{ "target": "self", "value": 2 }`.

What a self-targeted buff does, and does not do:

| | |
|----|----|
| Pays its owner | Exactly what the same buff from a teammate would pay |
| Reaches teammates | Never |
| Counts in the owner's buff utilisation | No — it is not something the unit brings to the team |
| Charged when it does not fire | No. Severian without a wind teammate simply lacks the bonus |
| Shown on the character summary | No. The free-form description is where a human notes it |

Only crit rate, crit damage and generic damage (`dmg`) can be self-targeted for now. Any other key, an unknown `target`,
or `optional` on a self-targeted buff throws rather than scoring silently as 0. See `[BUFF-09]`.

## Code notes

### [BUFF-01] Supplier buffs a damage type the consumer deals

`MULT.DAMAGE_TYPE_BUFF` prices a supplier buffing a damage type the consumer actually deals —
Orphie's `buffs.aftershock` landing on Trigger's `damage.aftershock`. It is a BUFF channel, not a
provision or need channel: the supplier side reads `buffs`, the consumer side reads `damage`, and
no `scaling.<type>` is involved. Do not rename it back to `DAMAGE_NEED`; that name made it read
like the provision channel.

### [BUFF-02] Anomaly crit-damage efficiency is 30%, not 0%

Anomaly damage does not crit (Phoenix and Jane aside, `[BUFF-10]`), so a CD buff on an anomaly
agent reaches only their side direct damage — mostly, not entirely, wasted.
`ANOMALY_CRIT_DMG_EFFICIENCY` is 0.3 by owner ruling: what matters is that it is not zero, and the
exact figure is not worth a corpus-wide move.

An anomaly agent that annotates `scaling.cd` short-circuits to full value before this applies
(Miyabi: `cr: 3, cd: 3`). Annotate the unit; never special-case one by name. `resolveBaselineWeight`
(L4) and `getBuffRelevance` (cohesion) share the one constant so they cannot drift.

### [BUFF-03] Chain damage buff is priced on its own dial, not the provision rate

Koleda's and Ju Fufu's `buffs.chains` multiplies the chains a carry already has, so unlike a chain
*provision* (Astra, Norma handing out extra chain attacks) it lands on EVERY DPS —
`getChainMagnitude`'s unannotated baseline is 1.0, rising to 1.45 for the hardest-hitting carries.

It has its own `MULT.CHAINS_BUFF` dial (scaled by the carry's chain centrality since 2026-11-18, [BUFF-18]), separate from `MULT.CHAINS_PROVISION` (3.0 since
2026-11-17, [SCORE-156]): one prices extra chain attacks, the other a percentage on every chain the
carry already throws.

**Priced by percentage, not linearly in weight.** The weights are an ordinal scale for Chain DMG
percentages: 1 = 20%, 2 = 25%, 3 = 30% (Ju Fufu at P6), 4 = 35% (Koleda, at every potential; see
[buff weights](buff-weights.md)). `CHAIN_BUFF_WORTH` maps them to 1.0 / 1.25 / 1.5 / 1.75, relative
to 20%. The 30% rung was added on 2026-11-17, when Ju Fufu's P6 30% had been riding Koleda's 35%:
Koleda moved 3 → 4 (no score change) and weight 3 dropped to 1.5 (7,271 Ju Fufu rows down, no others). Paying the raw weight made Koleda worth 3× Ju Fufu instead of 1.75×, which is what kept Koleda
above Ju Fufu for Evelyn. (Weight 3 was first taken as 30%, worth 1.5; the owner's lookup on
2026-11-03 corrected it to 35%, which moved 5,739 Koleda rows up and no others.)

`MULT.CHAINS_BUFF` moved from 8 to **10** with it. Koleda's chain credit fell by 6.25 per unit of
chain magnitude (her largest drop is −22.9, on `Koleda/Norma/Pyrois`, where two consumers
carry `damage.chain: 3`), and Ju Fufu's rose by 2. Owner rulings on the fallout: Ju Fufu now
beats Koleda for Evelyn on Pompey and the neutral boss. Koleda > Trigger for Evelyn holds on
Pompey, where Trigger is resisted, and may flip on the neutral boss. Pinned by mechanics TEST 59 
and rankings TEST 7.

### [BUFF-11] A chain buff reaches a sub-DPS stunner at the sub-DPS share

A consumer without a real DPS role (a sub-DPS stunner: Norma, Roxy) takes `buffs.chains` at
`CD_WEAK_SUBDPS_SHARE` (0.6), the 17/28 sub-DPS ratio the crit weakness uses. Chain magnitude
ignores role, so Norma's `damage.chain: 3` made Koleda pay more into her than into any carry, and
put `Koleda/Norma/Hugo` above `Norma/Roxy/Hugo` as Hugo's best Revenant team.

Owner: Koleda + Norma is a good way to squeeze extra damage out of Norma, but not 35 points of it.
Zero gives the same Hugo ladders but would erase a real interaction to fix someone else's ranking.
`MULT.CHAINS_BUFF` itself is settled separately (see [known pitfalls](../notes/known-pitfalls.md)).
Pinned by mechanics TEST 48.

### [BUFF-04] BUFF_IMPACT is one table, sourced from MULT

`BUFF_IMPACT` answers "how much damage is one point of this buff worth" for both the L4 damage
layer and cohesion, sourced from `MULT`, so the two cannot disagree. A separate cohesion table
once charged `laceration` at 2 against L4's 6, measuring Koleda's defining buff at a third of its
value. A load-time assertion fails if a stat-buff key is added without a price, rather than
silently pricing it at 2.

### [BUFF-05] The three senses of an anomaly buff, and the bare key

Three different keys, deliberately not one:

| key | means |
|----|----|
| `buffs.buildup` | anomaly buildup **rate** |
| `buffs["anomaly:<element>"]` | **proc damage** of that element |
| `buffs.anomaly` | proc damage of **any** element |

Three silent traps sit on the bare key (Phoenix uses it):

* **`'anomaly'.slice('anomaly:'.length)` is `''`, not `'anomaly'`.** Two sites do this. Removing
  the bare-key guard without an explicit branch makes it match an element nobody has — it
  compiles, the tests pass, and the feature does nothing.
* **`teamProcDamageBuff` iterates raw values** and `w()` returns 0 for an object, so a
  `{ cases: [...] }` spec would be dropped. It resolves the spec.
* **`getBuffRelevance` must widen to the bare key**, or a bare-key buff is charged at relevance 0
  in cohesion.

Gated on the **team** landing the element rather than on the consumer's own element: the buff is
partly about the state of the target, so a teammate hitting an afflicted enemy benefits. That is
what pays Harumasa in a monoshock team. Two exceptions carve out of it — `[LUM-02]` and the wind
enabler in `[VTX-05]`.

**A consumer already reacting with wind is skipped**, because their proc damage is realised as
vortex and the vortex payout amplifies itself by this same buff. Paying here too would count one
buff twice on the same damage.

### [BUFF-06] A damage-type buff is rated by how central the type is to its kit

`DAMAGE_TYPE_BUFF_RATE` overrides the flat `MULT.DAMAGE_TYPE_BUFF` per type, and `abloom` sits
below the default. SAnby's aftershock buff is what her teams are **built around**; Promeia's
abloom buff is a perk that makes her pleasant alongside Vivian and Burnice. At the flat rate it
was worth 18 raw into Velina, for a mechanic nobody builds a team around.

> **A measurement trap.** Deleting the buff outright reads as **−376 points**, which is not its
> value. Promeia declares no other buff, so removing it leaves her supplying nothing at all and
> trips a separate "expected to supply something, supplied nothing" cohesion penalty. Never
> measure a unit's only buff by deleting it — vary its weight.

### [BUFF-07] Three anomaly buffs, three gates, all flat

`buffs.buildup`, `buffs.disorders` and `buffs.vortex` each ask one question about the consumer
**on this team**, then pay a flat amount:

| buff | gate |
|----|----|
| `buildup` | does the consumer proc anomalies at all |
| `disorders` | can the consumer contribute to a **disorder** here |
| `vortex` | can the consumer contribute to a **vortex** here |

The consumer weight is a constant, `ANOMALY_BUFF_CONSUMER_WEIGHT`, not read from the consumer's
`scaling.am`/`scaling.ap`: `scaling.am` means "I convert Mastery into Proficiency", not "buildup
buffs are valuable to me", and a per-consumer multiplier corresponded to nothing in the game.
**It is deliberately kept out of** `MULT.BUILDUP_BUFF`: that constant is shared with `BUFF_IMPACT`
(`[BUFF-04]`), and folding it in made a buff that lands on nobody twice as expensive to whiff — it
cost `Nangong/Ye Shunguang/Sunna` **99 points**.

**Lumen never receives a buildup buff.** It buffs how fast procs land, and Remielle fills no
gauge and procs nothing — there is no rate to raise, even though she is anomaly-*tagged*. Same
ruling as `[LUM-02]`, different key. Pinned by mechanics TEST 31.

**Buildup does NOT scale by how much damage the consumer deals**, and this is settled — do not
re-open it. `atk` twenty lines away *is* damage-scaled, so the asymmetry looks like an oversight
and is not. Owner: buildup defines proc **rate**, not damage, and it helps an anomaly teammate
standing beside Harumasa, who only cares about the *number* of procs his teammates land. When a
pseudo-anomaly support collected a full carry's buildup value, the bug was the promotion, not the
pricing. See `[PRED-02]`.

`buffs.vortex` is **flat**, not tier-scaled. Owner: Velina's vortex buff raises the final
post-calculation damage of the vortex regardless of how it was caused. Tier-scaling it charged
the element a third time and the consumer's Mastery appetite a second.

### [BUFF-08] A proc-damage buff landing on its own owner counts at 15%

`SELF_PROC_BUFF_SHARE` discounts the part of `teamProcDamageBuff` that comes from the consumer's
own kit, where the buff scales that consumer's own vortex.

A supplier is normally not its own consumer (`[ULT-01]`; declared exception `target: "self"`,
`[BUFF-09]`). The vortex payout breaks the rule because Jane really does buff her own assault
procs in game, but a unit's own damage is already priced through AP and proc rate.

In `Alice/Jane/Yuzuha` Jane's buff lands on a second physical agent at full value. Beside Remielle
and Velina it lands on nobody, and undiscounted, Jane's whole lead over Burnice was self-buffing —
at `PROC_BUFF_VORTEX_SCALE: 0` the two were identical to the decimal.

**The value is not anchored.** 0.15 is where the Burnice/Jane rung lands; 0.0 is arguably more
principled. Owner call, recorded as a known weakness.

### [BUFF-09] A self-targeted buff is split off once, and priced like a teammate's

**The Severian case.** His passive gives *himself* +30% `dmg` beside another wind unit. The L4
pair loop never pairs a unit with itself, and a conditional `stats` or `scaling` value reads as 0,
so neither could express it.

**Split once, where every reader already looks.** `buffs` is read raw in 19 places in the scorer,
so rather than teach each to skip a self spec, the `UnitContext` constructor splits the map:
`mechanics.buffs` holds only teammate buffs and the self specs move to `_selfBuffSpecs`. The pull
engine and UI work on raw units and go through `getTeammateBuffs` / `getSelfBuffSpecs`; otherwise
the pull engine would read his wind case as a team need and tell a Severian owner to pull Roxy or
Velina first.

**Priced like a teammate's, by one function.** `priceStatBuff` prices a crit or generic-damage
buff whoever supplies it. The self term lands in the owner's incoming L4 total, before
codependency, diametric and the boss-element modifier, so it scales exactly as Roxy's damage buff.

Roxy over Norma on wind-weak bosses holds (rankings TEST 95); Roxy comparable to Norma on neutral
does not, and by owner decision that is not tracked as an issue.

Pinned by mechanics TEST 36 (equivalence: Roxy's damage buff +3 pays Severian exactly what his
self term does) and recommendations TEST 47 (pull-engine half).

### [BUFF-10] Anomaly crit is a property of anomaly damage, not a proc-damage buff

`buffs["anomaly-crit"]` (Phoenix, every element) and `buffs["anomaly-crit:physical"]` (Jane) let
anomaly **damage** of the covered element crit at a fixed rate: 40% for Phoenix (25% base, 15%
from her additional ability), 30% for Jane. Rina, Grace and Sunna buff proc damage instead
(`anomaly:<element>`). Both families go through `parseAnomalyBuffKey`, which owns the bare-key
trap of `[BUFF-05]`.

* **Only covered anomaly damage.** A teammate is paid only if it procs a covered element itself:
  Jane's crit reaches Alice and Piper, not Vivian or a support hitting a physically afflicted
  target. (The proc-damage key does pay those.)
* **Disorders cut it**, since a disorder consumes the proc: the pair payment is multiplied by
  `computeProcPersistence`. A vortex keeps the proc standing, so the vortex payout scales by the
  crit through `teamProcDamageBuff`, as for a proc-damage buff.
* **Luminize, the one exception to `[LUM-02]`.** Remielle's luminize hits count as anomaly damage
  of her morph target, so a covering crit pays `MULT.ANOMALY_CRIT_LUMINIZE` per point of
  `damage.luminize`/3, with no disorder cut.
* **Self, outside a vortex**, at `SELF_PROC_BUFF_SHARE` (`[BUFF-08]`), with the disorder cut.
* **Cohesion.** Both declare `scaling.buffs` (Phoenix 3, Jane 1), so a crit landing on nobody is
  charged. Relevance follows the same reach; a wind teammate counts when the team keeps a covered
  proc standing, because the crit lands on its vortexes — the Jane/Velina synergy.

Rankings TEST 93 was re-ruled for this. On Girtablullu Jane's crit reaches only Velina, and she
sits 0.4 above Yanagi in TEST 90 — that rung is fragile.

A `buffs.luminize` key was considered and rejected. It would render as a Luminize buff, which
the kit does not have, and would pose as a damage-type buff.

### [BUFF-12] A wind or lumen consumer cannot use a disorder buff; polarity can

`getBuffRelevance('disorders')` — cohesion's view of whether a disorder buff found a user —
returns 0 for a wind consumer: a wind proc makes a **vortex** in place of a disorder. The
`[BUFF-07]` payment gate already knows that through the reaction set; this makes cohesion agree,
so a disorder buff landing on nobody beside Velina is charged.

**Lumen is excluded the same way.** Remielle procs nothing (`[LUM-02]`), so she cannot contribute
to a disorder, though her `anomaly` tag would otherwise read relevance 1 — which held
`Kafka/Remielle/Velina` up with Remielle as Kafka's only consumer. Pinned by mechanics TEST 56.

The check reads the consumer's **native** `wind` tag, not `getElement`, because a lumen unit
reports its morph target as its element during morph scoring.

**Polarity is the exception, and it is checked first.** A polarity disorder is granted, not
reacted, so it still happens under a vortex (owner ruling). A consumer that declares
`damage.polarity` or `damage.disorders` keeps relevance 1 whatever its element.

It only bites where cohesion charges a whiff at all, i.e. a supplier with `scaling.buffs` — Kafka,
and Yanagi at 1 (`[COH-05]`).

It does **not** make Kafka and Velina a bad pair everywhere: the vortex payout keeps
Kafka/Velina/Yuzuha ahead of Kafka/Vivian/Yuzuha on wind-favourable and neutral bosses, while on
the disorder-weak Butcher the Vivian line leads. The cohesion fixture entry
`kafka-disorder-buff-whiffs-beside-velina` pins that margin.

### [BUFF-13] Ultimate-damage buff (`buffs.ultimates`), priced by frequency and role

Ju Fufu's Tiger's Roar gives every teammate Ultimate DMG +40% (her live Core; P6 adds more). It
was never modelled — nor her Chain DMG +20% — and `synergy.tags: ["rupture"]` (+15 per rupture
teammate) had been standing in for the missing credit. Both buffs are now real and the tag is gone.

`buffs.ultimates` is a **buff on ultimates the carry already throws**, like Koleda's
`buffs.chains` (`[BUFF-03]`), never an ultimate *provision* — it is in
`PROVISION_KEYS_BUFFED_AS_DAMAGE`, and the pull engine excludes it from need supply.

`value = weight × worth × MULT.ULTIMATES_BUFF × share`, per consumer:

* **worth** — by **frequency, not size**: `ULT_BUFF_WORTH` 1.0 for any damaging ultimate whatever
  its `ultimate:strong` level, 0.25 for a weak-only ultimate (owner: something, but very small),
  ×`ULT_BUFF_DOUBLE_FACTOR` (2) for `ultimate:double`. The buff adds a fixed percentage on top of an
  ultimate whose size the carry's own burst score already pays for. Scaling the buff by that size
  credited the partner for the carry's own strength (owner: YSG's double ultimate is strong with
  or without Ju Fufu). More ultimates mean more times the buff lands, so the double still pays ×2.
  The ×2 mirrors `getMaxBurstWeight`'s flag reading; ENG-011 stays deferred.
  The earlier magnitude table (strong 3 → 1.5) is gone.
* **share** (owner rule, `ultimateBuffShare`): 1.0 DPS or sub-DPS · 0.85 an effective stunner
  (Caesar included) · 0.5 a support or defense unit with `ultimate:strong ≥ 2` (Rina) · 0.35 one
  with a declared `stats.atk` or basic damage (Lucia, Robin, Soukaku, Sunna, Yuzuha, Zhao) · 0
  otherwise. The same share is its cohesion relevance.
* **`MULT.ULTIMATES_BUFF` = 1**. Ju Fufu's weight was 2 for the pre-P6 +40%; at P6 (3.4) it is 4 for
  +65%. The ladders it moved are awaiting the owner's ruling (see the 3.4 spec). The binding ladder was
  TEST 4 on Nightmare: Ju Fufu/YSG/Sunna must stay under YSG/Astra/Sunna and Ju Fufu/YSG/Zhao
  under YSG/Zhao/Astra, even with [PIPE-05](../engine/layers.md#pipe-05-a-stunner-beside-a-stunless-carry-holds-a-second-supports-slot)
  in place. At 1.5 Ju Fufu/YSG/Zhao ties YSG/Zhao/Astra. The 3 first proposed broke TESTs 3, 4
  and 7.
* **Settled (2026-11-03):** TEST 3 no longer compares Dialyn with Ju Fufu on SAnby/Orphie (owner:
  too little playtest data); only Trigger above Ju Fufu is pinned. Ju Fufu's rupture positions moved
  from TEST 105 to the per-carry ladders, TESTs 107–110, which the owner accepted as measured.

Like `chains`, it carries no `BUFF_IMPACT` entry, so cohesion prices it at `IMPACT_UNIT`.

Measured (at the original magnitude pricing), step by step, each with zero exceptions: removing the tag moved 1,919 Ju Fufu rows
(down, up to 15); `chains: 1` and `chain:extra: 1` moved 7,157 (up, median +6.8; `chain:extra` on
its own moves nothing, since a stunner's own burst is not priced); `ultimates: 2` moved 7,191
(up, median +7.2). Across every boss and attack/rupture carry, only four best teams changed, each
by under 1 point except Pyrois on Horizon (+5, where the wind state switches on her strong double
ultimate). Mechanics TEST 59 pins the pricing; rankings TEST 105 pins the YSG position across YSG bosses and TESTs 107–110 the
rupture ladders. The Roxy-beside-rupture question this raised was resolved as working as intended:
[SCORE-149](../issues/resolved/SCORE-149-HIGH-roxy-trails-ju-fufu-beside-rupture-carries.md).

### [BUFF-14] A weight-1 damage tag is a third of a recipient

In `getBuffRelevance`, a teammate's damage-type buff (aftershock, etc.) lands fully on a consumer
whose matching `damage` tag is weight 2 or more, and at **1/3** on a weight-1 (`true`) tag. L4
already prices the same fact linearly (`buffWeight × dw × rate`), so a weight-1 recipient earns a
third of a weight-3 one there; utilization and cohesion now read it the same way. It was 0.5.

**Why it surfaced.** Ju Fufu's token `aftershock: true` lifted SAnby's defining aftershock buff
from 0.82 to 0.91 utilization beside Orphie, worth about 7.5 through cohesion and 4 in L2. That
was the margin by which Ju Fufu/SAnby/Orphie beat Dialyn/SAnby/Orphie (rankings TEST 3).

**Measured**, zero exceptions, 1,089 rows, none up:
* **Orphie + Harumasa, up to −55** (151 rows). Orphie's flagship aftershock buff reaches only
  Harumasa's weight-1 aftershock, now under `FLAGSHIP_LAND_THRESHOLD`, so it no longer counts as
  landed. Owner: a correction of an earlier overprice; Trigger/Harumasa/Orphie at 276 on UCC sits
  in the OK band, where it belongs.
* SAnby beside Ju Fufu, Harumasa, Lucia, Yuzuha or Grace: under 5.
* Abloom is unaffected: `abloom` has its own branch (any abloom damage is a full recipient), so
  Promeia's buff into Burnice and Grace does not move.

TEST 3 holds by 0.6 (Dialyn 368.8, Ju Fufu 368.2 on UCC). Pinned by mechanics TEST 56 (d).

### [BUFF-15] A stun multiplier is priced by its percentage, not its weight

Stun-multiplier weights step 5% each: 1 = 25%, 2 = 30%, 3 = 35%, 4 = about 42.5% (Qingyi; see
[buff weights](buff-weights.md)). `stunMultiplierWeight` converts the declared weight to an
effective weight of percentage / 15, so weight 2 (30%) stays exactly 2 and every 30% stunner is
unchanged. Paying the raw weight would make Trigger's 35% worth 50% more than a 30% stunner, when
it is about 17% more.

The effective weight feeds the L4 stun-multiplier credit, `getStunInfraWeight` (and so stun-infra
and stun-emergence), and the pull engine's stunner fit. Cohesion still reads the raw weight,
because there it only ranks a supplier's own offerings against each other.

Measured with zero exceptions: 18,905 rows moved, all containing Trigger, Lycaon or Qingyi, the
three suppliers above 30%.

### [BUFF-16] Flat ATK is priced as its own damage multiplier

`MULT.ATK_BUFF` moved from 0.7 to **1.4** (2026-11-03). Flat ATK multiplies everything a carry
does: +1000–1200 on a typical carry (around 3,400 ATK) is roughly +35% damage. At 0.7 a weight-3
ATK buff earned 2.1 into an attacker, less than a +20% general damage buff (3.0) and half a
+30–35% crit damage buff (4.2), which inverted the real order. Owner: go bold while the weights
are being corrected anyway.

Measured: 43,879 of 197,186 rows moved, as expected for the most common buff in the game. Price
2.1 was also tried and broke TESTs 18, 74 and 95.

**Open: crit damage looks overpriced.** Per weight, crit damage pays 0.7 × relevance 2 = 1.4 into
an attacker, against 1.5 for general damage. But +30% crit damage on a carry at around 70–75% crit
rate and 180–200% crit damage is only about +10% damage. General damage is a true final multiplier
(owner: "+20% is +20%"). Deferred as [SCORE-150](../issues/deferred/SCORE-150-MEDIUM-crit-damage-buff-looks-overpriced.md).

### [BUFF-17] A stunless carry keeps 0.7 of a chain-damage buff

Owner (2026-11-17): on a stunless team (Ye Shunguang) stuns rarely happen; the stunner is
fielded for its buffs and ultimate provision, and the carry has the stun multiplier anyway. 
Chain attacks only naturally follow a stun, and stunless teams rarely waste time stunning -
so a chain-damage buff (`buffs.chains`: Ju Fufu, Koleda) lands on less. `STUNLESS_CHAIN_BUFF_SHARE` 
is **0.7**. It was 0.25 first; 0.7 is the smallest share that keeps the owner's Nightmare 
ladder (rankings TEST 4: Dialyn/YSG/Zhao > … > Ju Fufu/YSG/Sunna > Dialyn/YSG/Astra) 
while Ju Fufu/YSG/Sunna still sits under YSG/Zhao/Sunna on every YSG boss (TEST 105). 
Note that provisioned chains - i.e. from Astra's ultimate or from Norma's quick-assist upgrade - 
are chains provided independent of stun and are not impacted by stunless teams. Nonetheless, statistically 
speaking, the chain buff credit for stunless teams is amortized to a lower value because of its reduced 
likelihood of occurring. Similarly, a stunless team with a stunner, such as adding Dialyn for free ultimates,
Ju Fufu for ultimate buffs, Trigger for extra off-field aftershock damage - would still naturally 
produce stuns on a stunless team; it's just that the strategy of the team de-emphasizes stuns and so 
these stunners are present for reasons other than providing stuns; hence the lower rate still makes sense.

### [BUFF-18] A chain-damage buff scales with the carry's chain centrality

A percentage chain buff (`buffs.chains`: Ju Fufu, Koleda) adds that percentage to every chain the
carry already throws, so it is worth more to a carry built around chains. `scaling.chains` declares
exactly that centrality (owner, 2026-11-17), so the buff is multiplied by `CHAIN_BUFF_CENTRALITY`:
**0.7 / 0.8 / 0.9 / 1.0** at `scaling.chains` 0 / 1 / 2 / 3 (owner, 2026-11-18, [SCORE-158]).
Evelyn and Sigrid keep the full buff; Severian, Soldier 11 and Hugo get 0.7. `MULT.CHAINS_BUFF`
stays at 10.

**Why not a flat cut.** Before this, Ju Fufu's 30% buff paid Severian 21.8 against Norma's two whole
free chains at 8.7. Cutting `CHAINS_BUFF` to 6 fixed Severian but broke Ju Fufu beside Evelyn
(rankings TEST 7, the cohesion fixture), an older chain-centric carry her P6 is meant to revive.

**Why 0.7 at the bottom.** It is the highest base that still drops Ju Fufu to a minority of Severian's
matchups: at 0.75 Soldier 11 snapped back to 13 of 13 and Severian to 5 of 16. At 0.6–0.7, rankings
TESTs 4 and 71 hold. Mechanics TEST 27 pins magnitude × centrality and nothing else.
11,296 rows moved, all with Ju Fufu or Koleda, all down, 0 exceptions.

### [BUFF-19] Trigger's kit is modeled with two stand-ins: an always-on damage buff and `damage.basic: 2.5`

Neither field is in Trigger's kit text. Both are the closest thing the engine has to what her kit does.

**`buffs.dmg: 3`.** Trigger's +35% stun multiplier is one buff. Unlike everyone else's, it also applies outside
stun (owner, 2026-12-01). The engine prices `stun-multiplier` as damage *during* stun windows only. So the part
that applies outside stun is declared as a general damage buff at the weight a +35% `dmg` buff gets (Koleda).
Her `stun-multiplier: 3` stays for the stun window. The two cover different stretches of the fight, so nothing is
paid twice. Don't remove the `dmg` entry because her kit text never mentions a damage buff: in effect it is one.

**`damage.basic: 2.5`.** She deals real off-field aftershock damage: more than a stunner's default, less than
Norma or Roxy (owner, 2026-12-01: "almost a sub-DPS but not quite"). `damage.basic` sits between the stunner
default (2) and sub-DPS (3), and is paid through the same L2 line as Sunna's and Yuzuha's off-field attacks. It
isn't a literal mapping (her damage is aftershock, not basic attacks), but it's the field the engine reads for
"how much damage does this unit deal". It also scales aftershock buffs into her (Orphie) through the damage share.
**Why not 2.8:** it added about 2 raw to most Trigger teams but 6–7 to Trigger/Orphie/SAnby, widening SAnby's
neutral-boss lead over Seed. **Why not extend [COMP-04]:** that pays a stunner's *burst* (chains, ultimates), and
Trigger's damage is sustained aftershock.

Measured 2026-12-01 (SCORE-178): 8,581 rows moved, all with Trigger, all up, L2 and L4 only, 0 exceptions;
median +6.3, max +23.2 (Trigger/Orphie/SAnby). 17 near-zero junk teams became viable (e.g. Trigger/Hugo/Severian on Pompey).
