# FEATURE: W-Engine priorities

**Status:** for later consideration (owner, 2026-11-16). Deferred until after the release; nothing is
built. A new standalone page plus a new data file, with no engine change.

## The problem

The site tells players which *agents* to pull (`pull-recommendations.html`), but says nothing about
*W-Engines*. New players can't tell how much a limited agent's signature matters:

* **Barely matters:** some agents lose very little with a fallback, e.g. YSG with The Brimstone
  (Soldier 11's sig), or Promeia with Fusion Compiler (Grace's sig). A fully
  overclocked (W5) standard S-rank fallback can cost as little as 5–15%.
* **Matters a lot:** Trigger really needs her signature to hold her own. Miyabi can get by on Grace's
  sig, but at roughly a 30% drop.
* **Hamstrung without it:** Nangong's signature provides many of her modeled buffs (stunners are
  modeled at M0W1). Velina's is the only anomaly engine that boosts ER, which she scales on. The gap
  is a teamwide damage increase of at least ~25%.

No agent reaches their ceiling without their signature (or, sometimes, another limited agent's
signature). The page should tell players which engines are critical, important, nice-to-have, or
not worth the investment, *for the roster they own*.

The percentages above are the owner's own illustrations, not stored data. [CONFIRM: figures before
quoting them on the page]

## Non-goals

* **No change to the scoring or pull engines.** `team-scorer.js`, `pull-engine.js`, `units.json`,
  `bosses.json` and calibration stay untouched.
* No roster weighting in v1 (see [Extension points](#extension-points)).
* No W-Engine ownership tracking in v1.

## Proposal

A standalone page, `app/public/w-engines.html` + `app/public/lib/pages/w-engines.js`. It reads the
roster the site already stores and lists the signature W-Engines of the player's **owned limited S-rank
agents**, grouped by how much each agent needs theirs.

### Scope

* **Ranked:** limited S-rank agents' signatures only. That covers every role (DPS, stunners,
  supports, defense) and also unreleased units.
* **Reference only:** standard S-rank and A-rank engines exist in the data for referential integrity
  and as fallbacks. They are never ranked. B-ranks are left out.

### Score

Each ranked entry gets a hand-authored **integer 0–5**. It's an abstract judgment, not a % of damage,
because engines change mechanics. For example, Harumasa without his sig does very well with Seed's
sig, the best general-purpose engine for attackers. **The owner authors every score and note.**

| Score | Label | Meaning |
|----|----|----|
| 5 | Critical | No adequate fallback. The agent falls off hard without it (Trigger). |
| 4 | Important | Fallbacks work but at a large loss, or the sig carries key modeled effects (Miyabi, Nangong, Velina). |
| 3 | Needs an S-rank | Fine with an S-rank alternative (a standard S, or another agent's sig), but A-rank options aren't enough (YSG). |
| 2 | A-rank is fine | A good A-rank engine covers most of the gap (most supports). |
| 1 | Skip | Negligible gain over the fallbacks. |
| 0 | Avoid | Even the agent doesn't want it. Lycaon's standard-S sig is the model case; he isn't in ranked scope. |

The 3/2 split is the key line for new players: does this agent need an S-rank engine at all?

Example placements are the owner's illustrations, not final scores. [CONFIRM: all scores]

### Specialty and stat sticks

Any agent can equip any W-Engine. Every agent gets the primary ATK and the **advanced (secondary)
stat**. The passive, including any extra stats, only activates when the engine's **specialty** matches
the agent's.

Example: Evelyn's Crimson Nocturne has a CR advanced stat and gives attackers +50% CD plus fire
bonuses. That makes it ideal for Soldier 11, and almost as good on Harumasa, who can use the CD.
Miyabi gets only ATK + CR as a **stat stick**. That still matters for her, because her signature is
the only anomaly engine with CR.

So every engine records its specialty and advanced stat, and the page labels a fallback as
"stat stick" when its specialty doesn't match the agent's.

### Page behaviour

* Roster from `roster-ui.js` (`getOwnedUnits`, `getAllUnits`, shared-roster mode). Unreleased units
  follow `preview.js` (`isShown`), like the rest of the site.
* Pipeline: limited signatures whose `signatureOf` is owned → `priority(entry, ctx)` → sort descending → bucket by label.
* Each card shows:
  * the agent image (`getCharacterImageUrl`) and the engine icon (text fallback if the file is missing)
  * the engine's specialty, advanced stat and score label
  * the owner's note
  * fallbacks in order, e.g. `The Brimstone W1 · gacha · stat stick`
  * "also strong on X" when an `alsoServes` agent is owned
* Unrated entries (`score: null`) go in a muted "Not yet rated" group at the end.
* Empty roster → a message, the same pattern as pull recommendations.
* Footer credits the reference guide (see [Source](#source)).
* Nav link in `app/public/components/header.html`, URL in `sitemap.xml`. Reuse the existing card
  styles, with a fluid layout for Chrome and Firefox.

## Data: `app/public/data/w-engines.json` (new)

It's a separate file so the calibration fingerprint, which hashes `units.json` and `bosses.json`, is
never tripped.

```json
{
  "source": { "name": "3.3 ZZZ Agent Build Guide", "url": "<published sheet url>" },
  "wEngines": [
    {
      "id": "hailstorm-shrine",
      "name": "Hailstorm Shrine",
      "rank": "S",
      "limited": true,
      "specialty": "anomaly",
      "baseAtk": 743,
      "advancedStat": "cr",
      "signatureOf": "miyabi",
      "obtain": "gacha",
      "image": "assets/w-engines/hailstorm-shrine.png",

      "score": null,
      "note": "Owner's words.",
      "fallbacks": [
        { "id": "fusion-compiler", "overclock": 1 },
        { "category": "crit-stat-stick", "label": "CRIT stat stick" }
      ],
      "alsoServes": []
    }
  ]
}
```

| Field | Notes |
|----|----|
| `rank`, `limited` | Limited S = ranked. Standard S and A = reference only. |
| `specialty` | `attack` · `anomaly` · `stun` · `support` · `defense` · `rupture` |
| `advancedStat` | Stat key, using the `documentation/data-model/scaling.md` vocabulary where possible |
| `signatureOf` | Optional unit id. A-ranks and standard S-ranks have signatures too. |
| `obtain` | `gacha` · `craftable` · `shop` · `event` · `battlepass`. Matters to new players: Sol Exuvia (free) and Marcato Desire (shop) are easy fallbacks. |
| `image` | `assets/w-engines/<id>.png`. **The owner supplies the files.** |
| `score`, `note` | Ranked entries only. `null` = unrated. |
| `fallbacks` | Ordered, best first. Either `{ id, overclock }` or a **category** `{ category, label }`, since the guide lists generic picks such as "CRIT Stat Stick". |
| `overclock` | Shown as W1–W5. If omitted: A = 5, S = 1 (the guide's convention). |
| `alsoServes` | Other agents this engine is strong on (Grace's sig → Miyabi). Recorded now but unused in ranking. |

* "Stat stick" is computed, not stored: the fallback's `specialty` differs from the agent's specialty
  (their role in `units.json`).
* A dangling `id`, `signatureOf` or `alsoServes` reference → console warning on the page.
* Use the game's terms throughout (specialty, advanced stat, overclock), not "class" or "refinement".

## Source

The **3.3 ZZZ Agent Build Guide**, a public Google Sheet the owner pointed to (reviewed 2026-11-12):
<https://docs.google.com/spreadsheets/d/e/2PACX-1vTj2PaPq6Py_1B5fsOPj_Moc-tN_7mut7fICczI6lz1njyEIAInTnfB7lAraX4pYCRGNbaHGlIbFZ90/pubhtml#gid=1375953516>

* **W-Engine Guide tab:** a catalog grouped by specialty, split into A-rank and S-rank. Each engine has
  base ATK, advanced stat, passive, how to obtain it, and commentary. It assumes A-ranks at Overclock 5
  and S-ranks at Overclock 1, and explicitly uses the stat-stick idea.
* **Element tabs** (Physical … Lumiflux): per agent, an **ordered** W-Engine list (#1, #2, …) with
  reasons, plus "Last Updated: x.y". Miyabi, for example: Hailstorm Shrine → Fusion Compiler →
  Weeping Gemini → CRIT stat stick. 3.4 agents aren't covered yet.
* **What it lacks:** it gives an order but no gap sizes, so it can't produce the 0–5 score. That stays
  owner judgment.

Rules for using it:

* **Facts only:** names, rank, specialty, base ATK, advanced stat, obtain method, fallback order.
  Never copy passive text or commentary. Notes are written in the owner's own words.
* Credit the guide on the page and in the data file's `source`.
* Seeding: the reference catalog's factual fields may be drafted from the guide, each marked
  [CONFIRM] for owner review. Scores and notes are never drafted.

## Extension points

Leave room for these; v1 implements none of them.

* **Roster weighting.** `priority(entry, ctx)` returns `entry.score` in v1. `ctx` is the single hook
  for later weights:
  * the agent's base tier
  * how often and how high they appear in the player's best teams
  * how many bosses they score well against
  
  All of these are read-only uses of existing engine output. Weapons can tie in v1.
* **Owned fallbacks.** The most likely first expansion is "which fallback engines do you have?" A
  player with W5 (or even W3) Brimstone or Fusion Compiler can deprioritize an attacker's or anomaly
  agent's signature. Lucy's sig at W5 is excellent for many supports, and without it those
  signatures rise in priority. Structured `fallbacks` with ids and overclocks are what make this possible.
* **Ownership check-off.** Players tick off the engines they already have. It might never happen; it
  isn't needed for v1.
* **Cross-agent use.** `alsoServes` could feed the ranking once ownership exists (a sig that covers
  two owned agents ranks higher).

## Things to watch

* **No engine change.** Nothing here touches scoring, so the six suites and calibration don't apply.
  `node generate-calibration.mjs --check` should still exit 0 after the work, as proof.
* **Tests:** this is UI and data, so it's verified in the browser, not by a test script.
  Browser checklist (Chrome and Firefox):
  * empty-roster message
  * bucket order
  * stat-stick labels
  * category fallbacks
  * dangling-id warning
  * preview toggle for unreleased units
  * shared-roster link
  * missing-icon fallback
  * phone width with no horizontal scroll
* **Upkeep:** every new limited S-rank needs an entry, scored by the owner. Until then it shows as
  "Not yet rated" rather than being hidden.
* **Docs when built:** add `documentation/data-model/w-engines.md` (schema) and link both docs from
  `documentation/INDEX.md`.

## Open questions

* Exact engine names, specialties and advanced stats for 3.4 agents (not yet in the guide).
* Whether the page should also nudge players toward easy-to-get fallbacks (`obtain`) in its own section,
  or only show them inline on cards.
