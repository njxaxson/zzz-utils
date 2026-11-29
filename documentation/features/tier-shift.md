# FEATURE: Tier shift (scoring tier vs display tier)

**Status:** implemented on `post34` (2026-11-26), from SCORE-171 (owner direction, post-shill-round walk).

## The problem

A unit's tier mixes two things:

* **Capability:** what the unit does when played well, on its right team.
* **Holistic account value:** skill floor, team-composition flexibility, and whether the unit has had
  time to prove itself.

The tier list should show the holistic tier, because that is what a pull decision needs. Scoring, though,
is about a team that is already assembled and played well, so it should use capability.

Two units show the gap:

* **Phoenix** has the highest damage ceiling in the game by a huge margin. Owner figures: about 900K,
  against Sunbringer's 700K and the next tier (Sigrid, Severian, YSG) around 650K. She is listed T0.5
  because without Velina and Remielle she tanks hard. Scored as T0.5, she loses to Sunbringer on a
  neutral-archetype fire-weak boss (Pompey), and needed the Blasphemer escape hatch to lead there.
* **Banyue** is T0.5 in capability, ahead of Evelyn's T1. He is listed T1 because the average player
  gets more from the easier Evelyn, but players who own Banyue know how to play him.

## The solution

`mechanics.tiershift` is the tier the scoring engine treats the unit as. The displayed `tier` is
unchanged; the tier list, the pull engine and every account-value consumer keep reading it.

```json
"mechanics": { "tiershift": 0 }
```

* **Engine:** every tier read in `team-scorer.js` goes through `scoringTier(unit)`, which is
  `mechanics.tiershift ?? tier`. That covers L2 tier and rank credit, primary-carry selection, and
  the conventional and rupture no-fuss fit credits [PIPE-09].
* **Values:** half-steps from 0 to 4, like `tier`. `tierCredit` throws on anything else.
* **Initial set (owner):**
  * Phoenix `tiershift: 0` (tier 0.5).
  * Banyue `tiershift: 0.5` (tier 1).
  * Severian (T0.5 → 0), applied 2026-11-26: after Nightmare's re-rating to attack +1, he fell 0.2 under
    Great there; the owner: "Severian is REALLY strong".

## Rules for adding one

* A tier shift says the unit's **capability** differs from its listed tier, for reasons that don't
  affect a well-played, well-built team. It's not a tuning lever for a single ladder: fix credit,
  not kit.
* Owner ruling per unit. Record the reason in the unit's tier notes.
