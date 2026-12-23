# FEATURE: Release readiness check

**Status:** accepted (owner). Maintenance tooling only: no engine, data or UI change. Nothing is
built. Build after the [test reorganization](intent-sized-ranking-tests.md), whose suite layout and
verification loop this relies on.

## The problem

A release touches six data files, two calibration files, the test suites and the docs, and the
only drift checks run as `console.warn` in the browser (`checkNotes` and `checkRelease` in
`tier-list.js`; the ladder checks in `tier-ladders.js`). Nobody opens the console before shipping,
so things slip: a placeholder `displayText` on a new agent, a Character Summary line that misses
a new buff key, a `banners.json` that still lists last patch.

## Proposal

One script, `release-check.mjs`, that runs every check that can be automated and then prints the
manual checklist. It is not a test suite (no `test-` prefix) and does not join the verification
loop; it is run once, before the release commit.

```bash
node release-check.mjs            # data checks + calibration freshness, fast
node release-check.mjs --full     # also runs the four suites, calibration-check and doc-lint
node release-check.mjs --preview  # judge as if preview agents ship (for the beta window)
```

Exit 1 on any **error**; **warnings** print but exit 0. Output follows the "How to REPORT a suite
run" rule in `CLAUDE.md`: never a bare "all clear" while warnings are listed.

### Shared checks, not copies

Move the pure parts of the browser checks into `app/public/lib/common/data-checks.js`: functions
that take the parsed JSON and return a list of `{ level, file, message }`. The Tier List keeps
calling them and logging to the console; the script calls the same functions. One
implementation, so the page and the script can't disagree. `parseLadder` moves with them if it
isn't DOM-free already.

### Automated checks

"Shipping agents" means agents released in the current `tier-notes.json` `release` (or, with
`--preview`, every `available: false` agent).

| Area | Check | Level |
|----|----|----|
| `units.json` | Every agent has an image, `gender`, `tier` and `displayText` | error |
| | A shipping agent's `displayText` is short or matches a placeholder list (e.g. "That's all I got") | warning |
| | Any agent's `displayText` uses absolute language (see below): double-check it is still true | warning |
| | `available: false` on an agent whose debut is at or before `release` (from `checkRelease`) | error |
| `tier-notes.json` | Every agent on the grid has a block with a `summary` (`checkNotes`, plus this) | error |
| | Newest `history` tier differs from `units.json` `tier` | error |
| | A shipping agent's debut entry has no `phase` | warning |
| | `release` is older than the newest debut in `units.json` (forgot to bump) | error |
| `ladders.json` | Every grid agent is on a ladder or in `refs`; no unknown names, duplicates or parse failures | error |
| `banners.json` | Every id exists; every `active` agent is available; no `upcoming` agent is already available and also absent from `active` | error |
| `bosses.json` | Every available boss has a non-placeholder image and a `weaknesses` array | error |
| Character Summary | Every buff and debuff key found in `units.json` is one the page renders (see below) | warning |
| Rankings coverage | A shipping agent's name never appears in any file under `tests/rankings/` | warning |
| Calibration | `generate-calibration.mjs --check` and `--check --preview` | error |
| `--full` | The mechanics, rankings, recommendations and bucketing suites, `calibration-check.mjs`, `doc-lint.mjs` | error on non-zero exit |

**The absolute-language check** matches a list kept in the script: "best", "best-in-slot",
"strongest", "top-tier", "supreme" and the like. It prints one grouped warning naming each agent,
tier and matched phrase. A match is a prompt to reread, not a claim that the text is wrong.

The suites run after the calibration check, so they are never judged against stale anchors.
`test-plan.mjs` is not run: it covers the plan selection flow, not agent interactions.

**The Character Summary check** needs the page to declare what it renders. Have
`character-summary.js` export its label maps (`BUFF_LABELS`, `DEBUFF_LABELS`, the per-element
patterns), and render from them instead of the `if` chain. The script then diffs the keys in the
data against the maps. A key that is deliberately not shown goes in an explicit `HIDDEN_KEYS`
list, so leaving one out is a decision rather than an oversight.

### Manual checklist (printed at the end)

Things only the owner can judge:

1. Boss walk done and approved for every new or changed boss.
2. Tier moves have `history` notes, and agents who held get a hold note where the meta shifted.
3. Reread `displayText` for every agent whose tier moved, plus the shipping agents and any the
   absolute-language warning names.
4. `banners.json` matches the live banners.
5. STATUS.md test table re-measured.
6. `test-plan.mjs` run, if plan selection changed.
7. Commit, deploy, then the Reddit and HoYoLAB post.

## Non-goals

* No CI, no git hooks. The owner runs it.
* No checks on prose quality or tier judgement beyond the two word lists.
* No changes to the verification loop.
