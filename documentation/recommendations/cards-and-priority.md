# Cards and Priority

The last stage of the [pull engine](pull-engine.md). Gaps are what the engine detects; **cards**
are what the player sees.

## Cards are gaps

Each gap is a card listing its candidates; a unit fills, and is listed on, every gap it answers.
Narrower gaps fold into broader ones as reasons. See [gap cards](gap-cards.md) [PULL-13].

## Priority

Priority is **absolute by default**, driven by score thresholds.

It switches to **relative** for a well-developed roster. There, the
[coverage calibration](coverage-and-gaps.md#coverage) compresses everything below the absolute
thresholds, and the top remaining gap should still read as the most urgent one — otherwise a
player who owns most of the roster sees a page of uniformly low-priority suggestions with no
guidance at all.

A unit accumulating several medium-priority contributions is **promoted**, on the theory that
broad usefulness beats a single narrow fit.

## Then gating

[Codependency gating](codependency-gating.md) is applied last. It can drop a card a rank, cap a
unit at its `codependent` ceiling, or remove a unit from every list.

## Banner T0s

A limited T0 you don't own, on the current or upcoming banners, is a **High** pull. It gets its
own *Top-Tier Banner Agent* entry so it has a card even when no other gap lists it. Each banner
T0 gets a separate entry: two of them are two pulls, not alternatives to each other. Off-banner
T0s get nothing extra — recommending a unit you can't pull is noise that crowds out the roster
analysis.

The floor is applied to the unit's priority, not its score, and **before** gating, so
[codependency](codependency-gating.md) and the [partner ladder](partner-ladder.md) still discount
Ye Shunguang and Remielle. A support or stunner that no owned carry can legally field with floors
at Medium instead.

## One verdict per unit

`analyze()` returns two maps, for every candidate in every card — not just the ones that make the
visible list:

* `absoluteVerdicts` — the unit judged on its own: gap priority, promotion, the banner-T0 floor,
  the partner ladder, codependency. Owner rulings about a single unit live here.
* `unitVerdicts` — the same verdict after the [priority budget](#priority-budget), relative to
  everything else this roster needs. Cards and banner tiles read this one.

## Priority budget

A roster that needs a lot used to come back as a wall of High. Now every entry is ranked the way a
player would choose pulls, and only the first few keep their priority: at most **2 High** and
**4 Medium**; the rest drop to Low. The budget only demotes, and a roster within it is untouched.

Entries are ranked greedily, one pick at a time, each by its best unit:

1. a T0 on a current or upcoming banner;
2. on a [narrow](coverage-and-gaps.md#gap-04-the-rating-judges-team-types-not-single-best-units)
   roster, anything that only deepens the narrow archetype goes last;
3. an archetype no earlier pick already serves, before one that overlaps;
4. pullable now;
5. more fresh archetypes;
6. then score, then tier.

What a unit **serves** comes from the gaps it answers. A support or stunner serves an archetype
only when it actually fits an owned carry of it (`mechanicsFitScore` ≥ 15) — joining a team is
not activating it.

Within a card, alternatives that match the lead on fresh coverage and availability keep the
card's priority; the rest sit one level lower.

## Code notes

### [PULL-05] `unitVerdicts` is the only verdict source

Verdicts are computed once, in the engine, for every profile in every card. Units in a card's
first five take the card's priority; the rest take their own composite priority. Then the banner
floor, the team-card floor, and the codependency penalty and ceiling apply. A unit in no gap, or
removed by gating, has no entry and reads "No". The banner tiles read this, never a second path:
a separate fallback once skipped composite promotion and showed Velina, a banner T0, as "No".

### [PULL-06] The banner-T0 floor

Scoped to banners on purpose. An unconditional "every T0 is High" rule was rejected by the owner:
a new player would get ten-plus "pull the best units" cards and no mechanical analysis of their
roster. A T0 you can pull is the case where tier alone is a good reason; one you can't is noise.

### [PULL-08] The priority budget, and the roster it was built from

The owner's read of a narrow anomaly roster (Aria, Jane Doe, Yanagi, Grace, Remielle, Nangong,
Yuzuha, plus Claret and Pyrois): the two High pulls are **Velina**, a must-have banner T0 who
completes Aria/Velina/Remielle, and **Norma**, a banner T0 who joins both Claret's and Pyrois's
teams. Roxy covers the same stunner need, so her card is Medium. Anomaly Depth (Phoenix, Promeia)
is the wrong direction: it deepens what the account already has, and Velina covers it.

Owner decisions: the budget counts needs (cards), not units; High 2, Medium 4; pullable-now ranks
ahead within the rules above. Single-unit owner rulings (the banner-T0 floor, the Remielle table)
are absolute and tested against `absoluteVerdicts`; the budget is about order, pinned by
recommendations TEST 51.

### [PULL-11] A gap's ladder

A card answers a roster gap; its `ladder` is recommendation strength in
[ladder syntax](../ux/ladders.md), not the tier-list ladder. Order: open gaps filled in the card's own
role (carry, partner, stunner or support; pairings and the banner card are not gaps, and Cissia's
Electric DPS gap doesn't count on Attack Sub-DPS), their size, then a stunner or support's fit to your carries, then
resolved tier (`tiershift`). Any step is `>`; a tie is `[A, B]`. When nothing separates a card's
units and all share one archetype, a void hunter or grandmaster goes first; across archetypes
(Yixuan and Aria on Ether) a title decides nothing.
Owning Yidhari makes Ether `Aria > Yixuan`; Miyabi, `Yixuan > Aria`. Suggested follows the
ladder; the banner card, opportunity not a gap, has none. A synergy line names a clearly better fit
first ("Roxy has the strongest mechanical synergy with your Sunbringer, then Norma"). Pinned by
TESTs 62 and 70.
