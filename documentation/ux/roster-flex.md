# Roster: FLEX compatibility

FLEX lets an agent complete any team, even one whose join conditions they don't meet. The engine
assumes joins are satisfied, so a FLEX agent is scored as if their additional ability were active.
That fits agents whose additional ability matters little off their usual teams, and misfits agents
whose kit lives in it. Each unit's `flex` weight in `units.json` says which it is.

## Weights

**An unannotated unit is 0.** Any unit may carry any weight; most DPS agents are 0.

| Weight | Roster behaviour |
|----|----|
| 0 | Can't be marked FLEX: right-click (or a tap in Mark Flex mode) nudges the card and flashes it red. A FLEX already set (saved roster or share link) is kept and can be turned off, but not back on |
| 1 | Can be marked FLEX; the badge is amber and the card title warns their kit suffers off their usual teams |
| 2 | Can be marked FLEX |
| 3 | Pre-selected as FLEX whenever owned (default roster, marking owned, Select all) |

Right-clicking an unowned agent does nothing, on purpose.

Weights come from how much of the kit sits in the additional ability and how the agent is used in
practice, not from how easily the join is met.

## Where it lives

* `getFlexWeight` and `getDefaultUniversal` in `lib/common/roster-share.js`; the roster defaults
  (`roster-ui.js`) and share encoding both read them.
* **Share links:** the third field lists owned agents whose FLEX state differs from their default,
  and decoding flips that default.
* **Agent Teams FLEX tip** (`agent-detail.js`) offers only weight 2+ focus agents, weight 3 first.

## Not modelled

* Deadly Assault pins ignore the weight.
* The engine never reads `flex`: a weight-0 or 1 agent made legal by FLEX is still scored with their
  additional ability. Changing that would need its own measurement and mechanics/rankings coverage.

Verification is in the browser only; no suite covers it.
