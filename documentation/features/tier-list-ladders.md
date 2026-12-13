# FEATURE: Ladders on the tier list

**Status:** proposed (owner). Design, data, syntax and ladder content are settled; content can be
tweaked later like any data. Nothing is built.

## The problem

Readers ask why an agent sits where it does relative to its peers, and the reasoning is invisible
on the page. Jane Doe at T1.5 is obvious once you see the carry ladder on Velina/Remielle teams,
which the ranking tests already pin but the page never shows.

## Design (desktop, final)

### Opening

* Anything that opens an agent's tier note (a click on the grid, an `#agent` deep link) also
  slides the **ladder tray** up from the bottom of the window. The note itself is unchanged.
* Every agent on the grid is on a ladder or in one's `refs` (see Rules), so every agent opens the
  tray. A tier label opens its band note only, never the tray.
* A neutral click or Escape closes both, the same rules the note uses today. The tray also has an ×.
* A portrait inside the tray acts like that agent on the grid: note and tray switch to it, and the
  current ladder tab stays if the agent is on that ladder.

### The tray

* Fixed to the bottom of the window, full width, content capped at the page width. Plain 1px
  `--border-color` top line, no accent colour: the grid is colourful enough.
* **One ladder at a time.** A tab per ladder the agent is on or named in by `refs`, in the Team Builder's exclusive
  toggle style (`.button-group` / `.filter-btn`), in **ladder order** (see Data); the first is
  selected.
* Under the tabs, **one grey line** describing the ladder. Nothing else in text: no ranks
  ("#3 of 8"), no reasoning paragraph. Ladders are relative, not leaderboards.
* While open, the page gets bottom padding equal to the tray's height.

### How a ladder reads

* Single agents always read **left to right**, wrapping as needed; team ladders stack.
* Boxes come only from the ladder string (see Syntax), never from automatic merging. Each box is
  shaded in its agent's current tier colour (light fill, solid top border) with the tier under it.
* Every operator shows as its own symbol: `>` as `›`, `>>` as `»`, `=` as `=`, `~` as `≈`. A comma
  inside `()` shows as `›`. Only a `[]` group shows portraits with nothing between them.
* A group spanning tiers is one frame holding a box per tier.
* Portraits are grid-size tiles. The clicked agent's name strip is rust (`#9a4e30`) with white
  text; nothing else about the tile changes.

### The note with the tray open

* Same placement rule as today (below the tile, else above), except the tray's top edge counts as
  the bottom of the window. If the tile would sit under the tray, the page scrolls it up first.
* Placed once on open; it never repositions. The tray stacks above the note, so a note scrolled
  down slides under the tray's edge instead of over it.

## Design (phone, final)

At the 768px breakpoint, where the note is already a bottom sheet, there is no tray.

* **The note links to the ladders.** The sheet ends with a **Ladders** list: one row per ladder the
  agent is on or in `refs` for, showing the tab name and a chevron. No tabs.
* **A ladder takes over the screen.** Tapping a row slides a full-screen view in from the right.
  A sticky header holds **‹ Agent** (back), the tab name and the one-line description. The view
  pushes a history entry, so the phone's back gesture also returns to the note.
* **Vertical, best at the top.** One rung per row, with the tier label on the left in the grid's
  style, so the ladder reads as a slice of the tier list. Box rules are the same as desktop: a `()`
  group is one box, a group spanning tiers is a dashed frame with one row per tier. Agents within
  a rung sit side by side and wrap. Nothing scrolls sideways.
* **Symbols are never rotated.** The same glyphs as desktop (`›` `»` `=` `≈`) sit between rungs,
  so each pair reads top to bottom as written.
* **A portrait** returns to the note, now for that agent. The clicked agent's rust name strip is
  the same as desktop.

## Rules

* **Current only:** ladders have no history.
* **Order, not tiers.** A ladder stores only the order. Tiers come from `units.json` when the tray
  draws, so a release that moves many tiers but keeps the order needs no ladder edit.
* **Every agent is covered.** Each agent the grid shows is placed on at least one ladder or named in
  one's `refs` (Velina). A ladder is the justification for an agent's debut on the list, so a new
  agent ships with its ladder entry.
* **Drawn only for agents on the page.** Preview agents stay in the data but are skipped when
  drawing. A skipped agent's neighbours join with the stronger of the two operators around it
  (`>>` over `>` over `~` over `=`); an emptied group drops out.
* **`?release=` views.** A release before `tier-notes.json`'s `release` shows no tray and no Ladders
  list: today's order beside an old list's tiers would be incoherent. The default view, a later
  `?release=` and `?preview=true` show ladders, and the preview agents those views put on the grid
  are drawn in place, so a coming agent can be checked against the ladders before release.

## Data

`app/public/data/ladders.json`, its own file: ladders outlive tier changes.

Shipping also merges the 3.5 previews the ladders name, `matchups/cecilia.json` and
`matchups/hugie.json`, into `units.json` in name order (Cecilia after Caesar, Hugie after
Harumasa).

```json
{ "ladders": [ {
  "id": "velina-remielle-carries",
  "tab": "Velina/Remielle carries",
  "desc": "The carry on a Velina and Remielle team.",
  "refs": ["Velina", "Remielle"],
  "ladder": "(Phoenix > Aria > Promeia) > (Alice > Burnice) > (Jane Doe > Grace > Yanagi) >> Piper"
} ] }
```

* `refs`: agents who open this ladder without being on it. Only for a ladder about a specific
  team those agents form (Velina/Remielle, Vivian/Remielle, Miyabi/Yuzuha), never for agents the
  slot merely sits beside, or for a general category (Attack stunners). Clicking Remielle opens
  both Remielle ladders.
* No link to tests. Ladders are a **reference** when writing tests, not their source of truth, and
  production data never points at test code.
* **Ladder order** (desktop tabs, phone list): first the ladders that name the agent in `refs`,
  then the ladders the agent is on, each in file order. The first is the default, so a ladder about
  an agent's own team leads: Remielle opens on Velina/Remielle, Miyabi on Miyabi anomaly partners.
  No per-agent setting. If two ladders ever share `refs` agents who each need a different one first,
  add an optional top-level `"defaults": { "Agent": "ladder-id" }` map to `ladders.json` for just
  those agents. Not built until a real conflict appears. Never in `units.json`, whose bytes feed the
  calibration fingerprint.
* Console warnings, like `checkNotes`: a string that fails to parse; an unknown name in a ladder
  or in `refs`; the same agent twice in one ladder; an agent both on a ladder and in its `refs`; a
  duplicate `id`; an agent on the grid with no ladder (the coverage rule).

### Syntax

Best first. Names are `units.json` display names; `/` joins a team (`Nangong/Miyabi/Yuzuha`).

| Token | Meaning |
|---|---|
| `A >> B` | much better |
| `A > B` | better |
| `A = B` | equal: a claim |
| `A ~ B` | about the same, A ahead |
| `(…)` | ordered group, drawn as **one box**; holds operators, commas (order, no gap claimed) or `[]` groups |
| `[A, B]` | unordered group on one rung: **no claim** between members; commas only |

`X > [A, B] > Y`, `X > A = B > Y` and `X > A ~ B > Y` are three different claims.
`Phoenix > Aria > Promeia` is three T0.5 boxes; `(Phoenix > Aria > Promeia)` is one.

## Out of scope

* **Boss variants.** Too specific for a tier list, which gives generalized reasons for placements.
* **Team ladders.** No ladder uses them; `/` stays in the syntax, reserved. How one would sit in
  the tray or the phone view is decided when one is needed.
* **Holds.** "X remains at T#" entries stay in Recent Changes, unlinked to ladders.

## Shipping

* Move the syntax, the `refs` rule, ladder order and the coverage rule into a durable doc
  (`ux/ladders.md`), and add an `INDEX.md` row routing "adding an agent or editing a ladder" there.
* Merge `matchups/cecilia.json` and `matchups/hugie.json` into `units.json` (see Data), then run the
  six suites and regenerate calibration.
* No tests: the parser and tray are UI. Verify in the browser at desktop and phone widths.
* Delete `app/public/proto-ladders.html`.

## Ladders

The seed for `ladders.json`, in file order.

| Tab | Description | Ladder | refs |
|---|---|---|---|
| Velina/Remielle carries | The carry on a Velina and Remielle team. | `(Phoenix > Aria > Promeia) > (Alice > Burnice) > (Jane Doe > Grace > Yanagi) >> Piper` | Velina, Remielle |
| Vivian/Remielle carries | The carry on a Vivian and Remielle team. | `Kafka > [Miyabi, Promeia] > Alice > Yanagi >> [Jane Doe, Aria, Grace] > Piper` | Vivian, Remielle |
| Miyabi anomaly partners | The anomaly partner beside Miyabi and Yuzuha. | `Nangong > Vivian > Yanagi >> Burnice >> Grace` | Miyabi, Yuzuha |
| Attack supports | The support on a stunner + attacker team. | `Cecilia > Sunna > (Astra ~ Yuzuha) > Nicole > Orphie >> [Lucy, Soukaku]` | |
| Rupture stunners | The stunner on a rupture team. | `(Dialyn ~ Norma ~ Ju Fufu) > Roxy >> [Koleda, Qingyi] > [Pulchra, Caesar]` | |
| Armorer stunners | The stunner beside an armorer. | `(Roxy ~ Norma) > Trigger > Koleda > Lycaon >> Caesar > Anby` | |
| Armorer supports | The support beside an armorer. | `(Robin > Rina) > Nicole` | |
| Electric Crit DPS | Who to bring to an electric-weak boss. | `Claret > [Seed, Cissia] > SAnby >> Harumasa >> Anton` | |
| Rupture carries | Who carries a rupture team. | `(Yixuan ~ Starlight Billy) > ([Hugie, Yidhari] ~ Banyue) >> Komano` | |
| Fire Crit DPS | Who to bring to a fire-weak boss. | `[Sunbringer, Phoenix] > [Banyue, Evelyn] > Soldier 11 >> Komano >> Ben` | |
| Ice Crit DPS | Who to bring to an ice-weak boss. | `[Sigrid, Miyabi, Promeia] > [Hugie, Yidhari] >> (Hugo ~ Ellen)` | |
| Attack stunners | The stunner beside an attacker. | `Dialyn ~ Ju Fufu ~ [Norma, Roxy] > [Lighter, Trigger, Lycaon] > [Koleda, Qingyi] >> [Pulchra, Caesar, Anby]` | |
| YSG supports | The support beside Ye Shunguang. | `(Sunna ~ Cecilia) > Zhao >> Astra > Yuzuha > Lucy` | Ye Shunguang |
| Anomaly supports | The support on an anomaly team. | `Remielle > Yuzuha >> Sunna > [Astra, Rina, Nicole] > [Zhao, Soukaku] > [Lucy, Seth]` | |
| Rupture supports | The support beside a rupture carry. | `Lucia >> Pan Yinhu > Astra >> Lucy` | |
| Physical Crit DPS | Who to bring to a physical-weak boss. | `Ye Shunguang > Starlight Billy > Nekomata >> Corin > Billy` | |
| Attacker carries | Who carries a stunner + attacker team. | `Ye Shunguang > [Severian, Sigrid] >> Pyrois > [Seed, Cissia, Evelyn] > Nekomata >> [Hugo, Zhu Yuan, Ellen] >> [Anton, Corin, Billy]` | |
| Armorer carries | Who carries an armorer team. | `Sunbringer > Claret` | |

## Related

* [Pages: Tier List](../ux/pages.md)
