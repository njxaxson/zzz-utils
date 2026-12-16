# The Pull Recommendation Engine

`pull-engine.js` answers a different question from the scorer: **which unowned unit would most
improve this roster?**

## Why it shares the scorer's vocabulary

A unit is worth pulling because of the teams it lets you build. So roster gaps are expressed in
the same terms the scorer uses to reward teams.

The engine imports directly from `team-scorer.js` — the effective-scaling and effective-role
lookups, the conditional resolvers — so a data change propagates to both. The connection is
conceptual, not merely mechanical.

**It never calls `scoreTeamForBoss`.** It reasons about mechanics, not about matchups, so it has
no notion of a raw or calibrated score.

## The flow

1. Bucket the roster
2. Score [coverage](coverage-and-gaps.md)
3. [Detect gaps](coverage-and-gaps.md#gap-detectors)
4. Rank candidates per gap, using [`mechanicsFitScore`](mechanics-fit-score.md)
5. Regroup gaps into [per-unit cards](cards-and-priority.md)
6. Assign [priority](cards-and-priority.md#priority)
7. Apply [codependency gating](codependency-gating.md): the deduced checks, then the unit's
   priority ceiling. A declared `{ cases }` spec replaces the deduced drop rather than stacking
   with it, and one with a `countTag` clause gives the unit a team card — the
   [partner ladder](partner-ladder.md)

## Running it

`pull-debug.js` drives it from the CLI. See the
[CLI reference](../tooling/cli-reference.md#scripts).

## Code notes

### [PULL-02] The codependency/ladder penalty is per unit, not per card

The penalty is computed per unit; the [card](cards-and-priority.md) keeps the hobbled unit, with
its own verdict and note, and ranks as its best unit. A card is a group of candidates sharing a gap;
penalising the whole card would let Remielle's codependency demote Aria, Jane Doe and Yanagi, who
share her Anomaly Depth card and have nothing wrong with them.

### [PULL-07] Who can play together is decided by legal teams

`makeTeamLegality(ownedUnits)` answers "can these two share a real 3-unit team, with an owned unit
in the third slot?" through `isValidTeam`, faction joins included; flex 2+ and no-owned-third
cases are in [PULL-09](who-is-a-pull.md). Two rules keep "legal" honest:

* the third slot may not hold a unit of another archetype — Claret/Nangong/Grace is legal in game
  but is not an armorer team with Nangong as its stunner;
* no member may declare the carry's archetype in [`archetypes.avoid`](../data-model/declared-archetypes.md)
  — Lucia can join an attack team through her `stun` join, but declares attack as the wrong tool.

Every detector asks one question, `serves(x, carry)`: X joins the carry (or is flex 2+) and a
legal team exists; or an owned third makes the three legal, the third is better than T2, and X or
the third is built for the carry's archetype (intended, or a support alternate [PULL-14]). A
mechanical-synergy claim uses the same bridge (`joinsToward`). Trigger serves Sunbringer beside
Rina (she intends armorer), never beside Anby (T4) or Claret (neither intends armorer); Lighter
never serves Sunbringer beside Caesar; Sunna serves Miyabi beside Cecilia or Nangong; Cecilia
serves Miyabi beside Lycaon; Zhao never serves a rupture carry beside Lucy or Soukaku. A stunner without `anomaly`
in its `join` is for no anomaly carry. A stunner or support declaring `archetypes.intended` is
only for those carries unless flex 2+ (Nangong, Cecilia; not Yuzuha). An owned
stunner covers a candidate unless the candidate beats it by over 10% on fit × `tierToQuality`:
Koleda never covers Norma, Trigger still covers Ju Fufu for SAnby. Supports compare fit only. Rejected: direct join only (drops Orphie); faction-only hops
barred; "either joins the other" (Nangong for Sigrid).

### [PULL-15] A stunless carry is recommended only the stunners its synergy names

A carry with `utility.stunless` (Ye Shunguang) gets no stun from a stunner, so a stunner is
recommended for her only when either unit's `synergy.units` names the other (Dialyn). Other
stunners still play on her teams; they are just not a reason to pull. Her other carries keep
their own stunners.
