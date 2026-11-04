# FEATURE: Flex compatibility on units

**Status:** for later consideration (owner, 2026-11-03). A data annotation plus a UI default, and
possibly an engine reading later. Nothing is built.

## The problem

FLEX lets an agent complete any team, even one whose join conditions they don't meet. The engine
assumes joins are satisfied: teams with illegal joins are normally disqualified, and a FLEX agent is
scored as if their additional ability were active. That assumption fits some agents far better than
others:

* **Good flex agents:** their additional ability matters little, so they lose almost nothing off
  their usual teams. Rina and Nicole, for example.
* **Poor flex agents:** the additional ability is central to their kit. Lighter's Elation (his fire
  and ice damage buff) needs an Attack or same-faction teammate. Off those teams he loses his main
  buff, but a FLEX Lighter is still scored with it.

Which agents start as FLEX is hard-coded today, to Nicole alone, in two places that must agree:

* `initializeUnitStates` in `app/public/lib/common/roster-ui.js` (`unit.id === 'nicole'`)
* `getDefaultUniversal` in `app/public/lib/common/roster-share.js`

## Proposal

Annotate each unit's flex compatibility in `units.json` as a weight, and drive the UI from it.

* **New field** `flex`, a weight from 0 to 3 (owner, 2026-11-03):

  | Weight | Meaning | UI behaviour |
  |----|----|----|
  | 0 | Don't allow | The agent cannot be marked FLEX |
  | 1 | Warning | Can be marked FLEX, with a warning that their kit suffers off their usual teams |
  | 2 | OK | Can be marked FLEX, no warning |
  | 3 | Flex by default | Pre-selected as FLEX |

  A unit without the field reads as 2, which is today's behaviour for everyone except Nicole.
  [CONFIRM: the default for an unannotated unit]
* **Defaults from data:** both hard-coded `'nicole'` checks become `flex === 3` through one shared
  helper, so the two can never disagree again.
* **Suggestions from data:** the Agent Teams FLEX tip and step 3 of
  [first-visit roster setup](first-visit-roster-setup.md) offer weight-3 agents first, then weight 2,
  and never offer 0 or 1.

Candidates from the owner: Nicole and Rina are good flex agents (3, or at least 2), and Lighter is
poor (0 or 1). The rest are unassessed. [CONFIRM: the full list and exact weights]

## Things to watch

* **Share links encode FLEX as a difference from the default** (`roster-share.js`: only agents whose
  `universal` state differs from `getDefaultUniversal` are written). Changing the default set changes
  what every existing link decodes to. Either keep a fixed legacy default for decoding, or version
  the encoding.
* **No engine change in this feature.** A later step could have the scorer drop a weight-0 or -1
  agent's join-dependent buffs on teams where FLEX was what made them legal. Out of scope here; it
  would need its own measurement.
* **Tests:** the data field and defaults are UI behaviour, verified in the browser, not by an engine
  test. An engine reading, if one is ever added, would need mechanics and rankings coverage.

## Open questions

* Should weight 0 also stop an agent from being pinned onto a team they cannot join in Deadly Assault?
* Should pre-selection apply only to owned agents, as Nicole's does today, or should the setup step
  also offer to mark them?
