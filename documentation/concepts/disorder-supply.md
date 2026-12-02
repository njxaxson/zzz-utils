# Disorder Supply

`scaling.disorders` declares a **need**, not a strength: a unit with it is worth far more on a team
that cycles disorders than as a solo hypercarry. This page covers how the engine measures supply
and pays the need. Read [anomaly reactions](anomaly-reactions.md) first.

## Three sources, added together

`getDisorderSupply(unit, team, reactions)` reports supply in `utility.disorders` units. It sums:

**1. Element cycling.** A fixed amount per *distinct* nonwind element that disorders with this
unit, off the reaction detector's element set.

**2. Parallel gauge buildup.** That per-element figure **doubles** unless consumer and contributor
are *both* on-field: an off-field agent fills its gauge while the carry attacks, so disorders arrive
roughly twice as fast. This makes Vivian a complete disorder engine for Miyabi without polarity.
Judged per element on the **best** contributor; a second parallel source does not double again.
Two off-field agents are parallel with each other too; a team with nobody on field is penalised
through field-time economy and team structure instead.

**3. Solo polarity generation.** Teammates' `utility.disorders`. Nangong and Yanagi force disorders
with no second anomaly agent.

A consumer that is not an anomaly agent reads the richest stream on the team: disorders land on the
*target*, so a bystander benefits.

## The need is paid once, team-wide

> effective supply × need × a need-fulfilment multiplier × a damping term

It sits **outside** the per-supplier loop, which skips the disorders key. Priced per supplier, each
channel computes coverage blind to the other (cycling and polarity each read 67% of Miyabi's need
when together they cover it).

## Two curve shapes, and they must not be unified

| Curve | Shape | Why |
|----|----|----|
| Consumer supply (`effectiveDisorderSupply`) | Full credit up to the need, then **logarithmic** — unbounded but strictly diminishing | A fight is capped at 180 seconds, so surplus becomes statistically insignificant, but extreme play can always squeeze out a little more |
| Boss weakness (`effectiveDisorderWeakSupply`, boss `weak: disorders`) | Full credit to 3 sources, marginal value falling to zero at 5, **hard cap** | The game stops paying past 5 sources |

The consumer's logarithm is scaled by the need, so its slope is exactly 1 at the need and it joins
the linear part smoothly. **Mechanics TEST 20 pins both shapes** and goes red if they are collapsed
into one function.

## Undersupply

Falling short hurts through a continuous ramp: a floor factor plus the remainder scaled by
coverage, reaching 1.0 exactly at full coverage (no cliff).

It deliberately does **not** scale as coverage itself: supply × need × (supply / need) collapses to
supply², deleting the appetite term. Corollary: no damping that reaches 1.0 at full coverage can
make a *larger* unmet need earn *less* than a smaller met one at equal supply. That ordering is
unreachable by design.

## Do not re-derive this

Consumer layers share `getDisorderSupply`. The boss-weakness block uses `getTeamDisorderSupply`,
the same question team-wide (richest single stream plus total forced polarity), because the boss
does not care who converts the disorders. Do not add a local "does this team cycle disorders"
shortcut; separate answers disagree.

One function owns both "which element does this unit contribute" and "which element is it excluded
from reacting with"; changing only one side makes Miyabi disorder with herself. Every roster
disorder consumer also satisfies element cycling, so tests here need synthetic units.

## The pull engine keeps its own copy

`pull-engine.js` has a separate disorder-partner check for gap gating. It must stay
[variant-aware](anomaly-reactions.md), or it gates out a unit the scorer is happily scoring.

## Code notes

### [DISO-01] Do not net polarity against cycling supply

Polarity provision and cycling supply are independent and must be added, never netted. Nangong +
Miyabi produces ether/frost cycling disorders AND Nangong's polarity disorders on top. Subtracting
polarity from cycling passes all three suites and is still wrong: it deletes the cycling credit
exactly when a polarity unit is present.

### [DISO-02] A carry's own disorder buff implies a disorder need, paid but never required

`impliedDisorderNeed`: a DPS not playing sub-DPS on the team, with its own `buffs.disorders` and
`scaling.buffs`, wants disorders that much — `scaling.buffs` says how badly it suffers when its own
buff goes unconsumed, and only disorders consume a disorder buff. That means Kafka (need 2). Yanagi
would get 1, but beside Miyabi he plays sub-DPS and is excluded (rankings TEST 81).

**It feeds only the L4 disorder-need payment**, never a teamwork need or the declared-need load.
With no disorder supply the payment is 0, so a vortex team costs Kafka nothing beyond the cohesion
charge for her unused buff. Owner ruling: Kafka is disorder-centric but keeps some vortex
viability.
