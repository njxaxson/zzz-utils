# Burst weights: in-game multipliers to declared weight

The companion to [buff weights](buff-weights.md): the weight a `damage.chain`,
`damage['ultimate:*']` or `damage.enhanced` entry **should** carry, given the in-game multiplier.
Use it when modelling or checking a unit. The bands are the owner's;
`units.json` carries them. What the keys do is in [damage and burst](damage-and-burst.md).
Background: [SCORE-161](../issues/resolved/SCORE-161-HIGH-chain-and-ultimate-magnitudes-drifted-from-game-data.md).

## What each key means (owner ruling)

| Key | Means | Not |
|----|----|----|
| `damage.chain` | **Magnitude**: how big the chain attack's multiplier is | How much the kit cares about chains |
| `scaling.chains` | **Centrality**: the kit really wants more chain attacks | The multiplier |
| `damage['ultimate:strong']` / `['ultimate:weak']` | **Magnitude** of the ultimate | Frequency (`ultimate:double`) or unique benefit (`scaling.ultimates`) |
| `damage.enhanced` | **Magnitude** of the signature enhanced attack | — |

**Who scales on chains** (owner): `scaling.chains` Evelyn 3, Sigrid 2 (her chains feed her
enhanced attack), Pyrois 2, Norma 1, Starlight Billy 1. Everyone else wants chains the normal
amount.

## Source and how to repeat it

zzz.gachabase.net, beta branch, all playable agents. Each agent page serves its data at
`/agents/<id>/<slug>/beta/__data.json` (SvelteKit "devalue" format).

* `dto.skills[*].stats` lists each skill's "DMG Multiplier" rows as references like
  `{Skill:1591015, Prop:1001}`.
* `dto.skill_data` holds `damage_multiplier_base` and `damage_multiplier_step` (in hundredths of a
  percent).
* Value = (base + step × (level − 1)) / 100.

Investment levels ([investment assumptions](../concepts/investment-assumptions.md)): **S-ranks at
M0, skill level 12**; **A-ranks at M6, skill level 16** (M3 and M5 each add 2). A-ranks are marked
*(A)* below.

Checked against the owner's in-game reading: Sigrid's chain is 1887.5 and her ultimate 4379.9.
Some "Additional DMG Multiplier" rows (Kafka, Robin, Lucia, Yanagi) reference properties rather
than skill data and are not resolved here.

## These are modifiers, not damage

**Every number below is a skill modifier, a percentage of the scaling stat (normally ATK), not
damage dealt.** Soukaku's 1763% chain modifies a much smaller ATK than Sigrid's 1888%.

**Real stats can't tell us the base** (owner): equipment dominates and varies by account.

### The rule: a baseline per rarity and class

**Effective size = modifier × class baseline.** The bands are read on the effective size.

| | crit DPS | anomaly DPS | stunner | defense | support |
|----|----|----|----|----|----|
| S-rank | slight overcredit, ~1.1 | **1.0** (reference) | ~0.75 | ~0.7 | ~0.6 |
| A-rank | ~0.95 | ~0.85 | ~0.65 | ~0.6 | least, ~0.5 |

Owner ruling: "fine for now".

* **Crit DPS** covers attack, rupture, armorers, and any anomaly unit that declares `scaling.cd`
  (**Miyabi**). Other anomaly units are not: their crit rate is typically low.
* **Sub-DPS units are treated as DPS** (`pseudoRole: subdps`).
  * **A sub-DPS whose native class is not DPS caps at 1.0**, no crit overcredit (owner): Norma
    and Roxy.
  * Native-DPS sub-DPS keep their class: Cissia and Orphie (attack, crit); Velina, Vivian,
    Remielle, Yanagi, Burnice and Grace (anomaly, 1.0).

## Chain and ultimate bands, by role

Bands are read on the **effective** size and **per role**; the DPS edges are the owner's.

* **DPS and sub-DPS** get magnitude tags, because a free chain, a free ultimate or a chain buff is
  priced by *their* magnitude.
* **Stunners, defense and supports** keep the role baseline: their own chain or ultimate sits low
  in burst ([damage and burst](damage-and-burst.md)). Listed for reference only, not tagged.
  * **Rina is not a sub-DPS** (owner); the support baseline covers her ultimate.
* **Yixuan**'s ultimate is under the 4375 edge; her `ultimate:double: 3` is a separate axis.

### Chain, DPS and sub-DPS (effective size)

| Rung | Effective | Agents |
|----|----|----|
| 3 | 1825+ | Pyrois 2329, Claret 2328, Kafka 2140, Sigrid 2076, Ye Shunguang 1999, Severian 1918, Evelyn 1825 |
| 2 | 1600–1825 | Roxy (sub) 1805, Phoenix 1766, Ellen 1749, Promeia 1662, Billy *(A)* 1652, Aria 1632, Cissia (sub) 1623, Seed 1616, Velina (sub) 1601 |
| 1 | 1380–1600 | Remielle (sub) 1571, Corin *(A)* 1544, Hugo 1543, Sunbringer 1536, Norma (sub) 1506, Starlight Billy 1459, Anton *(A)* 1439, Soldier 11 1392, Miyabi 1384 |
| unannotated | under 1380 | Orphie (sub) 1379, Burnice (sub) 1362, Alice 1333, Vivian (sub) 1318, Piper *(A)* 1311, Zhu Yuan 1294, Jane Doe 1266, Yidhari 1260, SAnby 1241, Banyue 1234, Yanagi (sub) 1187, Nekomata 1180, Yixuan 1173, Grace (sub) 1143, Harumasa 1139 |

### Ultimate, DPS and sub-DPS (effective size)

| Rung | Effective | Agents |
|----|----|----|
| `strong: 4` | 6100+ | Seed 7150, Ye Shunguang 6786 |
| `strong: 3` | 5200–6100 | Severian 5889, Miyabi 5254 |
| `strong: 2` | 4800–5200 | Claret 4955, Sigrid 4818 |
| `strong: 1` | 4375–4800 | Soldier 11 4627, Corin *(A)* 4556, Alice 4525, Velina (sub) 4377, Evelyn 4375 |
| unannotated | 2500–4375 | Zhu Yuan 4351, Harumasa 4299, Roxy (sub) 4263, Ellen 4160, Anton *(A)* 4080, Yixuan 4078, Kafka 4026, Burnice (sub) 4025, Remielle (sub) 4019, Cissia (sub) 3985, Norma (sub) 3874, SAnby 3818, Phoenix 3628, Billy *(A)* 3588, Banyue 3518, Starlight Billy 3503, Nekomata 3457, Vivian (sub) 3374, Hugo 3361, Yidhari 3349, Piper *(A)* 3337, Sunbringer 3315, Aria 3245, Promeia 3077, Yanagi (sub) 3024, Grace (sub) 2958, Jane Doe 2941 |
| `weak` | under 2500 | Pyrois 2194 (`strong: 1` under a wind provision), Orphie (sub) 1538 |

### Stunners, defense and supports

| Agent | Class | Chain (eff.) | Ultimate (eff.) |
|----|----|----|----|
| Robin | defense | 1379 (965) | 4564.6 (3195) |
| Nangong | stun | 1596.8 (1198) | 4203.8 (3153) |
| Zhao | defense | 1541.9 (1079) | 4375.2 (3063) |
| Seth *(A)* | defense | 1665.6 (999) | 4785.8 (2871) |
| Caesar | defense | 1277.9 (895) | 4025.3 (2818) |
| Lycaon | stun | 1275.8 (957) | 3389.2 (2542) |
| Rina | support | 2026.1 (1216) | 4234.2 (2541) |
| Sunna | support | 1623.1 (974) | 4182 (2509) |
| Qingyi | stun | 1295.8 (972) | 3341.6 (2506) |
| Ju Fufu | stun | 1336.9 (1003) | 3328.1 (2496) |
| Dialyn | stun | 1240.8 (931) | 3245 (2434) |
| Astra | support | 1343.9 (806) | 3920 (2352) |
| Soukaku *(A)* | support | 1762.8 (881) | 4703.3 (2352) |
| Ben *(A)* | defense | 1483.8 (890) | 3884 (2330) |
| Anby *(A)* | stun | 1283.4 (834) | 3576.6 (2325) |
| Koleda | stun | 1272.9 (955) | 3097.6 (2323) |
| Pan Yinhu *(A)* | defense | 1494.8 (897) | 3847.9 (2309) |
| Lucia | support | 1233.8 (740) | 3805.7 (2283) |
| Lighter | stun | 1424.9 (1069) | 3016.1 (2262) |
| Trigger | stun | 1150 (863) | 2961.1 (2221) |
| Pulchra *(A)* | stun | 1263.1 (821) | 3295.8 (2142) |
| Lucy *(A)* | support | 1164.4 (582) | 4063.1 (2032) |
| Yuzuha | support | 1198.2 (719) | 2886.4 (1732) |
| Nicole *(A)* | support | 670 (335) | 2064.2 (1032) |

## Enhanced attack — `damage.enhanced`

### What counts (owner ruling)

An enhanced attack **in this model** is burst damage fed by a **unit-specific meter or resource**
that teammates can help build, which is why it comes with a `scaling`. It is the big attack you
save for a stun window. The gachabase "Enhanced" or "EX" label is **not** the test.

| Counts | Doesn't count |
|----|----|
| Miyabi's charged Shimotsuki: 6 dots, fed by EX Specials, ultimates and disorders | Koleda's enhanced basic attack: just her normal combo string, and no team choice gives her more of it |
| Sunbringer's Emberburst / Flag Order finishers | YSG's Gale Suppression: a standard EX Special Attack (owner) |
| Alice's Starshine Waltz | Claret's maim, and an anomaly unit's shock or burn: those are class mechanics |
| | A-ranks: none has a real enhanced attack |

**Ruled out** (owner): Kafka's Disordered Echo, Starlight Billy's Full-Throttle Starlight,
Yidhari's Glacial Crush, Seed's Downfall, Burnice's Double Shot, Banyue's Toppling Mountain and
Lycaon's charged Thrill of the Hunt. Big hits, but no team mechanic gets you more of them; tier and
the base kit carry them.

### Size = modifier × class baseline × uses per stun window

Uses per window are the owner's and count what an ordinary player gets. Where skilled play gets
more (Miyabi and Alice can reach 3–4), the extra comes in through the scaling that feeds the meter
(Miyabi's `scaling.disorders`), not here.

| Agent | Baseline | Resource-fed attack | Modifier % | Uses per window | Effective | Notes |
|----|----|----|----|----|----|----|
| Yixuan | S crit 1.1 | EX Special: Cloud-Shaper, 1343.9% **per second** | 1343.9 | 4 (2 s × 2 ultimates) | 5913 | Once per ultimate. Time-based, hence greedy on stun windows |
| Harumasa | S crit 1.1 | EX Special: Nowhere to Run - Patrol | 1026.8 | 5 | 5647 | |
| Sigrid | S crit 1.1 | Basic Attack: Converging Spear at stage 3 (kept amped via Aerial Patrol Spear) | 1629.7 | 3 | 5378 | Rotation: chain → Spear → EX → Spear → EX → Spear. Chains drive Aerial Patrol Spear, hence `scaling.chains` |
| Miyabi | S crit 1.1 | Basic Attack: Shimotsuki, charge level 3 | 4282.8 | 1 | 4711 | 6 dots: 1 from an EX Special, 3 from an ultimate, 2 from a disorder |
| Severian | S crit 1.1 | Basic Attack: Azure Wind's Shadowhunt | 4056.1 | 1 | 4462 | |
| Promeia | S anomaly 1.0 | EX Special: Execution - Merciless Judgment | 1024.9 | 3 | 3075 | Officially 2; known tech gets 3. Fed by `scaling.abloom: 1` [SCAL-06] |
| Sunbringer | S crit 1.1 (armorer) | EX Special: End of the Long Dark (consumes Flag Order and Embermark) | 2391.4 | 1 | 2631 | |
| Aria | S anomaly 1.0 | Basic Attack: Perfect Pitch, enhanced charge | 642.1 | 4 | 2568 | Up to 8 in a full Angels of Delusion team; typically 4–5 |
| Alice | S anomaly 1.0 | Basic Attack: Starshine Waltz, three-stage charge | 1931.5 | 1 | 1932 | Skilled play gets 3–4 |

### Rungs (owner ruling)

| Rung | Effective | Agents |
|----|----|----|
| 4 | 5000+ | Yixuan 5913, Harumasa 5647, Sigrid 5378 |
| 3 | 3500–5000 | Miyabi 4711, Severian 4462 |
| 2 | 2000–3500 | Promeia 3075, Sunbringer 2631, Aria 2568 |
| 1 | under 2000 | Alice 1932 |

## Code notes

### [BURST-01] Ultimate and enhanced rungs run to 4

`ultimate:strong` and `enhanced` both have a 4th rung, because the effective sizes above split
into four bands (Seed and Ye Shunguang's ultimates; Yixuan, Harumasa and Sigrid's enhanced
attacks). `BURST_ULTIMATE`, `BURST_ENHANCED` and `ULTIMATE_MAGNITUDE` carry a value for rung 4;
`BURST_CHAIN` stops at 3, the top chain band. `damage.chain` is read as magnitude and
`scaling.chains` as centrality. A weak ultimate is worth about 0.4 of a normal one as a free
ultimate (`WEAK_ULTIMATE_MAGNITUDE`, `[ULT-02]`), not zero. When re-tagging a unit, read the band
from the tables here, not from how much the kit "cares" about the instrument.

### [BURST-02] `damage.scar` multiplies the whole burst

Sunbringer's Embermark records the damage she deals, and Emberburst returns a share of it
(owner: about 40%). So it is not another instrument added to the burst sum; it scales the sum. A
kit that loads double ultimates, heavy chains, an enhanced attack and Maim into the stun window
gets a correspondingly large extra block. `BURST_SCAR_RETURN` is `{ 1: 0.15, 2: 0.25, 3: 0.4 }`;
Sunbringer declares `scar: 3`, so her burst weight is multiplied by 1.4. Burst weight only reaches
small channels (stun emergence, recovery debuffs, a stunner sub-DPS's own output). Her
`enhanced` tag is her real enhanced attack, separate from Emberburst. Pinned by mechanics TEST 62.
