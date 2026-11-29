# The Scoring Pipeline: L1 to L5

`scoreTeamForBoss` starts from a base score, resolves activated roles and conditional damage
against the team, then runs six layers. This page says what each layer is responsible for, so
you know where a change belongs.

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

The full disqualification list: an illegal `join`
arrangement, no DPS at all, three *pure* DPS, a DPS whose tag matches the boss's `anti`, a
**damage dealer** whose element is resisted, or too few reliable defensive assists.
`synergy.avoid` is checked alongside. These are the *strict* rules; [lenient mode](element-resistance.md#lenient-mode)
turns a resisted or anti-typed DPS and one missing assist into costs, and the L3 stun-shill
requirement into a flat penalty, while the other disqualifications stand.

### L2 in detail

Carries score at full weight. Support, defense and stun units score at reduced weight **gated
by buff utilisation** — a support at 30% utilisation keeps roughly 9% of their quality bonus,
because the gate is squared. Plus a titled bonus (paid once, [PIPE-06](#pipe-06-the-title-is-paid-once)), a totalize stun-demand penalty and a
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
That is not double counting: this row prices field economy, PIPE-04 prices the missing primary.

## No support or defense is its own tier

A team with no effective support and no effective defense — pseudo-roles included, so Orphie,
Remielle and Cissia-beside-a-second-electric-attacker all count — is demoted to a dedicated
no-support tier.

Supports exist because buffs matter, and forgoing one is a genuine teambuilding failure rather
than a stylistic choice. The hit is meant to be large.

**Two exemptions, both waivers rather than grants.** A totalize plus double-stun team (below), and
a team holding a carry whose `join` mandates a second carry ([PIPE-03]). Both return the tier the
team already classified as; neither promotes it.

Without it, `Nangong/Miyabi/Vivian` and `Nangong/Miyabi/Yuzuha` classify identically, and
triple-anomaly lines outrank the [wheelchairs](../archetypes/wheelchairs.md) they should lose to.

**The demotion applies to every classification and takes the harsher of the two factors.**
Gating it on conventional teams only would score a supportless team *better* for also being
unconventional: `Nangong/Alice/Miyabi` would keep the unconventional-viable factor and beat its
supported counterpart `Nangong/Alice/Sunna`. Taking the harsher factor rather than overriding is
what stops a supportless *wildly* unconventional team being promoted **up** to the no-support tier.

## No stunner is its own tier too, graded by carry role

Two tiers, not one:

| Carry role | Without a stunner |
|----|----|
| Attack | Badly off — an attacker's damage lives inside the stun window |
| Rupture | Worse off than with one, but not as badly. Rupture-plus-double-support still ranks above a stunnerless attacker |
| Armorer (two of them) | Between rupture and attack. Maim is stun-assisted, so two armorers + support is not a conventional team. See [ARM-06](../concepts/armorer-laceration-gash-maim.md#arm-06-two-armorers-with-no-stunner-are-a-no-stunner-team) |
| Anomaly | **No such tier at all.** Anomaly teams lean on reactions rather than burst, so they need supports more than stunners |

A `stunless` carry never reaches these, since such a unit receives its stun multiplier whether
or not the enemy is stunned.

**The exemption is role-agnostic.** It reads the attack, rupture *and* armorer carry lists,
because nothing stops a rupture or armorer carry being stunless and such a team must not be
charged for a window it never wanted. Anomaly is deliberately excluded — it has no no-stun tier
to be exempted from, and a stunless anomaly agent would affect reaction cadence too.

A lone armorer with two supports is the armorer wheelchair. It keeps its own classification
(unconventional but viable), which happens to carry the same factor; the armorer row above
applies only when there are two armorers.

Ye Shunguang is the only stunless unit in the data today and she is `attack`, so the rupture
and armorer halves are currently latent. Mechanics TEST 26 synthesises the rupture case rather than
waiting for the unit that would expose it.

The case: without the tier, `Starlight Billy/Pan Yinhu/Lucia` earns the same structural credit
as `Dialyn/Starlight Billy/Lucia` and wins on raw supply — but Pan Yinhu is the rupture
archetype's *support* slot, not its stunner.

## Which compositions accept a second carry

These differ by role and must not be collapsed.

| Shape | Second carry allowed? |
|----|----|
| **Anomaly** | Yes, unconditionally. Most anomaly teams *want* two anomaly bodies, ideally with one a sub-DPS or a pseudo-stunner. That is the baseline assumption, because the team is built to produce reactions |
| **Rupture** | **Never.** One rupture carry only |
| **Attack** | Only on an explicit **declaration**, in one of three forms: the second attacker declares a **sub-DPS** pseudo-role, declares a **pseudo-support** one, or its `join` array offers **no non-carry activation at all** ([PIPE-03]). Sharing an element is *not* interaction — two carries of one element cannot disorder with each other and still cannot both hold the field |
| **Attack + anomaly** ([monoshock](../archetypes/monoshock.md)) | Only when the attacker declares `scaling.anomaly` — Harumasa and Sigrid. `scaling.am` and `scaling.ap` are **stats, not mechanics**, and must never be read as evidence that a kit runs on anomaly |
| **Armorer** | Two armorers are conventional — [Maim](../concepts/armorer-laceration-gash-maim.md) is the shared-resource payoff |

**One exemption: [totalize](../archetypes/totalize.md) plus double stun.** There the second
stunner *is* the support — totalize damage *is* stun uptime, so a second stunner feeds the
carry the way a support otherwise would. This is deliberate; `Anby/Qingyi/Hugo` is a real team.

### [PIPE-03] A `join` that mandates a second carry

Seed's `join` is `["attack"]` and nothing else, so **every legal Seed team holds two attack
agents**. The second carry is mandated by the kit rather than chosen, which is interaction.

The rule: a unit tagged **attack or rupture** whose `join` is non-empty and consists *entirely* of
carry-role tags (`attack`/`rupture`/`armorer`/`anomaly`). Two sides, asymmetric on purpose.

*The base must be attack or rupture*, because those classes assume a **solo** carry — the other
two slots are free for a stunner and a support, and a mandated second DPS takes one of them. That
displacement is the whole thing being modelled. Anomaly and armorer assume a DPS partner already
(two armorers are conventional, one row up), so they have nothing to be excused for.

*The join targets may be any carry class.* An attacker that joins only on `rupture` is boxed out
exactly as one that joins only on `attack`; "an agent of the same role" is too narrow a reading.

It applies at **two sites**, and neither alone moves anything:

1. the double-attacker branch, lifting it off no-interaction to `UNCONVENTIONAL_VIABLE`;
2. the no-support gate, waiving the demotion that would otherwise pull 0.85 back to 0.75.

Site 1 deliberately applies to supported teams too. The branch accepts `nSup >= 1`, so without it
a Seed team **with** a support would sit at 0.6 while a supportless one sat at 0.85 — backwards.
What a support buys is the no-support gate returning before site 2 is consulted. The rule never
reaches `CONVENTIONAL`: it waives a charge, it does not grant a tier.

Reads **raw** tags and **raw** `join`, never effective roles, because `join` legality itself
matches raw tags — a role-reading version would claim a mandate the legality check does not
enforce. Seed is the only unit on the roster that qualifies; mechanics TEST 34 asserts that, so a
future unit shipping the same join shape trips a test rather than quietly moving the corpus.

## Related

* [L4 components](l4-components.md) — what happens inside the core layer.
* [Teamwork multiplier](teamwork-multiplier.md) — what L1.5 feeds into.
* [Role activation ripple effects](role-activation-ripple.md) — how a pseudo-role changes each
  layer's answer.
* [Lenient mode](element-resistance.md#lenient-mode) — which L1/L3 disqualifications become costs, for a limited roster or a pinned team.



## Code notes

### [PIPE-01] The solo-carry bonus is sized against the mechanics it sits beside

`FIELD_TIME.SOLO_CARRY_BONUS` is **10**, about a quarter of the mean L4 total of the teams that
collect it. Owner: field-time economy should not outweigh mechanical interactions — "optimise your
field time" is a smaller decision than "bottleneck your resources with three on-field agents". The
penalties (`TRIPLE_ONFIELD_PENALTY`, `ZERO_ONFIELD_PENALTY`) keep full weight: this sizes what
optimising field time is worth, not what wasting it costs.

Two orderings lean on mechanics that sit beside this bonus, and are priced there, not here:

* A stunless team collects the bonus **by construction** (one carry, two supports), so the
  archetype's level is dialled by `STUNLESS_SHILL_CREDIT` — see
  [ARCH-01](../archetypes/README.md#arch-01-stunless-shill-credit-sizing). Pinned by rankings TEST 106.
* Trigger over Roxy behind Claret on electric-weak UCC rests on defense shred against an armorer —
  see [ARM-01](../concepts/armorer-laceration-gash-maim.md#arm-01-defense-shred-is-a-full-value-armorer-lever).
  Pinned by rankings TEST 71.

**Do not widen `RANK_BAND_RATIO` to absorb a gap here.** It governs real allocation for every
boss ([BUCK-01](../bucketing/deadly-assault.md)); redefining "tied" across the allocator to settle
one parity assertion is the wrong trade.

**Off-field pays twice on a Miyabi team, and that is not re-opened.** The disorder-rate doubling
and the sole-carry bonus are different effects of one fact, so both are owed; only the bonus's
magnitude is tunable. Gating the bonus on a genuinely solo damage dealer was measured and flipped
the cohesion fixture's `burnice-over-yanagi-neutral-third` entry red; the magnitude keeps it and
`yanagi-over-burnice-yuzuha-third` both green.

### [PIPE-02] The supportless factor is the whole judgement now

`STRUCTURE_FACTOR` for the no-support tier is **0.75**, and it is the only thing enforcing "a
supportless team never beats its supported counterpart". The case: `Nangong/Miyabi/Vivian` (a
stunner and two anomaly carries, nobody supporting) against `Miyabi/Vivian/Nicole`.

**0.75 is the mildest value that fixes it**, and the factor is the whole lever:
`Nangong/Miyabi/Vivian` has cohesion exactly 1.0, so its structure factor *is* its multiplier.
Below **0.70** the wasted-vortex anti-pattern (rankings TEST 62) breaks.

Owner: do not soften the factor to protect one odd composition — `Lighter/Promeia/Burnice`'s floor
asserts viability, not a number. A SAnby, Seed or Cissia team cannot be used to size this
constant; see [known pitfalls](../notes/known-pitfalls.md).

**Rejected.** Scaling the penalty by how much buff weight the team lands runs **backwards** on the
owner's Miyabi ladder, because Nangong is a buff-rich stunner whose buffs all land. A compression
curve scoped to supportless teams was rejected outright by the owner: a cap is the wrong
mechanism, not merely the wrongly-scoped one.

### [PIPE-04] Ceding the field cedes the primary role

A CONVENTIONAL team with **no on-field carry** is demoted to `UNCONVENTIONAL_VIABLE` (×0.85).
Owner ruling: "by definition, ceding the field means ceding the primary DPS role" — for Orphie as
much as for Vivian.

**The case.** `Nangong/Vivian/Sunna` on Vesper: stunners are excluded from the carry lists, so
Vivian is the lone anomaly carry, matches the hypercarry branch and banks full primary L2 credit,
while Nangong, the only on-field agent, collects the solo-carry bonus. The team stays legal; it
is just not conventional.

**What counts as a carry.** The classifier's filter: DPS, not a stunner, not an effective support
or defense. So Nangong's pseudo-anomaly never makes her the primary, and Remielle and Orphie never
rescue a team. `isOnField` reads the per-team resolution — Burnice is off-field without Velina and
on-field beside her — which is why `onfield` decides rather than whether a sub-DPS role is
conditional.

**Totalize exemption.** A carry with `damage.totalize` **≥ 2** is a primary off-field: Hugo (3),
whose damage is stun time. Pyrois (1) does not qualify, and is on-field by default anyway.

**Order.** Runs right after classification and before the no-support gate, so a supportless team
still takes the harsher 0.75 (e.g. `Nangong/Velina/Vivian`). Only ever demotes, only from
CONVENTIONAL. Pinned by mechanics TEST 42 and rankings TEST 97 (the Vesper ordering).

### [PIPE-05] A stunner beside a stunless carry holds a second support's slot

The attacker + stunner + support shape with a **stunless** carry is classified
`STUNLESS_WITH_STUNNER` (factor **0.959**) rather than CONVENTIONAL. The carry's natural shape is
[stunless](../archetypes/stunless.md) + double support; a stunner there diverges from it, because
the stun window gives her nothing and the slot could hold a second support.

**The stunner's buffs stay fully priced.** They are the only reason a stunner is considered for
such a team at all (owner). Only the composition is marked down.

**It replaces the L2 cut.** Before this, a stunner beside an all-stunless team had its tier and
rank credit cut to 40%. That was a one-off stand-in for the same structural divergence and has
been removed, so the adjustment lives in one place. Removing it also restored full tier
*penalties* for poorly rated stunners, which the 40% had softened: `Pulchra/YSG/Caesar` lost up to
38. Teams already demoted to unconventional-viable by the mismatched-support override (e.g.
`Trigger/YSG/Lucia`) keep the harsher factor and gained back their stunner's tier and rank (+8.6).

**Sizing** (re-sized 2026-11-03, after the buff-weight corrections and ATK at 1.4 [BUFF-16]).
The TEST 4 Nightmare ladder bounds it from below at about 0.948 (Trigger/YSG/Sunna above
YSG/Zhao/Astra) and from above at about 0.964 (Ju Fufu/YSG/Zhao under YSG/Zhao/Astra). Rankings
TEST 106 needs Dialyn/YSG/Sunna and YSG/Zhao/Sunna within one band on Thrall, which needs at least
about 0.957. Either may lead there; Thrall is ice-weak (owner). 0.959 leaves about 2.2 on the
ladder and 1.5 inside the band, at
`MULT.ULTIMATES_BUFF` 1 ([BUFF-13](../data-model/buffs-and-debuffs.md#buff-13-ultimate-damage-buff-buffsultimates-priced-by-frequency-and-role)).
Pinned by mechanics TEST 60 and rankings TEST 4.

### [PIPE-06] The title is paid once

A titled DPS (the `title` tag: void hunters and grandmasters) gets +15 in the L2 tier block. It
used to get a second +15 in the DPS rank block, so a titled carry was paid 30 for one fact. That
was what put Miyabi/Remielle/Vivian on top of Stagnant Aberrant (615.7), above every
Remielle/Velina line, against the owner's playtest (rankings TEST 90). Removed 2026-11-16 (owner).

Measured against the 2026-11-15 corpus: 13,203 rows moved, every one containing a titled unit, 0
exceptions. A titled carry drops 15 raw, less where its rank bonus was already halved. After
calibration refits, Yixuan barely moves: every top rupture team is hers, so the rupture factor
rises to compensate. Miyabi moves for real, because many top anomaly teams don't include her. She
loses #1 on Aberrant (to Phoenix and Aria) and on Marionettes (to Dialyn/Yixuan/Lucia), and keeps
Butcher, Bringer and Revenant. Ye Shunguang keeps Defiler, Thrall and Nightmare; Sunbringer keeps
Kusarikku and Blasphemer.

### [PIPE-07] L2 tier credit is a table

Tiers in `units.json` only take half-step values from 0 to 4, so the old linear formulas only ever
produced nine numbers per role. They are written out as `CARRY_TIER_CREDIT` and
`SUPPORT_TIER_CREDIT`, each giving `[strict, lenient]` per tier. Supports, stunners and defense
share the second table.

| Tier | 0 | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 |
|----|----|----|----|----|----|----|----|----|----|
| Carry, strict | 40 | 35 | 18 | 15 | −10 | −25 | −65 | −90 | −120 |
| Carry, lenient | 40 | 35 | 18 | 15 | −5 | −10 | −25 | −35 | −50 |
| Support/stun/defense, strict | 15 | 13 | 7 | 5 | 0 | −20 | −35 | −35 | −35 |
| Support/stun/defense, lenient | 15 | 13 | 7 | 5 | 0 | −8 | −15 | −15 | −15 |

* **Credit share:** only a carry's positive credit is scaled by its credit share [PIPE-08];
  penalties never are.
* **Guard:** `tierCredit` throws on any tier that is not a half-step from 0 to 4.
* **Named constants:** the rank, titled, wasted-buff and totalize-shape numbers sit beside the
  tables as named constants.

Written as a table, the shape can be questioned. **[CONFIRM: is the 17-point carry drop from T0.5
to T1 intended, when T1 to T1.5 drops only 3?]**

Landed 2026-11-25 with byte-identical scores (strict and lenient, preview units, every variation).

### [PIPE-08] A DPS unit's credit shares come from one function

`dpsCreditShares` turns three flags into the shares of tier, titled and rank credit a DPS unit
keeps:

| Flag | Tier | Titled | Rank |
|----|----|----|----|
| plain secondary (a sub-DPS beside a same-type carry) | ×0.5 | full | full (see known-pitfalls, "Do not halve sub-DPS rank") |
| forced secondary | ×0.5 (not stacked with plain secondary) | the tier share | ×0.5 |
| reaction-disabled | ×0.5 more | the tier share, if forced | ×0.5 more |

**Rank shares apply one after another, and each step is rounded.** This reproduces the old
arithmetic exactly. Removing the intermediate rounding is a separate, score-moving step (scorer
math, round only for display).

### [PIPE-09] The engine scores a unit at its scoring tier, not its displayed tier

Every tier read in `team-scorer.js` goes through `scoringTier(unit)`, which is
`mechanics.tiershift ?? tier`. That covers L2 tier and rank credit [PIPE-07], primary-carry selection,
and the conventional and rupture no-fuss fit credits. The displayed `tier` is untouched; the tier
list and the pull engine keep reading it. The spec is `features/tier-shift.md` (SCORE-171, owner,
2026-11-26).

**Initial shifts:** Phoenix 0.5 → 0, Banyue 1 → 0.5. **Added 2026-11-26:** Severian 0.5 → 0. It's worth about 9
raw to him (5 from the carry tier table, the rest from conventional fit). 7,356 rows rose. The 205 that
dropped are all Severian beside Aria or Promeia: he now outranks them as primary carry, so the team scores as
attack, which flips its rating on anomaly bosses. Those teams sit around 150–200 raw, and their calibrated
scores barely move.

**Measured.** Introducing the helper was byte-identical. The data then moved 6,791 rows, every one
containing Phoenix or Banyue; 6,508 went up. The 283 that went down are all double-carry teams whose
primary carry flipped (Phoenix now outranks Miyabi; Banyue outranks a T1 partner). The largest drop
was 2.4 points.

**Small for Phoenix by design.** The carry tier table pays 40 at T0 and 35 at T0.5, so Phoenix's shift is
worth +5 raw. Banyue's is worth +17 (35 against 18), because the table's big step is between T0.5 and
T1. Phoenix's remaining gap to Sunbringer on Pompey is Sunbringer over-credit (SCORE-174), not tier.

Pinned by mechanics TEST 65.
