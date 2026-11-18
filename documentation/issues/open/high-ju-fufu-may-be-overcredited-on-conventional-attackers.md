---
id: SCORE-158
title: Ju Fufu beats Norma and Dialyn on almost every modern conventional attacker (and over Roxy)
priority: high
area: scoring
status: open
opened: 2026-11-16
tags: [BUFF-13, BUFF-16]
related: [high-free-chains-undercredited-without-declared-chain-scaling.md, ../deferred/medium-crit-damage-buff-looks-overpriced.md]
---

## Symptom

On the attackers that matter (owner, 2026-11-16: Severian, Sigrid, Pyrois, Nekomata, Soldier 11,
Evelyn), Ju Fufu is the best stunner almost everywhere except where the carry declares
`scaling.chains`. A 2.0 unit at P6 beating the 3.3 rerun Norma, and Dialyn, on nearly every
conventional attacker is not realistic. Some attackers should favour her, but not all.

Best team per stunner, per boss, on bosses where all three are viable (`score-dump.mjs --preview`,
2026-11-15 data):

| Attacker | Bosses | Best: Ju Fufu / Norma / Dialyn | Ju Fufu − Dialyn (median) | Ju Fufu − Norma (median) |
|----|----|----|----|----|
| Severian | 15 | 12 / 0 / 3 | +13.0 | +17.5 |
| Sigrid | 10 | 1 / 9 / 0 | +22.9 | −32.2 |
| Pyrois | 14 | 14 / 0 / 0 | +43.3 | +34.6 |
| Nekomata | 13 | 9 / 0 / 4 | +10.8 | +9.1 |
| Soldier 11 | 15 | 15 / 0 / 0 | +35.3 | +23.0 |
| Evelyn | 15 | 0 / 14 / 1 | −7.4 | −22.0 |

Sigrid and Evelyn are the exceptions only because they declare `scaling.chains`, which is what
makes Norma's free chains pay ([SCORE-156](high-free-chains-undercredited-without-declared-chain-scaling.md)).
Even on Sigrid, Ju Fufu beats Dialyn by 22.9.

## Framing (owner, 2026-11-18): the stunner ladder is a statement about game direction

This is the acceptance test for the issue, and the most important framing in it. If Ju Fufu
reads as the best stunner overall, or as not a good enough stunner, the engine is out of sync
with the game's direction and users will not trust it. Release blocker.

* **Dialyn is the anchor.** Beloved and heavily invested. Hoyo can let her slip a little but not
  drop hard.
* **Norma and Roxy are the season-3 stunners**, built as **sidegrades to Dialyn**: sometimes
  better, sometimes worse, almost always a decent substitute. They split by archetype: **Roxy for
  armorers, Norma for attackers and rupture.** Beside Sigrid or Severian, Norma over Roxy is fine as
  long as they are relatively close; the carry can run either. Roxy is expected to lead on wind-weak
  bosses, or the reason she does not must be understood.
* **Ju Fufu's P6 gets the same sidegrade treatment.** It answers players who felt she was "done
  dirty" when Dialyn arrived three months after her: she may *sometimes* beat Dialyn (Wandering
  Hunter always favoured her), but she must not dominate her.
* **On the carries Hoyo is selling now (Severian, Sigrid), Ju Fufu cannot be the best stunner on a
  majority of non-suboptimal boss matchups.** Hoyo did not give her a P6 that trumps the stunners
  it is selling.
* **Older carries have more freedom** (Starlight Billy, Evelyn, Yidhari, and other pre-season-3
  carries). Her P6 is meant to re-enable them with new synergy, so a flip toward Ju Fufu there is
  fine (although not necessarily expected, just to be clear).

### Acceptance

1. Severian and Sigrid: Ju Fufu is the best stunner on **fewer than half** of their
   non-suboptimal matchups. The overall boss set includes some cases where either Sigrid or Severian are disqualified due to resistance, but not both of them (bolded bosses are considered best matchup for at least one of them): Butcher, **Marionnettes**, UCC, **Typhon**, Bringer, Defiler, **Thrall**, Nightmare, **Revenant**. 

2. Ju Fufu does not dominate **either** season-3 stunner beside Severian or Sigrid: beating Roxy on
   most matchups is as bad as beating Norma. Norma ahead of Roxy is fine if they are close - within 2-3 epsilon bands unless one is clearly favored over the other due to weakness or resistance. 
3. Ju Fufu against Dialyn: she wins some matchups (Wandering Hunter among them), never most (up to 45% of the time).
4. Older carries are unconstrained beyond "Ju Fufu is a real option", although if JF dominates amongst them that is likely an indication of a problem.

### Where it stands (2026-11-18, calibrated, best single-stunner team per boss)

| Carry | All bosses: Ju Fufu / Norma / Roxy / Dialyn | Great+ only |
|----|----|----|
| Severian | 10 / 0 / **0** / 6 of 16 | 4 / 0 / **0** / 3 of 7 |
| Sigrid | 0 / 8 / **0** / 3 of 11 | 0 / 6 / **0** / 0 of 6 |
| Pyrois | 2 / 10 / 2 / 2 of 16 | 0 / 4 / 1 / 2 of 7 |
| Nekomata | 7 / 0 / 0 / 8 of 15 | 0 / 0 / 0 / 3 of 3 |
| Soldier 11 | 13 / 0 / 0 / 0 of 13 | 3 / 0 / 0 / 0 of 3 |
| Hugo | 5 / 0 / 2 / 4 of 11 | 3 / 0 / 1 / 1 of 5 |
| Ellen | 7 / 0 / 0 / 4 of 11 | 1 / 0 / 0 / 0 of 1 |
| Evelyn, Starlight Billy, Yidhari | Norma nearly everywhere; Ju Fufu 0 | |

Criterion 1 fails for Severian. Criterion 2 fails on both carries through **Roxy**: Ju Fufu beats
her on every boss where both are viable except the fire-resistant ones, by 3–15 beside Sigrid
(Revenant 390.2 against 380.9) and 8–25 beside Severian. Norma beating Roxy beside Sigrid (by
15–35) is allowed by the framing, though the larger gaps may not count as close.

Wind-weak bosses, Severian (calibrated):

| Boss | Dialyn | Ju Fufu | Roxy | Norma |
|----|----|----|----|----|
| Thrall & Sobek | 386.5 | 374.5 | 366.0 | 365.2 |
| Scorched Horizon | 363.6 | 368.1 | 359.7 | 352.6 |

Roxy does lead Norma there, as expected, but still trails Ju Fufu. Beside Sigrid (who declares
`anomaly:wind: 1`) Roxy trails Norma by about 23 on both. Script: `stunladder.mjs` in the session
scratchpad.

## Reproduction

```bash
node score-dump.mjs --preview > matchups/now.txt
```

Then take the best-scoring team per (attacker, boss) for each of Norma, Ju Fufu and Dialyn.

## Diagnosis

Not yet worked. What Ju Fufu gives any carry is about 45 before element (chain buff 17.5, more
with `damage.chain`: Pyrois and Severian have 3; ult energy 7.8; crit damage 7.0; ult buff 4;
stun multiplier 3.3). Candidates, to measure rather than assume:

* The chain buff pays a flat baseline to every carry, while free chains pay only to declared
  needs ([SCORE-156](high-free-chains-undercredited-without-declared-chain-scaling.md)).
  Fixing that may close much of the Norma gap without touching Ju Fufu.
* The crit-damage price ([SCORE-150](../deferred/medium-crit-damage-buff-looks-overpriced.md))
  adds 7.0 to her everywhere.
* Nothing explains Ju Fufu over Dialyn by 11–43 yet. Dialyn's free ultimate (23.4) and DMG (6)
  are her main lines, and she gets no field-time bonus because she's on-field.

**Traced 2026-11-17 (neutral boss, X / carry / Sunna).** What each stunner pays the carry:

| Stunner | → Sigrid | → Severian | Why they differ |
|----|----|----|----|
| Ju Fufu | 35.7 | 57.5 | Chain buff 17.5 against 25.4 (Severian's `damage.chain: 3`); ultimate energy 0 against 9.8 and ultimate buff 1 against 4 (his strong ultimate) |
| Dialyn | 31.6 | 56.4 | Free ultimates −4.5 against 29.3: Sigrid's weak ultimate wastes them [ULT-02] |
| Lighter | 38.1 | 15.1 | Sigrid takes recovery 27.5 and an ice buff |
| Norma | 52.5 | 25.3 | Sigrid's `need(chains)` 16.8 and recovery 18.4 |

On top of the pair terms, Severian gets a flat +35 conventional fit [COMP-01] on every team.

So beside Norma or Lighter, Sigrid and Severian are within 0–14 points on every boss. Beside Ju
Fufu, Dialyn or Roxy, Severian leads by 20–77.

Ju Fufu's dominance is mostly the gap in [SCORE-156]: raising free-chain pricing hands the
conventional attackers back to Norma (see the table there). Her flat lines (crit damage 7.0,
ultimate energy, the chain buff baseline 17.5) were not changed in any probe.

**After the burst re-tag (2026-11-17).** Ju Fufu's chain buff (`buffs.chains: 3`) pays every carry
17.5 × its chain magnitude, and a sub-DPS stunner at the sub-DPS share. The re-tag raised chain
magnitudes, so the buff now pays more.

On Scorched Horizon, Ju Fufu / Roxy / Hugo collects **33.8 raw** from this one buff: 20.1 into Hugo
(chain band 1) and 13.7 into Roxy (chain band 2, as a sub-DPS). That is what lifted it past
Nangong / Miyabi / Astra in rankings TEST 101, a margin of 2.4 calibrated before the re-tag. The
owner calls that an engine problem, not a re-pin.

A stunless carry now keeps only a quarter of the buff [BUFF-17].

See the **Stage 1 diagnosis** in [SCORE-156](high-free-chains-undercredited-without-declared-chain-scaling.md): options B and C are the Ju Fufu levers. C (`CHAINS_BUFF` 10 → 7, with free chains at 3.0) balances Severian's best stunner at 5 / 4 / 5 and closes the Revenant gap to 8.1.

## Resolution

**Partly applied 2026-11-17 (owner): Ju Fufu's chain buff priced at her real 30%.** `CHAIN_BUFF_WORTH`
gains a 30% rung (1 = 20%, 2 = 25%, 3 = 30%, 4 = 35%); Ju Fufu stays at 3, Koleda moves to 4 (no
change for her). 7,271 Ju Fufu rows moved down, 0 exceptions.

**Where it stands after both fixes** (free chains at 3.0 to the primary DPS only [SCORE-156], and her
chain buff at 30%):

| Attacker | Bosses | Best: Ju Fufu / Norma / Dialyn | Ju Fufu − Dialyn (median) | Ju Fufu − Norma (median) | Ju Fufu leads inside one rank band |
|----|----|----|----|----|----|
| Severian | 14 | 11 / 0 / 3 (was 12 / 0 / 3) | +2.3 (was +13.0) | +5.4 (was +17.5) | 5 of 11 |
| Sigrid | 9 | 0 / 9 / 0 (was 1 / 9 / 0) | −5.8 (was +22.9) | −25.0 (was −32.2) | – |
| Pyrois | 13 | 5 / 8 / 0 (was 14 / 0 / 0) | +31.1 (was +43.3) | 0.0 (was +34.6) | 5 of 5 |
| Nekomata | 12 | 8 / 0 / 4 (was 9 / 0 / 4) | +8.7 (was +10.8) | +2.6 (was +9.1) | 7 of 8 |
| Soldier 11 | 14 | 14 / 0 / 0 (was 15 / 0 / 0) | +38.5 (was +35.3) | +9.2 (was +23.0) | 1 of 14 |
| Evelyn | 14 | 0 / 14 / 0 (was 0 / 14 / 1) | −11.8 (was −7.4) | −34.2 (was −22.0) | – |
| Starlight Billy | 10 | 0 / 10 / 0 | +8.3 | −19.6 | – |
| Yidhari | 10 | 0 / 10 / 0 | +8.5 | −7.2 | – |
| Hugo | 9 | 9 / 0 / 0 | – | +16.7 | 0 of 9 |
| Ellen | 9 | 8 / 0 / 1 | +12.9 | +11.4 | 0 of 8 |

Measured 2026-11-17 after both fixes, `score-dump.mjs --preview`, the same method as the
Symptom table. A team holding two of the three stunners is not counted towards either
(Pyrois's best lines often carry Ju Fufu *and* Norma; counting them gave 13 / 0 / 0). Medians
include those teams, so Pyrois's and Hugo's read 0.0.

The margins collapsed: most of Ju Fufu's remaining wins over Norma and Dialyn on Severian, Pyrois and
Nekomata are inside one rank band, so Deadly Assault treats them as ties. **Still clearly ahead:**
Soldier 11 (13 of 14 outside the band, +38.5 over Dialyn), Hugo and Ellen. Still open: whether those
are right, and whether her remaining lines (crit damage 7.0, ultimate energy, the flat chain-buff
baseline) are. The Revenant Severian–Sigrid gap is 13.6 calibrated.
