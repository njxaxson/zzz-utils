---
id: SCORE-158
title: Ju Fufu beats Norma and Dialyn on almost every modern conventional attacker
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

## Resolution

-
