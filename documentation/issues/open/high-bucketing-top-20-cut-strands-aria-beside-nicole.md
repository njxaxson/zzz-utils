---
id: SCORE-159
title: The top-20 team cut prunes the best Deadly Assault allocation
priority: high
area: bucketing
status: open
opened: 2026-11-16
tags: [BUCK-02, BUCK-03]
---

## Symptom

Bucketing TEST 4, part `[+Lycaon +Yuzuha +Astra]`, fails from the 3.4 tier moves.

The roster is the test core (starters, Promeia, Phoenix, Aria, Velina, Remielle, Vivian) plus
Lycaon, Yuzuha and Astra.

The best allocation totals **977.8 calibrated**:

* Horizon: Lycaon / Promeia / Yuzuha
* Blasphemer: Phoenix / Remielle / Vivian
* Discordant: Aria / Velina / Astra

The solver returns one totalling **947.0**, 31 points worse, with Aria stranded beside Nicole:

* Horizon: Promeia / Vivian / Yuzuha
* Blasphemer: Phoenix / Remielle / Velina
* Discordant: Aria / Astra / Nicole

The tier moves did not cause this; they exposed it. The test was passing by a hair.

## Reproduction

```bash
node test-bucketing.mjs
```

On this roster's Horizon teams, Lycaon / Promeia / Yuzuha ranked **exactly #20** before 3.4. With
Yuzuha at T0.5 it scores 1.9 lower and ranks **#22**.

## Diagnosis

`findExclusiveCombinations` keeps only each boss's top 20 teams before it builds combinations
([BUCK-02]). The team the best allocation needs falls outside that cut, so the optimum can never
be built. The total-score ordering ([BUCK-03]) then correctly picks the best of what is left.

Any plan is affected whenever its optimum needs a boss's 21st-or-lower team. Typically that is
"the best team without the contended unit", which is exactly the marginal-value case the solver
exists for. [BUCK-02] widens the cut only when the first search finds *nothing*, so a
sub-optimal result never triggers it.

## Resolution

-
