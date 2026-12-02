# The unit context

`units.json` data is **read-only**. A scoring pass resolves seven values against the team it is
scoring — activated roles, conditional damage, conditional on-field state, effective AP, proc
input, proc damage, and a lumen morph target — plus a unit's own self-targeted buffs, and every
one of them is written onto a `UnitContext`, never onto the unit.

```javascript
export class UnitContext {
    constructor(unit) {
        const source = unit instanceof UnitContext ? unit.unit : unit;
        Object.assign(this, source);
        this.unit = source;
    }
}
```

`scoreTeamForBoss` wraps once, at the only public entry, and hands the contexts to
`scoreTeamContexts`, which is the pass proper. Contexts are discarded when the call returns.

## Why it is a copy and not a facade

Because a context has to be **interface-identical to a unit**. Eleven exported helpers —
`isDPS`, `isStun`, `isSupport`, `isOnField`, `getElement`, `getEffectiveRoles`, `hasSubDPSRole`,
`getEffectiveScaling`, `getBasicDamageBaseline`, `getMaxBurstWeight`, `getChainMagnitude` — are
called by `pull-engine.js` and the UI pages on **raw units**, outside any scoring pass. They
answer from the resolved value when one is present and from the raw declaration when it is not.
Copying the source fields is what lets one implementation serve both callers, so none of those
read sites had to change.

Two other things depend on a context being a plain data bag: `isValidTeam` spreads its arguments
in `expandFactionJoins`, and `evaluatePredicate` reads `u.tags` and `u.id` straight off team
members. A prototype-delegating or getter-based wrapper would have lost those own properties to
the spread and silently disqualified every faction-join team.

## The one thing a context holds differently from its unit

A context's `mechanics.buffs` holds only the buffs the unit hands its **teammates**. Buffs written
with `target: "self"` are split off in the constructor into `_selfBuffSpecs`, and resolved per
team into `_resolvedSelfBuffs`. Every buff reader inside a scoring pass is therefore correct
without knowing self-targeted buffs exist. Code outside a pass reads raw units, so it goes
through `getTeammateBuffs` / `getSelfBuffSpecs`, which answer the same way for a raw unit or a
context. See `[BUFF-09]`.

## What the `_` prefix means now

`_activatedRoles`, `_resolvedDamage`, `_resolvedOnfield`, `_effectiveAP`, `_procInput`,
`_procDamage`, `_morphedElement`, `_selfBuffSpecs`, and `_resolvedSelfBuffs`
are **context fields**. The prefix marks them as resolved for one pass rather than declared in
the data; a raw unit never has them, which is exactly what the fallback branches test for.

## Code notes

### [CTX-01] Resolving onto the unit was shared mutable state, and nothing pinned the cleanup

**Do not write resolved fields onto the objects parsed from `units.json`.** They are parsed once
per process and handed out by reference to every team, so a write is global state shared by
thousands of teams. Resolving onto them, with a hand-called cleanup on each exit path, means:

* **No parallelism.** Two workers scoring different teams would write the same objects.
* **Cross-call contamination.** Without `try/finally`, a throw anywhere in the layers leaves the
  fields in place for the *next* `scoreTeamForBoss` call to read as its own.
* **An unpinned cleanup.** A new early return leaks without any suite noticing.

`_morphedElement` is written and deleted by the lumen morph search across recursive calls. Both
recursive calls re-enter `scoreTeamContexts` with the **same** context array, so the morph state
survives re-entry by construction. Its `delete` inside the search stays, because
`isUnmorphedLumen` reads the field's absence as the recursion terminator; that is the algorithm,
not hygiene.

Pinned by TEST 35 in `test-mechanics.mjs` and, more bluntly, by the five test suites
deep-freezing the roster after load (`deepFreeze` in `lib/data.js`): any write throws rather than
landing. The freeze is deliberately *not* inside `loadUnits`, so that mutating the roster in
memory and re-scoring, which [agent notes](../notes/agent-notes.md) calls the second most
efficient probe in this repo, still works in ad-hoc CLI scripts.
