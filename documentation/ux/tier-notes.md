# Tier notes

The data behind the Tier List's notes, badges and Recent Changes. The page layout is in
[pages](pages.md#tier-list); ladders are in [ladders](ladders.md).

## Data: `app/public/data/tier-notes.json`

Kept **out of `units.json` on purpose**: `units.json` is part of the calibration fingerprint, so
a wording edit there would force a regeneration. Neither engine reads this file.

```json
{
  "since": "3.3",
  "release": "3.4.2",
  "bands": { "0": { "label": "Meta-defining", "text": "…" } },
  "agents": {
    "Norma": {
      "summary": "One line.",
      "detail": ["Paragraph one.", "Paragraph two."],
      "history": [
        { "version": "3.3", "phase": 2, "tier": 0, "note": "Why she moved." },
        { "tier": 0.5 }
      ]
    }
  }
}
```

* **Keys are display names**, exactly as `name` in `units.json`.
* **`history`** is newest first. Each entry records the tier moved *to*; the "from" is the next
  entry's `tier`.
  * The oldest dated entry with nothing older is a **debut**.
  * An entry with no `version` is an undated earlier placement: it only supplies a "from".
  * An entry at the **same tier** as the next-older one is a **hold** ("X remains at T#"). A hold
    never earns a badge and never hides an older one.
  * `phase` 1 or 2 renders as "first banner" / "second banner". Versions sort numerically, then
    by phase, so there is no version list to maintain.
  * `order` (optional) positions an entry within its group. Recent Changes always lists debuts
    (best tier first), then promotions, demotions, holds; unordered entries go last, alphabetically.
* An agent with no block, or no `detail`, falls back to its band's text.
* **Changing a tier:** edit `tier` in `units.json`, add one `history` entry, then run the
  [verification loop](../tooling/verification-loop.md) (the `units.json` edit is an engine change).
  A hold note is two sentences that name the meta pressure.

## Badges

↑, ↓ or NEW when an agent's newest non-hold entry belongs to the newest version that has a
non-hold entry. An agent with no dated debut gets one from `units.json` `released`, at its oldest
known tier, with no note.

## The range

The page shows `since` to `release`, both inclusive. **Bump `release` each banner.**

* `?since=` and `?release=` override the file. A version is `X[.Y[.B]]`, `B` the banner (1 or 2);
  a missing `Y` means `.0`. An entry with no banner matches either banner of its patch.
* `release` is the upper bound: later history is ignored (tiers, badges and Recent Changes roll
  back) and agents who debut later are hidden. With no banner it means the end of the patch.
* `since` is the lower bound: earlier versions never show. With no banner it means the start of
  the patch.
* `?preview=true` lifts the file's `release`, so unreleased agents show. A URL `?release`
  overrides `?preview`. With no release at all, `available` decides who shows.
* Historical tiers are only as accurate as the history: an agent with no dated moves shows its
  current tier at every release.

## Drift checks

The page logs a `console.warn` when a key matches no unit, when an agent's newest history tier
differs from `units.json`, and when an agent's debut disagrees with its `available` flag about
the default `release`. These are the only checks; there are no UI tests.

## Out of scope

No per-boss or per-mode tiers. No editing UI: the JSON is edited by hand.
