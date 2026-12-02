# The Scoring Pipeline: L1 to L5

`scoreTeamForBoss` starts from a base score, resolves activated roles and conditional damage
against the team, then runs six layers. This page says where a change belongs.

**Final score = raw × teamwork multiplier.**

## The layers

| Layer | What it does |
|----|----|
| **L1 Disqualifications** | Hard failures returning −1. Deliberately narrow |
| **L1.5 Structure** | Classifies the composition and scores field-time economy. Feeds the teamwork multiplier — **it is not added to the score** |
| **L2 Inherent Quality** | Individual power independent of team context: tier and rank |
| **L3 Boss Matchup** | Shill, favored units, `weak` mechanics, element weakness and resistance, boss debuffs, assists |
| **L4 Mechanical Synergy** | The core. Directional pairwise evaluation of every ordered teammate pair, plus team-level bonuses |
| **L5 Additional Synergies** | Hand-curated `synergy.units` and `synergy.tags`. Low-weighted; a fallback for what mechanics cannot express |

### L1 in detail

The full disqualification list: an illegal `join` arrangement, no DPS at all, three *pure* DPS,
a DPS whose tag matches the boss's `anti`, a **damage dealer** whose element is resisted, or too
few reliable defensive assists; `synergy.avoid` alongside. These are the *strict* rules;
[lenient mode](element-resistance.md#lenient-mode) turns a resisted or anti-typed DPS, one missing
assist and the L3 stun-shill requirement into costs.

### L2 in detail

Carries score at full weight. Support, defense and stun units score at reduced weight **gated
by buff utilisation, squared** (30% utilisation keeps about 9%). Plus a titled bonus (paid once, [PIPE-06](#pipe-06-the-title-is-paid-once)), a totalize stun-demand penalty and a
wasted-DPS-buff penalty.

### L3 in detail

Also where a **missing non-DPS shill disqualifies**. A [stunless](../archetypes/stunless.md)
carry exempts a stunnerless team from a stun shill.

## Field-time economy (L1.5)

| On-field agents | Effect |
|----|----|
| 0 | Penalty — no primary damage dealer |
| 1 | Bonus — an efficient solo carry |
| 2 | Neutral |
| 3+ | Penalty — field competition |

A zero-on-field team usually also loses CONVENTIONAL under [PIPE-04](#pipe-04-ceding-the-field-cedes-the-primary-role).
Not double counting: this prices field economy, PIPE-04 the missing primary.

## No support or defense is its own tier

A team with no effective support and no effective defense (pseudo-roles count: Orphie, Remielle,
Cissia beside a second electric attacker) is demoted to a dedicated no-support tier. Forgoing a
support is a teambuilding failure, and the hit is meant to be large. Without it, `Nangong/Miyabi/Vivian` and
`Nangong/Miyabi/Yuzuha` classify identically, and triple-anomaly lines outrank the
[wheelchairs](../archetypes/wheelchairs.md) they should lose to.

**Two exemptions, both waivers rather than grants.** A totalize plus double-stun team (below), and
a team holding a carry whose `join` mandates a second carry ([PIPE-03]). Both return the tier the
team already classified as; neither promotes it.

**The demotion applies to every classification and takes the harsher of the two factors.**
Conventional-only gating would let `Nangong/Alice/Miyabi` beat `Nangong/Alice/Sunna`; overriding
instead of taking the harsher would promote a *wildly* unconventional supportless team **up**.

## No stunner is its own tier too, graded by carry role

| Carry role | Without a stunner |
|----|----|
| Attack | Badly off — an attacker's damage lives inside the stun window |
| Rupture | Worse off than with one, but not as badly. Rupture-plus-double-support still ranks above a stunnerless attacker |
| Armorer (two of them) | Between rupture and attack. Maim is stun-assisted, so two armorers + support is not a conventional team. See [ARM-06](../concepts/armorer-laceration-gash-maim.md#arm-06-two-armorers-with-no-stunner-are-a-no-stunner-team) |
| Anomaly | **No such tier at all.** Anomaly teams lean on reactions rather than burst, so they need supports more than stunners |

The case: without the tier, `Starlight Billy/Pan Yinhu/Lucia` earns the same structural credit
as `Dialyn/Starlight Billy/Lucia` and wins on raw supply — but Pan Yinhu is the rupture
archetype's *support* slot, not its stunner.

A `stunless` carry never reaches these: it gets its stun multiplier anyway. **The exemption is
role-agnostic** (attack, rupture *and* armorer carry lists); anomaly is excluded, having no
no-stun tier. Ye Shunguang (`attack`) is the only stunless unit, so the rupture and armorer
halves are latent; mechanics TEST 26 synthesises the rupture case.

A lone armorer with two supports is the armorer wheelchair and keeps its own classification; the
armorer row applies only to two armorers.

## Which compositions accept a second carry

These differ by role and must not be collapsed.

| Shape | Second carry allowed? |
|----|----|
| **Anomaly** | Yes, unconditionally: an anomaly team is built to produce reactions and *wants* two anomaly bodies |
| **Rupture** | **Never.** One rupture carry only |
| **Attack** | Only on an explicit **declaration**: the second attacker declares a **sub-DPS** or **pseudo-support** pseudo-role, or its `join` array offers **no non-carry activation at all** ([PIPE-03]). Sharing an element is *not* interaction — two carries of one element cannot disorder with each other and still cannot both hold the field |
| **Attack + anomaly** ([monoshock](../archetypes/monoshock.md)) | Only when the attacker declares `scaling.anomaly` (Harumasa, Sigrid). `scaling.am` and `scaling.ap` are **stats, not mechanics**, never evidence that a kit runs on anomaly |
| **Armorer** | Two armorers are conventional — [Maim](../concepts/armorer-laceration-gash-maim.md) is the shared-resource payoff |

**One exemption: [totalize](../archetypes/totalize.md) plus double stun** (`Anby/Qingyi/Hugo`).
Totalize damage *is* stun uptime, so the second stunner feeds the carry as a support would.

### [PIPE-03] A `join` that mandates a second carry

Seed's `join` is `["attack"]` and nothing else, so **every legal Seed team holds two attack
agents**. The second carry is mandated by the kit rather than chosen, which is interaction.

The rule: a unit tagged **attack or rupture** whose `join` is non-empty and consists *entirely* of
carry-role tags (`attack`/`rupture`/`armorer`/`anomaly`). Two sides, asymmetric on purpose:

* *The base must be attack or rupture*, because those classes assume a **solo** carry, and a
  mandated second DPS displaces the stunner or support. Anomaly and armorer already assume one.
* *The join targets may be any carry class.* An attacker that joins only on `rupture` is boxed out
  exactly as one that joins only on `attack`.

It applies at **two sites**, and neither alone moves anything: the double-attacker branch (lifting
it off no-interaction to `UNCONVENTIONAL_VIABLE`, for supported teams too, or a supported Seed team
would sit below a supportless one), and the no-support gate (waiving the 0.75 demotion). It never
reaches `CONVENTIONAL`: it waives a charge, it does not grant a tier.

Reads **raw** tags and `join`, never effective roles, because `join` legality matches raw tags.
Seed is the only unit that qualifies; mechanics TEST 34 asserts that, so a future unit with the
same join shape trips a test rather than quietly moving the corpus.

## Related

* [L4 components](l4-components.md) — what happens inside the core layer.
* [Teamwork multiplier](teamwork-multiplier.md) — what L1.5 feeds into.
* [Role activation ripple effects](role-activation-ripple.md) — how a pseudo-role changes each
  layer's answer.
* [Lenient mode](element-resistance.md#lenient-mode) — which L1/L3 disqualifications become costs, for a limited roster or a pinned team.

## Code notes

### [PIPE-01] The solo-carry bonus is sized against the mechanics it sits beside

`FIELD_TIME.SOLO_CARRY_BONUS` is **10**, about a quarter of the mean L4 total of the teams that
collect it. Owner ruling: field-time economy should not outweigh mechanical interactions. The
penalties (`TRIPLE_ONFIELD_PENALTY`, `ZERO_ONFIELD_PENALTY`) keep full weight: this sizes what
optimising field time is worth, not what wasting it costs.

Two orderings lean on mechanics beside this bonus, and are priced there, not here: a stunless
team collects it **by construction**, so its level is dialled by `STUNLESS_SHILL_CREDIT`
([ARCH-01](../archetypes/README.md#arch-01-stunless-shill-credit-sizing), rankings TEST 106); and
Trigger over Roxy behind Claret on UCC rests on defense shred
([ARM-01](../concepts/armorer-laceration-gash-maim.md#arm-01-defense-shred-is-a-full-value-armorer-lever),
rankings TEST 71).

**Do not widen `RANK_BAND_RATIO` to absorb a gap here.** It governs real allocation for every
boss ([BUCK-01](../bucketing/deadly-assault.md)).

**Off-field pays twice on a Miyabi team, and that is not re-opened.** The disorder-rate doubling
and the sole-carry bonus are different effects of one fact; only the bonus's magnitude is tunable.
Rejected: gating the bonus on a genuinely solo damage dealer, because it breaks the cohesion
fixture's `burnice-over-yanagi-neutral-third` entry.

### [PIPE-02] The supportless factor is the whole judgement now

`STRUCTURE_FACTOR` for the no-support tier is **0.75**, the only thing enforcing "a supportless
team never beats its supported counterpart" (`Nangong/Miyabi/Vivian` against
`Miyabi/Vivian/Nicole`). 0.75 is the mildest value that fixes it; that team has cohesion exactly
1.0, so its structure factor *is* its multiplier. Below **0.70** the wasted-vortex anti-pattern
(rankings TEST 62) breaks.

Owner ruling: do not soften the factor to protect one odd composition — `Lighter/Promeia/Burnice`'s
floor asserts viability, not a number. A SAnby, Seed or Cissia team must not size this constant;
see [known pitfalls](../notes/known-pitfalls.md).

**Rejected:** scaling the penalty by landed buff weight, because it runs **backwards** on the
Miyabi ladder (Nangong is a buff-rich stunner whose buffs all land). Rejected by the owner: a
compression curve scoped to supportless teams, because a cap is the wrong mechanism.

### [PIPE-04] Ceding the field cedes the primary role

A CONVENTIONAL team with **no on-field carry** is demoted to `UNCONVENTIONAL_VIABLE` (×0.85).
Owner ruling: "by definition, ceding the field means ceding the primary DPS role" — for Orphie as
much as for Vivian.

**The case.** `Nangong/Vivian/Sunna` on Vesper: Vivian is the lone anomaly carry and banks full
primary L2 credit, while Nangong, the only on-field agent, collects the solo-carry bonus. The team
stays legal; it is just not conventional.

**What counts as a carry.** The classifier's filter: DPS, not a stunner, not an effective support
or defense, so Nangong's pseudo-anomaly never makes her the primary. `isOnField` reads the
per-team resolution (Burnice is off-field without Velina, on-field beside her).

**Totalize exemption.** A carry with `damage.totalize` **≥ 2** is a primary off-field: Hugo (3),
whose damage is stun time. Pyrois (1) does not qualify, and is on-field by default anyway.

Runs after classification and before the no-support gate, so a supportless team still takes the
harsher 0.75. Only ever demotes, only from CONVENTIONAL. Pinned by mechanics TEST 42 and rankings TEST 97 (the Vesper ordering).

### [PIPE-05] A stunner beside a stunless carry holds a second support's slot

The attacker + stunner + support shape with a **stunless** carry is classified
`STUNLESS_WITH_STUNNER` (factor **0.959**) rather than CONVENTIONAL. The carry's natural shape is
[stunless](../archetypes/stunless.md) + double support; a stunner there diverges from it, because
the stun window gives her nothing and the slot could hold a second support.

**The stunner's buffs stay fully priced** (owner): they are the only reason to consider her. Only
the composition is marked down; her L2 tier and rank credit are not cut. Teams already demoted by
the mismatched-support override (e.g. `Trigger/YSG/Lucia`) keep the harsher factor.

**Sizing.** The TEST 4 Nightmare ladder bounds it to about 0.948–0.964 (Trigger/YSG/Sunna above
YSG/Zhao/Astra above Ju Fufu/YSG/Zhao). Rankings TEST 106 needs Dialyn/YSG/Sunna and
YSG/Zhao/Sunna within one band on Thrall, which needs at least about 0.957. The value assumes
`MULT.ULTIMATES_BUFF` 1 ([BUFF-13](../data-model/buffs-and-debuffs.md#buff-13-ultimate-damage-buff-buffsultimates-priced-by-frequency-and-role))
and ATK at 1.4 [BUFF-16]. Pinned by mechanics TEST 60 and rankings TEST 4.

### [PIPE-06] The title is paid once

A titled DPS (the `title` tag: void hunters and grandmasters) gets +15 in the L2 tier block and
nothing in the DPS rank block. Paying it in both counts one fact twice, and puts
Miyabi/Remielle/Vivian on top of Stagnant Aberrant above every Remielle/Velina line, against the
owner's playtest (rankings TEST 90).

### [PIPE-07] L2 tier credit is a table

Tiers in `units.json` only take half-step values from 0 to 4, so L2 tier credit is written out as
`CARRY_TIER_CREDIT` and `SUPPORT_TIER_CREDIT`, each giving `[strict, lenient]` per tier.
Supports, stunners and defense share the second table.

| Tier | 0 | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 |
|----|----|----|----|----|----|----|----|----|----|
| Carry, strict | 40 | 35 | 18 | 15 | −10 | −25 | −65 | −90 | −120 |
| Carry, lenient | 40 | 35 | 18 | 15 | −5 | −10 | −25 | −35 | −50 |
| Support/stun/defense, strict | 15 | 13 | 7 | 5 | 0 | −20 | −35 | −35 | −35 |
| Support/stun/defense, lenient | 15 | 13 | 7 | 5 | 0 | −8 | −15 | −15 | −15 |

Only a carry's positive credit is scaled by its credit share [PIPE-08]; penalties never are.
`tierCredit` throws on any tier that is not a half-step from 0 to 4. The rank, titled, wasted-buff
and totalize-shape numbers sit beside the tables as named constants.

**[CONFIRM: is the 17-point carry drop from T0.5 to T1 intended, when T1 to T1.5 drops only 3?]**

### [PIPE-08] A DPS unit's credit shares come from one function

`dpsCreditShares` turns three flags into the shares of credit a DPS unit keeps:

| Flag | Tier | Titled | Rank |
|----|----|----|----|
| plain secondary (a sub-DPS beside a same-type carry) | ×0.5 | full | full (see known-pitfalls, "Do not halve sub-DPS rank") |
| forced secondary | ×0.5 (not stacked with plain secondary) | the tier share | ×0.5 |
| reaction-disabled | ×0.5 more | the tier share, if forced | ×0.5 more |

**Rank shares apply one after another, and each step is rounded.** Removing the intermediate
rounding moves scores, so it is its own step (scorer math, round only for display).

### [PIPE-09] The engine scores a unit at its scoring tier, not its displayed tier

Every tier read in `team-scorer.js` goes through `scoringTier(unit)`, which is
`mechanics.tiershift ?? tier`. That covers L2 tier and rank credit [PIPE-07], primary-carry
selection, and the conventional and rupture no-fuss fit credits. The displayed `tier` is
untouched; the tier list and the pull engine keep reading it. Spec:
`issues/resolved/FEATURE-tier-shift.md`.

| Unit | Displayed tier | `tiershift` |
|----|----|----|
| Phoenix | 0.5 | 0 |
| Severian | 0.5 | 0 |
| Banyue | 1 | 0.5 |

A shift can flip the primary carry on a double-carry team (Phoenix outranks Miyabi), which moves
that team's rating. **A T0.5 → T0 shift is small by design**: the carry table pays 40 against 35.
Banyue's is worth 35 against 18. Phoenix's gap to Sunbringer on Pompey is Sunbringer
over-credit, not tier.

Pinned by mechanics TEST 65.
