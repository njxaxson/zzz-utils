# `buffs` and `debuffs`

What a unit does for its teammates, and what it does to the enemy. For which weight a given
in-game value should get, see [buff weights](buff-weights.md).

**Buff keys:** `atk`, `buildup`, `anomaly:<element>`, `anomaly-crit:<element>`, `aftershock`, `abloom`, `chain`, `chains`, `sheer`,
`laceration`, `pen`, `def`, `stun-multiplier`, `cr`, `cd`, `dmg`, `disorders`, `vortex`, plus
element names.

**Debuff keys:** `defense`, `recovery`, `dmg`, plus element names.

## Six senses of "anomaly"

| Key | Means |
|----|----|
| `buffs.buildup` | Anomaly **buildup** — the rate at which procs accrue |
| `buffs["anomaly:<element>"]` | **Proc damage** of that element — Grace, Rina, Sunna (bare key) |
| `buffs["anomaly-crit:<element>"]` | Anomaly **damage** of that element can crit — Jane (physical), Phoenix (bare key). See `[BUFF-10]` |
| `mechanics.stats.am` / `.ap` | The **stat levels** this unit has. See [stats](stats.md) |
| `utility["anomaly:<element>"]` | Extra procs **produced** |
| `scaling.anomaly` | Procs **needed** |

Buildup has its own key because `:` is a **classifier**: the bare `buffs.anomaly` means proc
damage of any element and cannot also mean buildup.

* **Anomaly Mastery** raises the buildup *rate* — how fast you reach a proc.
* **Anomaly Proficiency** determines how much *damage* a proc does.

More buildup means more procs only up to a point, because non-polarity procs are cooldown-gated
in game.

## `vortex` is excluded from cohesion

`vortex` — Jane Doe's retroactive vortex crit, generalised — is a contextual bonus. It scores only
when consumers actually generate vortex in that fight, scaled by tier, and carries **no cohesion
penalty when it does not apply**.

## Baseline buffs, and why rarity is not importance

The baseline buff keys are `atk` and `sheer`. At weight 3 or more they are *flagship-eligible*: if
one lands on an actual damage dealer, the unit's flagship offering has landed, whatever else
missed.

Almost every S-rank support buffs ATK at weight 3, so ATK does **not discriminate** between
supports (you pick Yuzuha over Astra on crit damage or anomaly buffs). But it is the baseline every
support is paid for; a support whose ATK buff misses the carry is not doing her job. `sheer` is the
rupture-side equivalent — Lucia carries `sheer: 3` and no ATK.

| Question | Answered by |
|----|----|
| Which support is best on this team? | The discriminating buffs |
| Is this support doing their job at all? | The baseline |

The flagship test asks the second. Weight 3 is the bar in **both** directions — Pan Yinhu's
`sheer: 2` does not qualify, so he stays useless on an attack team.

## Buff relevance

| Consumer | Effect |
|----|----|
| Rupture | Reduced ATK efficiency |
| Armorer | **Zero** ATK efficiency |
| Anomaly | Low CR and CD relevance — their damage comes from ATK, AP and reactions, not crits |

Miyabi is the exception: effectively 100% crit rate and explicit `scaling.cr`/`scaling.cd`. The
exception is **declared in her data**, never special-cased by name.

`disorders` are always relevant to anomaly-role units, and to others only if they carry matching
damage types.

Generic `dmg` is relevant to every carry and counts in [cohesion](../engine/cohesion.md) like any
other buff. Debuff-side `dmg` is worth slightly less than buff-side: a debuff marks only one enemy
(irrelevant on Deadly Assault, real on Shiyu Defense).

### Relevance is combined across the team as a MAX, never an average

The question is "did anybody here want this". Averaging punishes a support for her own team:
Astra's `dmg` would be charged 0.50 beside Evelyn and Norma, for a buff that fully landed on the
only unit it could.

A **DPS** supplier is judged by its `scaling.buffs` weight: weight 3 averages over every teammate
(SAnby really wants Orphie), below 3 takes the max over damage dealers. See `[COH-05]` in
[cohesion](../engine/cohesion.md).

## Two things the flagship test requires

**It must reach an actual damage dealer.** Non-carry teammates get half credit, which lands
exactly on the 0.5 threshold; judging on the team-wide figure would let a support "do her job" by
buffing the stunner.

**A declared conditional overrides everything.** A buff written as `buffs.<key>.cases` —
Remielle's gated ATK — is the unit's identity by construction. See [predicates](predicates.md).

## Who receives a buff: `target`

By default a buff goes to the unit's **teammates**, never itself. Severian is the exception: when
another teammate is wind, *he* gets +30% DMG (Roxy and his support do not).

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

The unconditional form is `{ "target": "self", "value": 2 }`. `"all"` is undefined; it is the
natural next value and the way around the one limit (a key holds one spec, so a unit cannot give
`cd` to teammates **and** itself).

| | |
|----|----|
| Pays its owner | Exactly what the same buff from a teammate would pay |
| Reaches teammates | Never |
| Counts in the owner's buff utilisation | No |
| Charged when it does not fire | No |
| Shown on the character summary | No — the free-form description notes it |

Only `cr`, `cd` and `dmg` can be self-targeted. Any other key, an unknown `target`, or `optional`
on a self-targeted buff throws. See `[BUFF-09]`.

## Code notes

### [BUFF-01] Supplier buffs a damage type the consumer deals

`MULT.DAMAGE_TYPE_BUFF` prices a supplier buffing a damage type the consumer deals — Orphie's
`buffs.aftershock` on Trigger's `damage.aftershock`. It is a BUFF channel: supplier reads `buffs`,
consumer reads `damage`, no `scaling.<type>`. Do not rename it to `DAMAGE_NEED`; that name made it
read like the provision channel.

### [BUFF-02] Anomaly crit-damage efficiency is 30%, not 0%

Anomaly damage does not crit (Phoenix and Jane aside, `[BUFF-10]`), so a CD buff on an anomaly
agent reaches only their direct damage. `ANOMALY_CRIT_DMG_EFFICIENCY` is 0.3 by owner ruling: what
matters is that it is not zero.

An anomaly agent that annotates `scaling.cd` gets full value (Miyabi). Annotate the unit; never
special-case by name. `resolveBaselineWeight` (L4) and `getBuffRelevance` (cohesion) share the
constant.

### [BUFF-03] Chain damage buff is priced on its own dial, not the provision rate

Koleda's and Ju Fufu's `buffs.chains` multiplies the chains a carry already has, so unlike a chain
*provision* (Astra, Norma) it lands on EVERY DPS — `getChainMagnitude`'s unannotated baseline is
1.0, rising to 1.45 for the hardest-hitting carries.

`MULT.CHAINS_BUFF` (10, scaled by chain centrality, `[BUFF-18]`) is separate from
`MULT.CHAINS_PROVISION` (3.0): one prices a percentage on every chain, the other extra chain attacks.

**Priced by percentage, not linearly in weight.** Weights are an ordinal scale: 1 = 20%, 2 = 25%,
3 = 30% (Ju Fufu at P6), 4 = 35% (Koleda; see [buff weights](buff-weights.md)). `CHAIN_BUFF_WORTH`
maps them to 1.0 / 1.25 / 1.5 / 1.75. Paying the raw weight would make Koleda worth 3× Ju Fufu
instead of 1.75×.

Owner rulings: Ju Fufu beats Koleda for Evelyn on Pompey and the neutral boss. Koleda > Trigger for
Evelyn holds on Pompey, where Trigger is resisted, and may flip on the neutral boss. Pinned by
mechanics MU07 and rankings RP05.

### [BUFF-11] A chain buff reaches a sub-DPS stunner at the sub-DPS share

A consumer without a real DPS role (Norma, Roxy) takes `buffs.chains` at `CD_WEAK_SUBDPS_SHARE`
(0.6), the sub-DPS ratio the crit weakness uses. Chain magnitude ignores role, so at full share
Norma's `damage.chain: 3` made Koleda pay more into her than into any carry, and put
`Koleda/Norma/Hugo` above `Norma/Roxy/Hugo` as Hugo's best Revenant team.

Owner: Koleda + Norma squeezes extra damage out of Norma, but not 35 points of it. Rejected: zero,
because it erases a real interaction to fix someone else's ranking. `MULT.CHAINS_BUFF` is settled
separately (see [known pitfalls](../notes/known-pitfalls.md)). Pinned by mechanics MF07.

### [BUFF-04] BUFF_IMPACT is one table, sourced from MULT

`BUFF_IMPACT` answers "how much damage is one point of this buff worth" for both L4 and cohesion,
sourced from `MULT`, so the two cannot disagree (a separate cohesion table had priced Koleda's
`laceration` at a third of its value). A load-time assertion fails if a stat-buff key is added
without a price.

### [BUFF-05] The three senses of an anomaly buff, and the bare key

| key | means |
|----|----|
| `buffs.buildup` | anomaly buildup **rate** |
| `buffs["anomaly:<element>"]` | **proc damage** of that element |
| `buffs.anomaly` | proc damage of **any** element |

Three silent traps sit on the bare key (Phoenix uses it):

* **`'anomaly'.slice('anomaly:'.length)` is `''`.** Two sites do this. Removing the bare-key guard
  without an explicit branch matches an element nobody has — tests pass, the feature does nothing.
* **`teamProcDamageBuff` iterates raw values** and `w()` returns 0 for an object, so a
  `{ cases: [...] }` spec would be dropped. It resolves the spec.
* **`getBuffRelevance` must widen to the bare key**, or a bare-key buff gets relevance 0.

Gated on the **team** landing the element, not the consumer's own element: the buff is partly
about the target's state, so a teammate hitting an afflicted enemy benefits (pays Harumasa in
monoshock). Exceptions: `[LUM-02]` and the wind enabler in `[VTX-05]`.

**A consumer already reacting with wind is skipped**: its proc damage is realised as vortex, and
the vortex payout already amplifies itself by this buff.

### [BUFF-06] A damage-type buff is rated by how central the type is to its kit

`DAMAGE_TYPE_BUFF_RATE` overrides the flat `MULT.DAMAGE_TYPE_BUFF` per type. `aftershock` (2) sits
above `abloom` (1.5): SAnby's aftershock buff is what her teams are **built around**; Promeia's abloom
buff is a perk alongside Vivian and Burnice, not a mechanic anyone builds around.

**The ceiling is Dialyn's free ultimate** (owner): the strongest team effect in the game, so a whole
team's aftershock buffs must total less than her gift pays Ye Shunguang. SAnby and Orphie buff each other
and Trigger, so the rate is paid four times over. Pinned by rankings RB18.
Rejected: the flat rate, which breaks that ceiling. Rejected: a team-wide cap, which patches over a
wrong price and misses SAnby/Ju Fufu/Orphie.

> **A measurement trap.** Never measure a unit's only buff by deleting it — vary its weight.
> Promeia declares no other buff, so deleting it also trips the "expected to supply something,
> supplied nothing" cohesion penalty.

### [BUFF-07] Three anomaly buffs, three gates, all flat

Each asks one question about the consumer **on this team**, then pays a flat amount:

| buff | gate |
|----|----|
| `buildup` | does the consumer proc anomalies at all |
| `disorders` | can the consumer contribute to a **disorder** here |
| `vortex` | can the consumer contribute to a **vortex** here |

The consumer weight is a constant, `ANOMALY_BUFF_CONSUMER_WEIGHT`, not `scaling.am`/`scaling.ap`:
`scaling.am` means "I convert Mastery into Proficiency", not "buildup buffs are valuable to me". It
is **kept out of** `MULT.BUILDUP_BUFF`, which is shared with `BUFF_IMPACT` (`[BUFF-04]`); folding it
in made a whiffed buildup buff twice as expensive.

**Lumen never receives a buildup buff.** Remielle fills no gauge and procs nothing, though
anomaly-*tagged*. Same ruling as `[LUM-02]`. Pinned by mechanics MD08.

**Buildup does NOT scale by the consumer's damage** — settled, do not re-open. `atk` *is*
damage-scaled, so the asymmetry looks like an oversight and is not. Owner: buildup defines proc
**rate**, and helps a teammate beside Harumasa, who cares only about the number of procs. A
pseudo-anomaly support collecting a carry's buildup value is a promotion bug (`[PRED-02]`), not a
pricing one.

`buffs.vortex` is **flat**, not tier-scaled. Owner: Velina's vortex buff raises the final vortex
damage regardless of cause. Tier-scaling charged the element a third time and Mastery a second.

### [BUFF-08] A proc-damage buff landing on its own owner counts at 15%

`SELF_PROC_BUFF_SHARE` discounts the part of `teamProcDamageBuff` from the consumer's own kit,
where the buff scales its own vortex.

A supplier is normally not its own consumer (`[ULT-01]`; declared exception `target: "self"`,
`[BUFF-09]`). The vortex payout breaks the rule because Jane really does buff her own assault procs,
but a unit's own damage is already priced through AP and proc rate. Undiscounted, beside Remielle
and Velina (where her buff lands on nobody else), Jane's whole lead over Burnice was self-buffing.

**The value is not anchored.** 0.15 is where the Burnice/Jane rung lands; 0.0 is arguably more
principled. Owner call, recorded as a known weakness.

### [BUFF-09] A self-targeted buff is split off once, and priced like a teammate's

**The Severian case.** His passive gives *himself* +30% `dmg` beside another wind unit. The L4
pair loop never pairs a unit with itself, and a conditional `stats` or `scaling` value reads as 0.

**Split once, where every reader already looks.** `buffs` is read raw in many places, so the
`UnitContext` constructor splits the map: `mechanics.buffs` holds teammate buffs, self specs move
to `_selfBuffSpecs`. The pull engine and UI use `getTeammateBuffs` / `getSelfBuffSpecs`; otherwise
the pull engine would read his wind case as a team need and push Roxy or Velina.

**Priced like a teammate's, by one function.** `priceStatBuff` prices a crit or `dmg` buff whoever
supplies it. The self term lands in the owner's incoming L4 total, before codependency, diametric
and the boss-element modifier, so it scales exactly as Roxy's damage buff.

Roxy over Norma on wind-weak bosses holds (rankings RP32); Roxy comparable to Norma on neutral
does not, and by owner decision that is not tracked.

Pinned by mechanics MP07 (Roxy's damage buff +3 pays Severian exactly what his self term does)
and recommendations TEST 47 (pull-engine half).

### [BUFF-10] Anomaly crit is a property of anomaly damage, not a proc-damage buff

`buffs["anomaly-crit"]` (Phoenix, every element) and `buffs["anomaly-crit:physical"]` (Jane) let
anomaly **damage** of the covered element crit at a fixed rate: 40% for Phoenix (25% base, 15% from
her additional ability), 30% for Jane. Rina, Grace and Sunna buff proc damage instead. Both
families go through `parseAnomalyBuffKey`, which owns the bare-key trap of `[BUFF-05]`.

* **Only covered anomaly damage.** A teammate is paid only if it procs a covered element itself:
  Jane's crit reaches Alice and Piper, not Vivian or a support hitting an afflicted target.
* **Disorders cut it**, since a disorder consumes the proc: the pair payment is multiplied by
  `computeProcPersistence`. A vortex keeps the proc standing, so the vortex payout scales by the
  crit through `teamProcDamageBuff`.
* **Luminize, the one exception to `[LUM-02]`.** Remielle's luminize hits count as anomaly damage of
  her morph target, so a covering crit pays `MULT.ANOMALY_CRIT_LUMINIZE` per point of
  `damage.luminize`/3, with no disorder cut.
* **Self, outside a vortex**, at `SELF_PROC_BUFF_SHARE` (`[BUFF-08]`), with the disorder cut.
* **Cohesion.** Both declare `scaling.buffs` (Phoenix 3, Jane 1), so a crit landing on nobody is
  charged. A wind teammate counts when the team keeps a covered proc standing — the Jane/Velina
  synergy. Phoenix's reach is cut on disorder teams ([COH-05]).

On Girtablullu Jane's crit reaches only Velina, and she sits 0.4 above Yanagi in rankings RP29
— that rung is fragile.

Rejected: a `buffs.luminize` key, because it would render as a Luminize buff the kit lacks and pose
as a damage-type buff.

### [BUFF-12] A wind or lumen consumer cannot use a disorder buff; polarity can

`getBuffRelevance('disorders')` returns 0 for a wind consumer: a wind proc makes a **vortex** in
place of a disorder. The `[BUFF-07]` payment gate already knows that; this makes cohesion agree, so
a disorder buff landing on nobody beside Velina is charged.

**Lumen is excluded the same way.** Remielle procs nothing (`[LUM-02]`); her `anomaly` tag would
otherwise read relevance 1 and hold up `Kafka/Remielle/Velina`. Pinned by mechanics MD10.

The check reads the **native** `wind` tag, not `getElement`, because a lumen unit reports its morph
target as its element during morph scoring.

**Polarity is the exception, checked first.** A polarity disorder is granted, not reacted, so it
still happens under a vortex (owner ruling). A consumer declaring `damage.polarity` or
`damage.disorders` keeps relevance 1 whatever its element.

It only bites where cohesion charges a whiff — a supplier with `scaling.buffs`: Kafka, and Yanagi
at 1 (`[COH-05]`). Kafka/Velina/Yuzuha still leads Kafka/Vivian/Yuzuha on wind-favourable and
neutral bosses via the vortex payout; on the disorder-weak Butcher the Vivian line leads. Rankings
RP41 pins that margin.

### [BUFF-13] Ultimate-damage buff (`buffs.ultimates`), priced by frequency and role

Ju Fufu's Tiger's Roar gives every teammate Ultimate DMG +40% (P6 adds more). It is a **buff on
ultimates the carry already throws**, like `buffs.chains` (`[BUFF-03]`), never an ultimate
*provision* — it is in `PROVISION_KEYS_BUFFED_AS_DAMAGE`, and the pull engine excludes it from need
supply. Do not reintroduce a `rupture` synergy tag on Ju Fufu; these buffs replace it.

`value = weight × worth × MULT.ULTIMATES_BUFF × share`, per consumer:

* **worth** — by **frequency, not size**: `ULT_BUFF_WORTH` 1.0 for any damaging ultimate whatever
  its `ultimate:strong` level, 0.25 for a weak-only ultimate (owner: something, but very small),
  ×`ULT_BUFF_DOUBLE_FACTOR` (2) for `ultimate:double`. The carry's own burst score already pays for
  ultimate size; scaling by it credited the partner for the carry's strength (owner: YSG's double
  ultimate is strong with or without Ju Fufu). The ×2 mirrors `getMaxBurstWeight`'s flag reading;
  ENG-011 stays deferred.
* **share** (owner rule, `ultimateBuffShare`): 1.0 DPS or sub-DPS · 0.85 an effective stunner
  (Caesar included) · 0.5 a support or defense unit with `ultimate:strong ≥ 2` (Rina) · 0.35 one
  with a declared `stats.atk` or basic damage (Lucia, Robin, Soukaku, Sunna, Yuzuha, Zhao) · 0
  otherwise. The same share is its cohesion relevance.
* **`MULT.ULTIMATES_BUFF` = 1**. Ju Fufu's weight is 4 (+65% at P6). The binding ladder is rankings
  RP02 on Nightmare: Ju Fufu/YSG/Sunna under YSG/Astra/Sunna, Ju Fufu/YSG/Zhao under
  YSG/Zhao/Astra, with [PIPE-05](../engine/layers.md#pipe-05-a-stunner-beside-a-stunless-carry-holds-a-second-supports-slot)
  in place. At 1.5 Ju Fufu/YSG/Zhao ties YSG/Zhao/Astra.
* **Owner ruling:** RP01 does not compare Dialyn with Ju Fufu on SAnby/Orphie (too little
  playtest data); only Trigger above Ju Fufu is pinned.

Like `chains`, it has no `BUFF_IMPACT` entry, so cohesion prices it at `IMPACT_UNIT`. Pinned by
mechanics MU07; rankings RP34 (YSG position across YSG bosses) and RP35, RP36, RP37, RP38 (rupture
ladders). Roxy beside rupture is working as intended.

### [BUFF-14] A weight-1 damage tag is a third of a recipient

In `getBuffRelevance`, a teammate's damage-type buff lands fully on a consumer whose matching
`damage` tag is weight 2 or more, and at **1/3** on a weight-1 (`true`) tag. L4 already prices it
linearly (`buffWeight × dw × rate`); utilization and cohesion read it the same way.

Consequences: Orphie's flagship aftershock buff reaching only Harumasa's weight-1 aftershock is
under `FLAGSHIP_LAND_THRESHOLD`, so it does not count as landed (owner: Trigger/Harumasa/Orphie in
the OK band on UCC is where it belongs). A token `aftershock: true` (Ju Fufu) barely lifts SAnby's
utilization. `abloom` has its own branch (any abloom damage is a full recipient).

Rankings RP01 (Dialyn over Ju Fufu on SAnby/Orphie, UCC) holds by 0.6. Pinned by mechanics 
MD10 (d).

### [BUFF-15] A stun multiplier is priced by its percentage, not its weight

Stun-multiplier weights step 5%: 1 = 25%, 2 = 30%, 3 = 35%, 4 = about 42.5% (Qingyi; see
[buff weights](buff-weights.md)). `stunMultiplierWeight` converts to an effective weight of
percentage / 15, so weight 2 (30%) stays exactly 2. Paying the raw weight would make Trigger's 35%
worth 50% more than a 30% stunner, when it is about 17% more.

The effective weight feeds the L4 stun-multiplier credit, `getStunInfraWeight` (stun-infra and
stun-emergence), and the pull engine's stunner fit. Cohesion reads the raw weight, because there it
only ranks a supplier's own offerings against each other.

### [BUFF-16] Flat ATK is priced as its own damage multiplier

`MULT.ATK_BUFF` is **1.4**. Flat ATK multiplies everything a carry does: +1000–1200 on a typical
carry (around 3,400 ATK) is roughly +35% damage. At half this price a weight-3 ATK buff earned less
than a +20% general damage buff and half a +30–35% crit damage buff, inverting the real order.
Rejected: 2.1, because it broke rankings RP12, MP15 and 95.

**Open: crit damage looks overpriced.** Per weight, crit damage pays 0.7 × relevance 2 = 1.4 into
an attacker, against 1.5 for general damage. But +30% crit damage at around 70–75% crit rate and
180–200% crit damage is only about +10% damage, while general damage is a true final multiplier
(owner: "+20% is +20%"). Deferred as [SCORE-150](../issues/deferred/SCORE-150-MEDIUM-crit-damage-buff-looks-overpriced.md).

### [BUFF-17] A stunless carry keeps 0.7 of a chain-damage buff

Owner ruling: on a stunless team (Ye Shunguang) stuns rarely happen; the stunner is fielded for
buffs and ultimate provision, and the carry has the stun multiplier anyway. Natural chains follow a
stun, so a chain-damage buff (`buffs.chains`: Ju Fufu, Koleda) lands on less.
`STUNLESS_CHAIN_BUFF_SHARE` is **0.7**, the smallest share that keeps the Nightmare ladder
(rankings RP02: Dialyn/YSG/Zhao > … > Ju Fufu/YSG/Sunna > Dialyn/YSG/Astra) while Ju
Fufu/YSG/Sunna stays under YSG/Zhao/Sunna on every YSG boss (RP34).

Provisioned chains (Astra's ultimate, Norma's quick-assist upgrade) are independent of stun and
not cut. A stunner on a stunless team (Dialyn for ultimates, Ju Fufu for ultimate buffs, Trigger
for aftershock) still produces some stuns; the team just doesn't play for them, so the amortized
share still applies.

### [BUFF-18] A chain-damage buff scales with the carry's chain centrality

A percentage chain buff (`buffs.chains`: Ju Fufu, Koleda) is worth more to a carry built around
chains. `scaling.chains` declares that centrality (owner ruling), so the buff is multiplied by
`CHAIN_BUFF_CENTRALITY`: **0.7 / 0.8 / 0.9 / 1.0** at `scaling.chains` 0 / 1 / 2 / 3. Evelyn and
Sigrid keep the full buff; Severian, Soldier 11 and Hugo get 0.7. `MULT.CHAINS_BUFF` stays at 10.

**Rejected: a flat cut** to `CHAINS_BUFF`, because it fixes Severian (where Ju Fufu's buff
outpaid Norma's two whole free chains) but breaks Ju Fufu beside Evelyn (rankings RP05), the chain-centric carry her P6 is meant to revive.

**Why 0.7 at the bottom.** It is the highest base that still drops Ju Fufu to a minority of
Severian's and Soldier 11's matchups while rankings RP02 and RP23 hold. Mechanics MF05 pins
magnitude × centrality.

### [BUFF-19] Trigger's kit is modeled with two stand-ins: an always-on damage buff and `damage.basic: 2.5`

Neither field is in Trigger's kit text. Both are the closest thing the engine has to what her kit
does.

**`buffs.dmg: 3`.** Trigger's +35% stun multiplier also applies outside stun (owner ruling). The
engine prices `stun-multiplier` during stun windows only, so the outside-stun part is declared as a
general damage buff at the weight a +35% `dmg` buff gets (Koleda). `stun-multiplier: 3` covers the
stun window; the two cover different stretches, so nothing is paid twice. Don't remove the `dmg`
entry because her kit text never mentions a damage buff: in effect it is one.

**`damage.basic: 2.5`.** She deals real off-field aftershock damage: more than a stunner's default,
less than Norma or Roxy (owner: "almost a sub-DPS but not quite"). `damage.basic` sits between the
stunner default (2) and sub-DPS (3), paid through the same L2 line as Sunna's and Yuzuha's
off-field attacks. It is the field the engine reads for "how much damage does this unit deal", and
it scales aftershock buffs into her (Orphie) through the damage share.
Rejected: 2.8, because it widened SAnby's neutral-boss lead over Seed via Trigger/Orphie/SAnby.
Rejected: extending [COMP-04], because that pays a stunner's *burst* (chains, ultimates), and
Trigger's damage is sustained aftershock.
