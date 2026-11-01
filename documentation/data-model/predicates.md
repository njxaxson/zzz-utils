# Conditional Values and the `when` Predicate

One predicate vocabulary drives both [pseudo-role activation](pseudorole.md) and conditional
mechanic values. Anything added to `evaluatePredicate` becomes available in both places
automatically.

**And in the pull engine**, which imports the same function. See [PRED-03].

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

Element names are tags, so `countTag` can ask about an element. Because self is counted, a
wind unit asking for *one other* wind teammate writes `minCount: 2` — Severian's
`{ "countTag": "wind", "minCount": 2 }`. It reads raw tags, so a lumen unit morphed into wind
does not count. That is the owner's ruling for Severian, and it is why the predicate is
`countTag` rather than `hasUnit: "<role>:wind"`, which would see the morph.

### Identifier forms for `hasUnit` / `notPresent`

* A plain id — `"miyabi"` — matches that unit by id.
* A **colon-qualified** `"<role>:<element>"` — `"anomaly:wind"` — matches any unit with that
  *effective* role and that element.

### `provisions` 

Currently used on Pyrois: `"when": { "provisions": "anomaly:wind" }, "value": 1 }`
This provision triggers when a unit explicitly provides wind anomalies (e.g. Roxy), or implicitly provides them (e.g. wind anomaly unit Velina). 

### The `role` predicate is recipient-scoped

It asks about the consumer receiving the value, not about the unit declaring it. That makes it
meaningful only for conditional mechanic values, never for pseudo-role activation, which is
self-scoped.

In a team-global context with no consumer, `role` evaluates false and falls through to the
default case.

## Writing a conditional value

Any mechanic value may be a scalar, or:

```json
{ "cases": [ { "when": {...}, "value": 2 }, { "value": 1 } ] }
```

The first passing case wins. A case with no `when` always passes, so it works as the default —
put it last.

## Two scopes, two very different penalties

### Team-scoped — `countTag`, `hasUnit`, `notPresent`, `provisions`

Resolved once per team. Remielle's ATK curve by anomaly count is the example.

These carry an **under-activation penalty**: a *squared* gap between the value that actually
resolved and the maximum value the unit could have reached. Large misses are punished
disproportionately, which is exactly what pushes Remielle hard toward
[triple-anomaly](../archetypes/triple-anomaly.md) teams and away from a comfortable
stunner-plus-support line.

### Recipient-scoped — `role` and `tag`

Resolved per consumer. This is how **narrow buffs** work: Koleda and Roxy give `laceration` to
armorers and `cd` to everybody else, expressed as two cases in one kit.

Recipient-scoped values are **exempt** from the under-activation penalty. A per-recipient buff
is never "under-activated" — utilisation resolves it to the best value that actually reaches a
carry, so a correctly routed narrow buff is never charged as unlanded.

### Self-targeted buffs are never charged either

A buff written with `target: "self"` is exempt from the under-activation penalty whatever its
predicate reads. Severian's passive is team-scoped (`countTag`), and he is still not charged for
lacking a wind teammate: it is a bonus for him, not the thing he is for. Its predicates resolve
with the owner as both `self` and the recipient. See
[buffs and debuffs](buffs-and-debuffs.md#who-receives-a-buff-target).

## Code notes

### [PRED-01] `optional` — a conditional buff that is allowed not to fire

A team-scoped conditional buff is normally charged when it lands below its maximum: a squared
gap, subtracted straight from the team's Layer 4 total. That is right for Remielle, whose
conditional buff **is** the codependency. It is wrong for a generalist support who merely happens
to help anomaly teams, and `optional: true` on the spec says so. Sunna is the first user: without
it her anomaly buff would cost her heavily on most attack teams.

**It has to do two things, and only doing the first is a trap.** Besides waiving the penalty, an
`optional` conditional is measured at what it **resolved to**, not its maximum, everywhere
cohesion looks at it. Otherwise the unmet buff becomes the unit's largest offering, misses, and
craters her buff utilisation — costing L2 tier and rank *and* the teamwork multiplier. On a
fixture that collapse was worth 166 on top of the penalty's 315.

Per-buff rather than per-unit, deliberately: a unit may carry one conditional it depends on and
another it does not. Pinned by mechanics TEST 29, which asserts both halves — a unit without the
flag still takes the full charge — so it can tell "the flag works" from "the penalty stopped
firing".

### [PRED-03] `hasRole`, one shared evaluator, and the no-team defaults

`countTag` counts a raw tag and understands neither effective roles nor element, so it cannot
express *"a second **electric attacker**"*. `hasRole` can: Cissia cares that somebody else is an
electric attacker, not that it is Seed specifically. Self is counted, matching `countTag`. The
element is optional — `"attack"` or `"attack:electric"`.

**It defers in pass one**, like `othersDisorder`, because it reads resolved roles. Cissia does not
need that (`attack` is native on every unit that could satisfy her), but the *family* does: a
future `hasRole: "anomaly:ether"` would otherwise read `getEffectiveRoles`' unconditional fallback
in pass one and depend on array order in `units.json`.

#### One evaluator, two engines

`evaluatePredicate` is exported and the pull engine's `isSubdps` calls it, so a new predicate key
cannot be understood by the scorer and invisible to recommendations. Two rules make that work:

**No-team defaults.** With no team to evaluate against, `notPresent` answers **permissively** and
every other key answers **restrictively**. That is what makes Burnice read as a sub-DPS and Yanagi
as a primary carry with no team context — the table in [pseudoRole](pseudorole.md).

The defaults are for a unit judged **alone**. Coverage of an owned roster asks the roster's legal
teams instead ([GAP-07](../recommendations/coverage-and-gaps.md#gap-07-an-owned-carry-is-judged-against-the-teams-the-roster-can-field)).

**Self is counted exactly once.** The evaluator counts the whole team including the asking unit;
callers normalise their rosters so the unit is not counted twice.

Three sites in the pull engine still read `when.countTag` directly. Those ask *"which tag would
the user need to own?"* — introspection, not evaluation — and `evaluatePredicate` cannot answer
it. They skip `hasUnit`/`notPresent`/`hasRole` knowingly.

### [PRED-02] `allOf`, `othersDisorder`, and two-pass role activation

Soukaku is the reason all three exist, and the reason is a game fact: she is the non-frost ice
partner Miyabi disorders with, and she is **only played that way when nobody else is doing that
job**. Beside Vivian or Nangong you run her to buff ice and attack. A plain `hasUnit: miyabi`
promoted her to anomaly on every Miyabi team, making an A-rank support a third carry who
outscored Astra behind Nangong/Miyabi.

**`allOf`** lets a predicate ask two questions. Every other key asks one, first-match-wins.

**`othersDisorder`** asks whether the members OTHER than this unit already disorder with each
other. Asking about the others keeps it out of a cycle — Soukaku's own element never enters the
answer.

It is asked in **element** terms rather than role terms, and that is load-bearing. Remielle is
anomaly-tagged but lumen and procs nothing, and Velina's wind makes a **vortex** with Miyabi
rather than a disorder. Neither is a disorder partner, so Soukaku must still backfill beside them,
which an element-level question gets right for free. Variant-aware, because frost and plain ice
genuinely do disorder.

**Two-pass activation.** `othersDisorder` reads *resolved* roles, so it cannot be answered in the
pass that produces them. Pass one settles every predicate that reads raw tags or unit identity —
this is where Nangong promotes to anomaly beside Miyabi. Pass two re-answers with those roles
visible, and Nangong's promotion stands Soukaku down. A role-reading predicate resolves **false**
in pass one rather than looping.

> **No role-reading predicate may consume a role that another role-reading predicate produces.**

Two exist today and they are disjoint. Soukaku *produces* `anomaly` and *consumes* the proc
elements of anomaly-role units; Cissia *produces* `support`/`subdps` and *consumes*
`attack:electric`, and she is never anomaly. Two passes remain sufficient exactly while that holds.

A third predicate reading `anomaly:<element>` would depend on Soukaku's own two-pass answer and
break it. If that day comes: **refuse the data, do not add a third pass.**

Pinned by mechanics TEST 30, on whether she actually appears in the team's disorders, not on a
score.

### [PRED-04] `minRank` and `othersReact`

Both exist for Remielle's pull ceiling ([partner ladder](../recommendations/partner-ladder.md)).
The ladder's Low row is "two others, but only by counting an A-rank", so a count has to see rank.
Its third-slot check is "the other two bring different elements, and wind always differs".

`othersDisorder` excludes wind on purpose (Velina vortexes, so Soukaku must still backfill), so
`othersReact` is the general question and `othersFormDisorder` is `othersReact` asked of the team
without its wind units: a disorder is a reaction minus vortex. It reads resolved roles, so it is
deferred to the second pass the same way.

Dropping wind **units** equals dropping wind **proc elements** only while every wind proc belongs
to a wind-tagged unit (today the only wind utility proc is Roxy's). A future non-wind unit with a
`utility["anomaly:wind"]` proc would count toward a disorder under this rule. If that unit ships,
revisit this.

Neither key moves a score: only `scaling.codependent` uses them, and the scorer never resolves
that ([CODEP-04](../recommendations/codependency-gating.md#codep-04-a-codependent-value-is-a-priority-ceiling)).
Pinned by mechanics TEST 53.

### [PRED-05] `tag` — the recipient's native class, not its effective role

`role` reads **effective** roles, so a pseudo-role qualifies: Caesar is a Defense agent with a
`stun` pseudo-role, and `{ "role": "stun" }` hands her anything meant for stunners. That is right
when asking how a unit *plays*, and wrong when the game text names a class.

Robin's Additional Ability (3.4) gives +800 ATK to "[Stun] Characters", meaning the native
class: Caesar must not receive it, Nangong must. `{ "tag": "stun" }` checks the consumer's `tags`.
Like `role`, it is false with no consumer and falls through to the default case. Pinned by
mechanics TEST 55.
