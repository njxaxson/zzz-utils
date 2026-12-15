# Pull recommendation scenario tables

Recommendations TESTs 70 and 71 pin what a player with a given roster should and should not be
told, one named row per roster, in words. They are where a bug report becomes a test.

## Code notes

### [PULL-12] One row per roster, and checks every row must pass

A row is `{ name, roster, base, banners, expect }`. `base` is `starters` (Nicole, Anby, Billy)
or `broad` (every A-rank and standard S-rank). `banners` is a fixed list written in the row,
never read from `banners.json`. `expect` holds plain checks: `offered`, `notOffered`,
`atLeast`, `firstCard`, `before`, `onCard`, `cardLeads`, `saysWith`, `neverSays`, `noCard`,
`noGap`, `cardOnly`. A failure prints the row's name and what went wrong.

`ALWAYS` checks run on every row: no loss-pool, starter, T2-or-below or A-rank pull; T1.5 only
on a pairing card; no "Partner for" card; every card of two or more has a ladder; every "with
your X" names an owned unit below T2.

Add a row whenever a bug report shows a roster. When a fix lands, break it on purpose and check
that some row fails; a rule no row catches needs a row. TEST 71 holds the rows of an open issue
([PULL-027](../issues/open/PULL-027-HIGH-pull-candidates-chosen-by-fit-disagree-with-the-scorer.md))
and sits in `KNOWN_RED`, so TEST 70 stays clean.
