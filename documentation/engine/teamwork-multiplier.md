# The Teamwork Multiplier

The final score is `raw × teamworkMultiplier`, and the multiplier is
`structureFactor × f(cohesion)`.

`f` maps cohesion onto a floored range, so a bad team is crushed but never zeroed.

## Structure factor

Comes from the [L1.5 classification](layers.md). Because L1.5 adds nothing to the raw score, a
structural demotion is a pure multiplier effect.

### The mismatched-support override

A team whose factor is better than unconventional-viable is **downgraded** to it if any
support-like member's buff utilisation falls below half. A conventional shape staffed by a
mismatched support is not really conventional.

**The test is on the factor, not on the tier's identity.** When the no-stunner tiers were
added, a tier sitting between conventional and unconventional-viable slipped through an
identity check — and teams with an ill-fitting support went *up*.

## Cohesion

The other half. See [cohesion](cohesion.md) for what feeds it and why it is a geometric mean.

## What is applied outside the multiplier

The [declared-archetype](../data-model/declared-archetypes.md) `avoid` penalty is applied
**after** the multiplier, deliberately, so a wrong-tool verdict bites the same regardless of how
cohesive the rest of the team is. The two must never charge the same judgement twice.

## Code notes

### [TWM-01] Why SAnby is not double-charged

How much a buff whiff costs is a property of the unit's kit (`scaling.buffs`), not its role tag —
support/defense default to 3, stun to 2, DPS to 0, with explicit overrides (SAnby's 3) winning. A
DPS that opts in via an override still takes the lighter DPS weight (0.5) in the geometric mean:
`computeBuffUtilization` already damps its whiff by `scaling.buffs / 3`, so charging it again in
the per-unit weight would double-count it.

### [TWM-02] Two views of cohesion, so an unmet weight-2 need does not cost the boss matchup

`computeTeamworkMultiplier` returns **two** multipliers. The full view scales the team's own
contribution; the **matchup view** scales L3 and differs only in omitting the charge for an unmet
need of weight 2. On a team without one they are identical, and the score expression falls back to
the single-multiplier form so the team is bit-for-bit unchanged rather than drifting a rounding step.

This completes a gradation that starts at `[SCAL-04]`:

| unmet need | charged against the team's own contribution | charged against the boss matchup |
|----|----|----|
| weight 1 | no | no |
| weight 2 | yes | **no** |
| weight 3 | yes | yes |

Owner: starve Miyabi (`disorders: 3`) and you really hamstring her, so she loses her matchup edge
too. Starve Alice (`disorders: 2`) and she is missing some power, but the rest of the team still
executes the matchup, so the L3 read stays sound.

**Why: a percentage levied on terms that cannot express cohesion.** The multiplier hits the whole
raw score, most of which is the flat base plus boss matchup. So Alice's margin over Jane Doe moved
between Girtablullu and Stagnant Aberrant although her L4 edge was flat on both — the same cohesion
percentage simply bit a bigger L3 on Aberrant.

**Rejected — do not re-open.**

* *Exempting the flat base as well:* a catastrophic team keeps all 175 base points and roughly
  1,700 teams become newly viable. The engine must retain the ability to crush bad compositions.
* *Exempting L3 for everyone:* breaks a rankings TEST 82 rung. The weight-2 version leaves the
  Miyabi ladder untouched, because `disorders: 3` is severe in both views.

Structural charges (no reaction, wasted vortex) count as **severe**: they are failures, not
appetites. Because L3 goes negative on hostile matchups, the matchup view also makes a *bad*
matchup bite harder — the same rule running the other way.

### [TWM-03] An idle pseudo-role caps cohesion — on a neutral carry only

**The game situation.** Nangong is a stunner built for anomaly teams; beside an anomaly agent she
also plays a pseudo-anomaly role. Behind Pyrois she still does a stunner's whole job — stun window,
stun multiplier, recovery debuff — but her buildup buff and anomaly half go unused. Useful, but
short of her potential.

**The rule.** When a non-DPS unit's DPS pseudo-role did not activate, its cohesion is judged on its
base role as usual, then the primary carry's archetype is checked against the unit's
[declared archetypes](../data-model/declared-archetypes.md):

| Verdict on the primary carry | Cohesion | Archetype fit (applied flat, after the multiplier) |
|----|----|----|
| intended | no cap | 0 |
| neutral | capped at `IDLE_PSEUDO_ROLE_CAP` | 0 |
| avoided | no cap | −40 |

The cap is a **ceiling, not a multiplier**: a unit already below it on its base role is not
charged again. Nangong behind Pyrois has utilisation 1.00, so she enters at the 0.85 cap rather
than at a discounted fraction of it.

**Why intended is exempt.** Soukaku's pseudo-anomaly role only activates beside Miyabi; behind
Ellen she is an attack support doing exactly her job. "Pseudo-role not active" is not "potential
wasted", and the declared archetype tells the two apart.

**Why avoided is exempt.** An avoided verdict already costs −40 flat; capping cohesion too charges
"not built for this carry" twice. It cost `Lucia/Yidhari/Soukaku` about 43 points more than
`Lucia/Yidhari/Zhao` — identical declarations — purely for a pseudo-role unrelated to Yidhari.

#### Why the three verdicts use different mechanisms — an open question

The same declaration produces a cohesion ceiling in one case and a flat penalty in another. The
current reasons:

* **They answer different questions.** Neutral-plus-idle says "this unit could be doing more" —
  how much of the kit lands, which is what cohesion measures. Avoided says "this is the wrong
  tool" — a verdict on the composition, made flat on purpose so it bites the same however cohesive
  the rest of the team is.
* **The flat penalty only applies to supports in practice.** It was calibrated for support-to-carry
  fit ([ARCH-04]); the cap was built for a stunner with an idle anomaly half, and the two may need
  different treatment.

Neither reason has been tested; one mechanism may well serve both. See
[the deferred issue](../issues/deferred/SCORE-144-MEDIUM-intended-neutral-avoided-use-different-mechanisms.md).

**What stays unprotected.** Within one unit, avoided must never come out better than neutral. No
unit can be both today (Nangong is intended or neutral; Soukaku intended or avoided), but a future
unit with an idle pseudo-role and both a neutral and an avoided archetype could invert, because the
cap costs a share of the score and the penalty is a fixed 40.

### [TWM-04] A rare gating need is a threshold, charged as a factor on cohesion

**The game situation.** Ye Shunguang's damage lives in enlightened mode, and she enters it on ether
veils. She declares `scaling.veils: 2`: she needs at least 2, and her good teams supply it. Only
Sunna (3) and Zhao (2) do; Lucia, Nangong, Cissia and Yidhari supply 1. Zhao was released as the
sufficient free option for her; Sunna is better through the L4 need channel, not here. Without
either she is hamstrung. Ether veils and interrupt resistance are **rare gating mechanics**:
deliberate gimmicks that tie a carry to a few partners. Chains, ultimates and disorders are common
scaling and keep the [TWM-02] treatment. (Owner, 2026-11-17: rarity drives the difference.)

**The rule.** For a key in `RARE_GATING_NEEDS` (`veils`, `interrupt-resistance`) with a need above
1 that the unit does not supply itself, the need leaves the pooled needs term. Instead, cohesion in
**both** views is multiplied by

    GATING_NEED_FLOOR + (1 − GATING_NEED_FLOOR) × min(1, summed teammate supply ÷ need)

with `GATING_NEED_FLOOR` = 0.93. Meeting the need costs nothing; Lucia's 1 of 2 costs half; none
costs the whole 7%. `interrupt-resistance` is latent: Banyue supplies his own, but a future unit
built around Caesar would not.

| Nightmare | before | after |
|----|----|----|
| Dialyn / YSG / Astra (0 of 2) | 466.6 | 452.5 |
| Ju Fufu / YSG / Astra (0 of 2) | 407.8 | 395.7 |
| Nangong / YSG / Astra (1 of 2) | 255.1 | 248.2 |
| Dialyn / YSG / Lucia (1 of 2) | 163.1 | 158.7 |

0.93 places Dialyn/YSG/Astra between Ju Fufu/YSG/Sunna (458.1) and YSG/Astra/Sunna (447.7), the
owner's ladder (rankings TEST 4).

**Rejected — do not re-open.**

* *Raising YSG to `veils: 3`, with or without Zhao at 3:* mechanically wrong (Zhao meets her 2;
  Sunna's 3 overcredits her by design) and it swung every veil line by 12–64 points.
* *Charging the need severe inside the pooled term:* binary (Lucia counted as met), and a partly met
  need added to a pool where another need already fails *raises* the met/total ratio.
* *Its own geometric-mean term, armorer-lever style:* any term above the current mean lifts it, so
  junk Lucia lines (cohesion 0.40) rose by 10–30. A factor outside the mean is a cost on every team.
