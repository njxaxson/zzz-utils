# Tier list ladders

A ladder ranks agents who compete for the same slot, so a tier placement explains itself: Jane Doe
at T1.5 is obvious once you see her under Alice and Burnice on Velina/Remielle teams. Data lives in
`app/public/data/ladders.json`; parsing and drawing in `app/public/lib/pages/tier-ladders.js`,
wiring in `tier-list.js`.

## On the page

* **Desktop:** opening an agent's note also raises the **ladder tray** from the bottom of the
  window: one ladder at a time, a tab per ladder, one grey description line, nothing else. The
  note sits clear of the tray's top edge and the page gets bottom padding while it is open. A tray
  portrait switches note and tray to that agent and keeps the tab if the agent is on that ladder;
  a grid tile opens on the default. A neutral click, Escape or the note's × closes both; the tray's
  × closes the tray. Tier labels never open it.
* **Phone (768px and below):** no tray. The note ends with a **Ladders** list; a row opens a
  full-screen view with a sticky **‹ Agent** header. It pushes a history entry, so back, the
  phone's back gesture or Escape returns to the note. A portrait returns to that agent's note.
* **Drawing:** desktop runs left to right with the tier under each box; phone runs top to bottom,
  best first, with the grid's tier label on the left. Boxes are shaded in the agent's current tier
  colour. The clicked agent's tile gets a white ring and soft glow.

## Syntax

Best first. Names are `units.json` display names; `/` (a team) is reserved and unused.

| Token | Meaning | Drawn |
|---|---|---|
| `A >> B` | much better | `»` |
| `A > B` | better | `›` |
| `A = B` | equal: a claim | `=` |
| `A ~ B` | about the same, A ahead | `≈` |
| `(…)` | ordered group: operators, commas (order, no gap claimed) or `[]` groups | **one box**; a comma is `›` |
| `[A, B]` | unordered rung: **no claim** between members; commas only | one box, nothing between |

`X > [A, B] > Y`, `X > A = B > Y` and `X > A ~ B > Y` are three different claims. Boxes come only
from the string: `Phoenix > Aria > Promeia` is three T0.5 boxes, `(Phoenix > Aria > Promeia)` one.
A rung spanning tiers is a dashed frame with a box per tier. Symbols are never rotated.

## Data

```json
{ "id": "velina-remielle-carries", "tab": "Velina/Remielle carries",
  "desc": "The carry on a Velina and Remielle team.", "refs": ["Velina", "Remielle"],
  "ladder": "(Phoenix > Aria > Promeia) > (Alice > Burnice) > (Jane Doe > Grace > Yanagi) >> Piper" }
```

* **`refs`:** agents who open this ladder first. Either an agent not on it, for a ladder about a
  specific team they form (Velina/Remielle, Miyabi/Yuzuha), never one the slot merely sits beside
  or a general category (Attack stunners); or an agent on it, to make it their default (Ye Shunguang
  on Physical DPS).
* **Ladder order** (tabs, phone list): ladders naming the agent in `refs`, then ladders the agent
  is on, file order within each; the first is the default. Should two ladders ever share `refs`
  agents who each need a different one first, add a top-level `"defaults": { "Agent": "ladder-id" }`
  map for just those agents. Never in `units.json`, whose bytes feed the calibration fingerprint.
* **No link to tests.** Ladders are a reference when writing tests, not their source of truth.

## Rules

* **Every agent is covered:** each agent on the grid is on a ladder or in one's `refs`. A ladder
  justifies an agent's debut, so a new agent ships with its ladder entry.
* **Order, not tiers.** Tiers come from the page when drawing, so a release that moves many tiers
  but keeps the order needs no ladder edit. Ladders have no history.
* **Only agents on the page are drawn.** Preview agents stay in the data and are skipped; a skipped
  agent's neighbours join with the stronger operator (`>>` over `>` over `~` over `=`), and an
  emptied group drops out. `?preview=true` and a future `?release=` draw previews in place.
* **A past `?release=`** (before `tier-notes.json`'s `release`) shows no tray and no Ladders list.
* **Console warnings**, the only check (no UI tests): a parse failure, an unknown name in a ladder
  or `refs`, an agent twice in one ladder, a duplicate `id`, an agent on the grid with no ladder.
