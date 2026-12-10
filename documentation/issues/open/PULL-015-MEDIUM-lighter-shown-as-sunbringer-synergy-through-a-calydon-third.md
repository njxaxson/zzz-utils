---
id: PULL-015
title: Lighter is shown as mechanical synergy with Sunbringer, though the pair never joins on its own
priority: medium
area: pull
status: open
opened: 2026-12-09
tags: [PULL-07]
---

## Symptom

On the owner's roster, Pull Recommendations says "Lighter has mechanical synergy with your
Sunbringer". It shows up as a secondary reason on the stunner card and as its own
`mech-synergy-sunbringer` card.

The pair does not join on its own. Lighter's `join` is `[attack, faction]`, and Sunbringer is an
armorer with no faction tag. Sunbringer's join is met by Lighter's stun, but Lighter's join is
not met by Sunbringer. A real Lighter / Sunbringer team needs a third agent to switch Lighter on.
No player would call that synergy.

## Reproduction

```bash
node pull-debug.js -m -d
```

Prints `mech-synergy-sunbringer raw= 45 … Synergy: Lighter`, and under the stunner card
`• Lighter has mechanical synergy with your Sunbringer`.

On this roster, `isValidTeam(Lighter, Sunbringer, t)` holds for these third agents:
Evelyn, Harumasa, Lucy, Piper, Pulchra, Pyrois and Soldier 11. `canShareTeam` drops the attack
carries, so the pair passes only through Lucy, Piper or Pulchra, the owned Sons of Calydon.
`mechanicsFitScore(Lighter, Sunbringer)` is about 31.6.

## Diagnosis

`detectMechanicalSynergies` gates each pair with `legality.canShareTeam` [PULL-07]. That check asks
whether *some* owned third agent can make the trio legal. It does not ask whether the two agents
join each other. A pair held together only by the third slot passes the gate. After that,
`mechanicsFitScore` decides the pair on buffs alone (Lighter's fire buffs against a fire carry).

**Owner ruling, one-way:** "X has mechanical synergy with your Y" requires that the recommended
X join Y. Y's own `join` must be met by one of Y's tags. Y does not have to join X. Example: Seed
joins only attackers, but Dialyn joins attackers, so Dialyn may be recommended for Seed. Lighter
does not join Sunbringer, so that line goes.

Fix: in both pair loops of `detectMechanicalSynergies` (the main targets and the hybrid-supplier
targets), skip any pair where the candidate's `join` is not satisfied by the owned agent alone.
Keep `canShareTeam` as well, because a direct join does not make the trio legal. Coverage-and-gaps
uses that check, and it stays as it is.

## Resolution

-
