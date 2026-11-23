# Burst weights: in-game multipliers to declared weight

> **Applied 2026-11-17.** The bands are the owner's; `units.json` carries them.
> Resolved as [SCORE-161](../issues/resolved/SCORE-161-HIGH-chain-and-ultimate-magnitudes-drifted-from-game-data.md).

This is the companion to [buff weights](buff-weights.md): the weight a `damage.chain`,
`damage['ultimate:*']` or `damage.enhanced` entry **should** carry, given the in-game multiplier.
Use it when modelling a new unit, and when checking an existing one. What the keys do is in
[damage and burst](damage-and-burst.md).

## What each key means (owner, 2026-11-17)

| Key | Means | Not |
|----|----|----|
| `damage.chain` | **Magnitude**: how big the chain attack's multiplier is | How much the kit cares about chains |
| `scaling.chains` | **Centrality**: the kit really wants more chain attacks | The multiplier |
| `damage['ultimate:strong']` / `['ultimate:weak']` | **Magnitude** of the ultimate | Frequency (`ultimate:double`) or unique benefit (`scaling.ultimates`) |
| `damage.enhanced` | **Magnitude** of the signature enhanced attack | — |

**Who scales on chains** (owner): Evelyn, Pyrois and **Sigrid** (her chains feed her enhanced
attack); to a lesser extent Starlight Billy and Norma. Everyone else wants chains the normal amount.

* **Weights (owner, 2026-11-17; Sigrid 3 → 2 on 2026-11-19, players):** Evelyn 3, Sigrid 2, **Pyrois 2, Norma 1, Starlight Billy 1**.
  Today only Evelyn and Sigrid declare it, so Pyrois, Norma and Starlight Billy are additions.
* **Today's `damage.chain: 3/2` tags** (Severian, Evelyn, Norma, Pyrois, Starlight Billy) were
  written as centrality, so all of them get re-read as magnitude below.

## Source and how to repeat it

zzz.gachabase.net, beta branch, extracted 2026-11-17 for all 64 playable agents. Each agent page
serves its data at `/agents/<id>/<slug>/beta/__data.json` (SvelteKit "devalue" format).

* `dto.skills[*].stats` lists each skill's "DMG Multiplier" rows as references like
  `{Skill:1591015, Prop:1001}`.
* `dto.skill_data` holds `damage_multiplier_base` and `damage_multiplier_step` (in hundredths of a
  percent).
* Value = (base + step × (level − 1)) / 100.

Investment levels ([investment assumptions](../concepts/investment-assumptions.md)):

* **S-ranks at M0: skill level 12.**
* **A-ranks at M6: skill level 16** (M3 and M5 each add 2). A-ranks are marked *(A)* below.

Checked against the owner's in-game reading: Sigrid's chain is 1887.5 and her ultimate 4379.9.
Some "Additional DMG Multiplier" rows (Kafka, Robin, Lucia, Yanagi) reference properties rather
than skill data and are not resolved here.

## These are modifiers, not damage

**Every number below is a skill modifier, a percentage of the agent's scaling stat (normally ATK).
It is not the damage dealt.** Soukaku's 1763% chain modifies a much smaller ATK than Sigrid's
1888% does. So a big modifier on a low base is not a big hit (owner, 2026-11-17).

**Real stats can't tell us the base** (owner, 2026-11-17). Equipment dominates, and it varies by
account: one Remielle has 4000+ ATK and 430 AP, far above her level-60 base, and not every
account's Remielle is built that way. Supports stack ATK because their buffs scale on it, but
3000 ATK on Lucy is worth far less than 3000 ATK on Ellen. And crit DPS land crits on their burst,
so crit damage multiplies the modifier too. It is too variable to model from stats.

### The rule: a baseline per rarity and class

**Effective size = modifier × class baseline.** The bands are read on the effective size.

| | crit DPS | anomaly DPS | stunner | defense | support |
|----|----|----|----|----|----|
| S-rank | slight overcredit, ~1.1 | **1.0** (reference) | ~0.75 | ~0.7 | ~0.6 |
| A-rank | ~0.95 | ~0.85 | ~0.65 | ~0.6 | least, ~0.5 |

Settled by the owner (2026-11-17), "fine for now".

* **Crit DPS** covers attack, rupture, and any anomaly unit that declares `scaling.cd` (**Miyabi
  counts here**).
* **Armorers are crit**: when they crit, they deal extra damage.
* **Anomaly units are not**, because their crit rate is typically low, so crit damage can't be counted on.
* **Sub-DPS units are treated as DPS**, whatever their native class (`pseudoRole: subdps`).
  * **A sub-DPS whose native class is not DPS caps at 1.0**, with no crit overcredit (owner, 2026-11-17).
    That is Norma and Roxy (stunners).
  * Native-DPS sub-DPS keep their class: Cissia and Orphie (attack, crit); Velina, Vivian, Remielle,
    Yanagi, Burnice and Grace (anomaly, 1.0).
* Investment as above: S-rank modifiers at skill level 12, A-rank at 16.

## Chain and ultimate bands, by role

Bands are read on the **effective** size (modifier × class baseline) and **per role**. The DPS
edges are the owner's (2026-11-17).

* **DPS and sub-DPS** get magnitude tags, because a free chain, a free ultimate or a chain buff is
  priced by *their* magnitude.
* **Stunners, defense and supports** keep the role baseline: their own chain or ultimate sits low
  in burst, as [damage and burst](damage-and-burst.md) describes. They are listed for reference
  only, not tagged.
  * **Rina is not a sub-DPS** (owner). Her `ultimate:strong: 2` goes; the support baseline covers her.
* **Yixuan** drops to unannotated (4078 effective, under the 4375 edge). Owner: she was being
  credited with an ultimate magnitude she doesn't have. Her `ultimate:double: 3` (the extra
  ultimate) is a separate axis and is untouched.

### Chain, DPS and sub-DPS (effective; raw and current tag in brackets)

| Rung | Effective | Agents |
|----|----|----|
| 3 | 1825+ | Pyrois 2329 (2117.6; now 3), Claret 2328 (2116.2), Kafka 2140 (2139.8), Sigrid 2076 (1887.5), Ye Shunguang 1999 (1817.2), Severian 1918 (1743.7; now 3), Evelyn 1825 (1658.7; now 3) |
| 2 | 1600–1825 | Roxy (sub) 1805 (1805.3), Phoenix 1766 (1766), Ellen 1749 (1589.9), Promeia 1662 (1662.4), Billy *(A)* 1652 (1738.7), Aria 1632 (1632.4), Cissia (sub) 1623 (1475.9), Seed 1616 (1469), Velina (sub) 1601 (1601.2) |
| 1 | 1380–1600 | Remielle (sub) 1571 (1570.6), Corin *(A)* 1544 (1624.8), Hugo 1543 (1402.9), Sunbringer 1536 (1396.5), Norma (sub) 1506 (1506.2; now 3), Starlight Billy 1459 (1326.2; now 2), Anton *(A)* 1439 (1515.2), Soldier 11 1392 (1265), Miyabi 1384 (1258.3) |
| unannotated | under 1380 | Orphie (sub) 1379 (1253.3), Burnice (sub) 1362 (1361.8), Alice 1333 (1332.9), Vivian (sub) 1318 (1317.8), Piper *(A)* 1311 (1541.8), Zhu Yuan 1294 (1176), Jane Doe 1266 (1266.2), Yidhari 1260 (1145.8), SAnby 1241 (1128.1), Banyue 1234 (1121.9), Yanagi (sub) 1187 (1187.1), Nekomata 1180 (1073), Yixuan 1173 (1066.6), Grace (sub) 1143 (1143.3), Harumasa 1139 (1035.7) |

### Ultimate, DPS and sub-DPS (effective; raw and current tag in brackets)

| Rung | Effective | Agents |
|----|----|----|
| `strong: 4` | 6100+ | Seed 7150 (6500.2; now strong 3), Ye Shunguang 6786 (6168.7; now strong 3) |
| `strong: 3` | 5200–6100 | Severian 5889 (5353.8; now strong 2), Miyabi 5254 (4776.1; now strong 2) |
| `strong: 2` | 4800–5200 | Claret 4955 (4504.8), Sigrid 4818 (4379.9; now weak 2) |
| `strong: 1` | 4375–4800 | Soldier 11 4627 (4206.2), Corin *(A)* 4556 (4796.3), Alice 4525 (4524.7), Velina (sub) 4377 (4377.3), Evelyn 4375 (3977.3; now strong 1) |
| unannotated | 2500–4375 | Zhu Yuan 4351 (3955.4), Harumasa 4299 (3908.6), Roxy (sub) 4263 (4263.3), Ellen 4160 (3781.7), Anton *(A)* 4080 (4294.4), Yixuan 4078 (3706.9; now strong 1), Kafka 4026 (4025.6), Burnice (sub) 4025 (4025.2), Remielle (sub) 4019 (4019.4), Cissia (sub) 3985 (3622.7), Norma (sub) 3874 (3873.6), SAnby 3818 (3470.7), Phoenix 3628 (3627.8), Billy *(A)* 3588 (3777.2), Banyue 3518 (3197.8), Starlight Billy 3503 (3184.9), Nekomata 3457 (3143), Vivian (sub) 3374 (3374.2), Hugo 3361 (3055), Yidhari 3349 (3044.5), Piper *(A)* 3337 (3925.4), Sunbringer 3315 (3013.5), Aria 3245 (3245), Promeia 3077 (3077.3), Yanagi (sub) 3024 (3024.3), Grace (sub) 2958 (2958.3), Jane Doe 2941 (2941.3) |
| `weak` | under 2500 | Pyrois 2194 (1994.7; now strong cond), Orphie (sub) 1538 (1398.3) |

### Stunners, defense and supports

| Agent | Class | Chain (eff.) | Ultimate (eff.) | Current tags |
|----|----|----|----|----|
| Robin | defense | 1379 (965) | 4564.6 (3195) |  |
| Nangong | stun | 1596.8 (1198) | 4203.8 (3153) |  |
| Zhao | defense | 1541.9 (1079) | 4375.2 (3063) |  |
| Seth *(A)* | defense | 1665.6 (999) | 4785.8 (2871) |  |
| Caesar | defense | 1277.9 (895) | 4025.3 (2818) |  |
| Lycaon | stun | 1275.8 (957) | 3389.2 (2542) |  |
| Rina | support | 2026.1 (1216) | 4234.2 (2541) | strong 2 |
| Sunna | support | 1623.1 (974) | 4182 (2509) |  |
| Qingyi | stun | 1295.8 (972) | 3341.6 (2506) |  |
| Ju Fufu | stun | 1336.9 (1003) | 3328.1 (2496) |  |
| Dialyn | stun | 1240.8 (931) | 3245 (2434) |  |
| Astra | support | 1343.9 (806) | 3920 (2352) |  |
| Soukaku *(A)* | support | 1762.8 (881) | 4703.3 (2352) |  |
| Ben *(A)* | defense | 1483.8 (890) | 3884 (2330) |  |
| Anby *(A)* | stun | 1283.4 (834) | 3576.6 (2325) |  |
| Koleda | stun | 1272.9 (955) | 3097.6 (2323) |  |
| Pan Yinhu *(A)* | defense | 1494.8 (897) | 3847.9 (2309) |  |
| Lucia | support | 1233.8 (740) | 3805.7 (2283) |  |
| Lighter | stun | 1424.9 (1069) | 3016.1 (2262) |  |
| Trigger | stun | 1150 (863) | 2961.1 (2221) |  |
| Pulchra *(A)* | stun | 1263.1 (821) | 3295.8 (2142) |  |
| Lucy *(A)* | support | 1164.4 (582) | 4063.1 (2032) |  |
| Yuzuha | support | 1198.2 (719) | 2886.4 (1732) |  |
| Nicole *(A)* | support | 670 (335) | 2064.2 (1032) |  |

## Enhanced attack — `damage.enhanced`

### What counts (owner, 2026-11-17)

An enhanced attack **in this model** is burst damage fed by a **unit-specific meter or resource**
that teammates can help build, which is why it comes with a `scaling`. It is the big attack you
save for a stun window.

| Counts | Doesn't count |
|----|----|
| Miyabi's charged Shimotsuki: 6 dots, fed by EX Specials, ultimates and disorders | Koleda's enhanced basic attack: just her normal combo string, and no team choice gives her more of it |
| Sunbringer's Ember Scar / Flag Order finishers | YSG's Gale Suppression: a standard EX Special Attack (owner) |
| Alice's Starshine Waltz | Claret's maim, and an anomaly unit's shock or burn: those are class mechanics |
| | A-ranks: none has a real enhanced attack |

So the gachabase "Enhanced" or "EX" label is **not** the test. Most units have no enhanced attack
in this sense.

### Size = modifier × class baseline × uses per stun window

Uses per window are the owner's (2026-11-17). They count what an ordinary player gets, not a
master's. Where skilled play gets more (Miyabi and Alice can reach 3–4 enhanced attacks a
window), the extra comes in through the scaling that feeds the meter: Miyabi's credit for
oversupplied disorders. It is not counted again here.

| Agent | Baseline | Resource-fed attack | Modifier % | Uses per window | Effective | Tag today | Notes |
|----|----|----|----|----|----|----|----|
| Yixuan | S crit 1.1 | EX Special: Cloud-Shaper, 1343.9% **per second** | 1343.9 | 4 (2 s × 2 ultimates) | 5913 | 2 | Cloud-Shaper triggers once per ultimate; a third rarely fits in a window. Time-based damage is why she is greedy on stun windows |
| Harumasa | S crit 1.1 | EX Special: Nowhere to Run - Patrol | 1026.8 | 5 | 5647 | 3 | |
| Sigrid | S crit 1.1 | Basic Attack: Converging Spear at stage 3 (kept amped via Aerial Patrol Spear) | 1629.7 | 3 | 5378 | 3 | Rotation: chain → Spear → EX → Spear → EX → Spear. Chains drive Aerial Patrol Spear, hence `scaling.chains: 3` |
| Miyabi | S crit 1.1 | Basic Attack: Shimotsuki, charge level 3 | 4282.8 | 1 | 4711 | 3 | 6 dots: 1 from an EX Special, 3 from an ultimate, 2 from a disorder. Skilled play gets 3–4 via oversupplied disorders (`scaling.disorders`) |
| Severian | S crit 1.1 | Basic Attack: Azure Wind's Shadowhunt | 4056.1 | 1 | 4462 | 2 | |
| Promeia | S anomaly 1.0 | EX Special: Execution - Merciless Judgment | 1024.9 | 3 | 3075 | 2 | Officially 2; known tech gets 3. **Missing `scaling.abloom: 1`**, which feeds this attack (owner): a data fix |
| Sunbringer | S crit 1.1 (armorer) | EX Special: End of the Long Dark (consumes Flag Order and Ember Scar) | 2391.4 | 1 | 2631 | 3 | |
| Aria | S anomaly 1.0 | Basic Attack: Perfect Pitch, enhanced charge | 642.1 | 4 | 2568 | 2 | Up to 8 in a full Angels of Delusion team; typically 4–5 |
| Alice | S anomaly 1.0 | Basic Attack: Starshine Waltz, three-stage charge | 1931.5 | 1 | 1932 | 2 | Skilled play gets 3–4 |

### Rungs (owner, 2026-11-17)

| Rung | Effective | Agents (tag today → new) |
|----|----|----|
| 4 | 5000+ | Yixuan 5913 (2 → 4), Harumasa 5647 (3 → 4), Sigrid 5378 (3 → 4) |
| 3 | 3500–5000 | Miyabi 4711 (3, unchanged), Severian 4462 (2 → 3) |
| 2 | 2000–3500 | Promeia 3075 (2, unchanged), Sunbringer 2631 (3 → 2), Aria 2568 (2, unchanged) |
| 1 | under 2000 | Alice 1932 (2 → 1) |

`enhanced` gets a 4th rung, so the engine's burst rungs (`enhanced: 3` ≡ `strong: 1/2` today) need
re-mapping along with the ultimate rungs. Miyabi's skilled-play surplus is credited through
`scaling.disorders`, not this tag. Sunbringer's drop is the one to watch when the re-tag is
measured.

### Ruled out (owner, 2026-11-17)

Kafka's Disordered Echo, Starlight Billy's Full-Throttle Starlight, Yidhari's Glacial Crush,
Seed's Downfall, Burnice's Double Shot, Banyue's Toppling Mountain and Lycaon's charged Thrill of
the Hunt are big hits that can land in a stun window. But they are not enhanced attacks in this
model: no team mechanic lets you get more of them. They are part of each kit's overall quality,
carried by tier and the base kit.

## Open for the owner

Nothing. The mapping is complete and applied (2026-11-17), including Promeia's
`scaling.abloom: 1` [SCAL-06].

## Before the re-tag lands

* **The scorer's ultimate code needs revisiting, not just new numbers** (owner). That covers
  `getUltimateMagnitude`, the `ultimate:weak` zeroing [ULT-02], the replace-cost penalty for
  free ultimates on a weak ultimate, and the burst rungs in [damage and burst](damage-and-burst.md)
  that equate `enhanced: 3` with `strong: 1/2`. Required changes:
  * a 4th strong rung, and a 4th enhanced rung;
  * weak earns about 0.4 instead of zero or a penalty;
  * `damage.chain` read as magnitude, `scaling.chains` as centrality.
* Then the re-tag is applied one step at a time and measured, and the per-rung engine values
  (`CHAIN_MAGNITUDE`, `ULTIMATE_MAGNITUDE`, the burst rungs) are set from what falls out.

## Code notes

### [BURST-02] `damage.scar` multiplies the whole burst

Sunbringer's ember scar records the damage she deals and returns a share of it when detonated (owner,
2026-11-22: about 40%). So it is not another instrument added to the burst sum; it scales the sum. A
kit that loads double ultimates, heavy chains, an enhanced attack and Maim into the stun window gets a
correspondingly large extra block. `BURST_SCAR_RETURN` is `{ 1: 0.15, 2: 0.25, 3: 0.4 }`; Sunbringer
declares `scar: 3`, so her burst weight goes 3.25 -> 4.54. Burst weight only reaches small channels
(stun emergence, recovery debuffs, a stunner sub-DPS's own output), and with `scaling.greedy: 3` this
lifted her about 18 calibrated. Before this, ember scar was approximated by `enhanced: 2`; she now
also has a real enhanced attack, which keeps that key. Pinned by mechanics TEST 62.
