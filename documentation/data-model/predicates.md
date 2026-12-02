# Conditional Values and the `when` Predicate

One predicate vocabulary drives [pseudo-role activation](pseudorole.md), conditional mechanic
values, and the pull engine, which imports the same `evaluatePredicate` [PRED-03]. Anything added
there is available in all three.

## The predicates

| Predicate | Passes when |
|----|----|
| `{ "countTag": "<tag>", "minCount": n }` | The team, self included, has at least *n* units with that tag |
| `{ "hasRole": "<role>[:<element>]", "minCount": n }` | The team, self included, has at least *n* units with that **effective role**, optionally narrowed to one element |
| `{ "hasUnit": "<ident>" }` | See identifier forms below |
| `{ "notPresent": "<ident>" }` | The inverse of `hasUnit`, same identifier forms |
| `{ "role": "<role>" }` | The **consumer receiving the value** has that effective role |
| `{ "tag": "<tag>" }` | The **consumer receiving the value** carries that **native** tag. Pseudo-roles never qualify — [PRED-05] |
| `{ "provisions": "<something>" }` | A teammate provisions the designated thing |
| `{ "othersDisorder": bool }` | The members other than self already disorder with each other (wind excluded) — [PRED-02] |
| `{ "othersReact": bool }` | The members other than self bring two different proc elements, **wind included** — [PRED-04] |
| `{ "allOf": [ ... ] }` | Every listed predicate passes — [PRED-02] |

`countTag` and `hasRole` also take **`minRank`** (`"A"` or `"S"`): only units of at least that
rank are counted. See [PRED-04].

### `countTag` on an element

Element names are tags and self is counted, so Severian asks for one other wind teammate with
`{ "countTag": "wind", "minCount": 2 }`. Raw tags ignore a lumen unit morphed into wind (owner
ruling), which `hasUnit: "<role>:wind"` would see.

### Identifier forms for `hasUnit` / `notPresent`

* A plain id — `"miyabi"` — matches that unit by id.
* A **colon-qualified** `"<role>:<element>"` — `"anomaly:wind"` — matches any unit with that
  *effective* role and that element.

### `provisions`

Pyrois: `{ "provisions": "anomaly:wind" }` passes for an explicit (Roxy) or implicit (wind anomaly
unit, e.g. Velina) wind anomaly provider.

### The `role` predicate is recipient-scoped

Meaningful only for conditional mechanic values, never for self-scoped pseudo-role activation.
With no consumer it evaluates false and falls through to the default case.

## Writing a conditional value

Any mechanic value may be a scalar, or:

```json
{ "cases": [ { "when": {...}, "value": 2 }, { "value": 1 } ] }
```

The first passing case wins. A case with no `when` always passes, so put the default last.

## Two scopes, two very different penalties

### Team-scoped — `countTag`, `hasUnit`, `notPresent`, `provisions`

Resolved once per team. These carry an **under-activation penalty**: the *squared* gap between the
resolved value and the unit's maximum, which pushes Remielle hard toward
[triple-anomaly](../archetypes/triple-anomaly.md) teams.

### Recipient-scoped — `role` and `tag`

Resolved per consumer: **narrow buffs** (Koleda and Roxy give `laceration` to armorers and `cd` to
everybody else). **Exempt** from the under-activation penalty: utilisation resolves them to the
best value that reaches a carry.

### Self-targeted buffs are never charged either

A `target: "self"` buff is exempt whatever its predicate reads: Severian's team-scoped (`countTag`)
passive is a bonus for him, not what he is for. Its predicates resolve with the owner as both `self` and the recipient. See
[buffs and debuffs](buffs-and-debuffs.md#who-receives-a-buff-target).

## Code notes

### [PRED-01] `optional` — a conditional buff that is allowed not to fire

Waives the team-scoped under-activation charge. Right to charge Remielle, whose conditional buff
**is** the codependency; wrong for a generalist support who merely helps anomaly teams (Sunna).

**It has to do two things, and only doing the first is a trap.** Besides waiving the penalty, an
`optional` conditional is measured at what it **resolved to**, not its maximum, everywhere cohesion
looks at it. Otherwise the unmet buff becomes her largest offering, misses, and craters buff
utilisation — costing L2 tier and rank *and* the teamwork multiplier.

Per-buff, not per-unit. Pinned by mechanics TEST 29, which also asserts a unit without the flag
still takes the full charge.

### [PRED-03] `hasRole`, one shared evaluator, and the no-team defaults

`countTag` counts a raw tag and understands neither effective roles nor element, so it cannot
express *"a second **electric attacker**"*; `hasRole` can (Cissia). Self is counted, matching
`countTag`. The element is optional — `"attack"` or `"attack:electric"`.

**It defers in pass one**, like `othersDisorder`, because it reads resolved roles; otherwise a
future `hasRole: "anomaly:ether"` would depend on array order in `units.json`.

#### One evaluator, two engines

`evaluatePredicate` is exported and the pull engine's `isSubdps` calls it, so no predicate key can
be understood by the scorer and invisible to recommendations. Two rules make that work:

**No-team defaults.** With no team, `notPresent` answers **permissively** and every other key
**restrictively**. That makes Burnice read as a sub-DPS and Yanagi as a primary carry with no team
context — the table in [pseudoRole](pseudorole.md). The defaults are for a unit judged **alone**;
coverage of an owned roster asks the roster's legal teams instead
([GAP-07](../recommendations/coverage-and-gaps.md#gap-07-an-owned-carry-is-judged-against-the-teams-the-roster-can-field)).

**Self is counted exactly once**: callers normalise rosters so the asking unit is not doubled.

Three pull-engine sites read `when.countTag` directly, knowingly: they ask *"which tag would the
user need to own?"*, introspection `evaluatePredicate` cannot answer.

### [PRED-02] `allOf`, `othersDisorder`, and two-pass role activation

Soukaku is the reason all three exist, and it is a game fact: she is the non-frost ice partner
Miyabi disorders with, and is **only played that way when nobody else does that job**. Beside
Vivian or Nangong she buffs ice and attack. Rejected: a plain `hasUnit: miyabi`, because it makes
her a third carry on every Miyabi team.

**`allOf`** lets a predicate ask two questions; every other key asks one, first-match-wins.

**`othersDisorder`** asks about the members OTHER than this unit, so Soukaku's own element never
enters the answer. It asks in
**element** terms, and that is load-bearing: Remielle is lumen and procs nothing, and Velina's wind
makes a **vortex** with Miyabi, so neither is a disorder partner and Soukaku still backfills.
Variant-aware, because frost and plain ice do disorder.

**Two-pass activation.** Pass one settles predicates that read raw tags or unit identity (Nangong
promotes to anomaly beside Miyabi); a role-reading predicate resolves **false** there rather than
looping. Pass two re-answers with those roles visible, and Nangong's promotion stands Soukaku down.

> **No role-reading predicate may consume a role that another role-reading predicate produces.**

The two today are disjoint: Soukaku *produces* `anomaly` and *consumes* anomaly-role proc elements;
Cissia *produces* `support`/`subdps`, *consumes* `attack:electric`, and is never anomaly. A third
predicate reading `anomaly:<element>` would break Soukaku's answer. If that day comes: **refuse the
data, do not add a third pass.**

Pinned by mechanics TEST 30, on whether she appears in the team's disorders, not on a score.

### [PRED-04] `minRank` and `othersReact`

Both exist for Remielle's pull ceiling ([partner ladder](../recommendations/partner-ladder.md)).
The ladder's Low row is "two others, but only by counting an A-rank", so a count has to see rank.
Its third-slot check is "the other two bring different elements, and wind always differs".

`othersDisorder` excludes wind on purpose (Velina vortexes), so `othersReact` is the general
question and `othersFormDisorder` is `othersReact` asked of the team without its wind units: a
disorder is a reaction minus vortex. It reads resolved roles, so it defers to the second pass.

Dropping wind **units** equals dropping wind **proc elements** only while every wind proc belongs
to a wind-tagged unit. Revisit if a non-wind unit ships with `utility["anomaly:wind"]`.

Neither key moves a score: only `scaling.codependent` uses them, and the scorer never resolves
that ([CODEP-04](../recommendations/codependency-gating.md#codep-04-a-codependent-value-is-a-priority-ceiling)).
Pinned by mechanics TEST 53.

### [PRED-05] `tag` — the recipient's native class, not its effective role

`role` reads **effective** roles, so Caesar (Defense, `stun` pseudo-role) passes
`{ "role": "stun" }`. Right for how a unit *plays*, wrong when the game text names a class.

Robin's Additional Ability (3.4) gives +800 ATK to "[Stun] Characters", meaning the native class:
Caesar must not receive it, Nangong must. `{ "tag": "stun" }` checks the consumer's `tags`. Like
`role`, it is false with no consumer. Pinned by mechanics TEST 55.
