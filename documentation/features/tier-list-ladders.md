# FEATURE: "How we ladder" on the tier list

**Status:** proposed (owner, 2026-11-16). Needs in-depth design before implementation. Nothing is
built.

## The problem

Readers ask why an agent sits where it does relative to its peers, and the reasoning is invisible
on the page. Example: Jane Doe at T1.5 is obvious once you see the carry ladder on Velina/Remielle
teams:

> Phoenix · Aria · Promeia > Alice · Burnice > Jane Doe · Yanagi > Piper

That ladder is already pinned by the ranking tests (TEST 90), but nothing shows it to users.

## Decisions so far

* **Where:** a collapsible "How we ladder" section in the tier list intro, after "Where this list
  differs from consensus" (another `<details class="tier-list-more">`). Agent note panels don't
  change.
* **Current only:** ladders have no history. A ladder is hidden on an as-of view (`?release=`)
  where any of its units isn't on the page yet, so an old view never shows a ladder that didn't
  exist.
* **Holds are separate.** "X remains at T#" entries are already built
  ([tier notes](../issues/resolved/tier-notes.md)) and live in Recent Changes.

## Starting design

**Data:** a top-level `ladders` array in `app/public/data/tier-notes.json`, in display order:

```json
"ladders": [
  {
    "id": "velina-remielle-carries",
    "title": "Anomaly carries on Velina/Remielle teams",
    "context": "The carry slot, with Velina and Remielle fixed.",
    "steps": [["Phoenix", "Aria", "Promeia"], ["Alice", "Burnice"], ["Jane Doe", "Yanagi"], ["Piper"]],
    "note": "One or two sentences on why."
  }
]
```

`steps` is best first; units inside one step are tied. Names are `units.json` display names.

**Page (`tier-list.js`):**
* `renderLadders()` runs after `renderBands()` and renders each ladder: title, context line, one
  step per line joined by `>` (ties joined by `·`), then the note.
* Unit names are buttons that open that agent's note panel, reusing the existing handler.
* `#ladders` deep-links to the section and opens it.
* A console warning fires for any ladder name that isn't in `units.json`, matching `checkNotes`.

## Draft ladders

Each ladder comes from the orderings pinned in `test-rankings.mjs`, simplified so only one slot
varies, with ties collapsed where the tests split by boss. **⚠ = not pinned by a test** (taken from
tier-note prose, or inferred).

| # | Title / context | Steps (best first) | Proposed note |
|---|---|---|---|
| 1 | **Anomaly carries on Velina/Remielle teams.** The carry slot, with Velina and Remielle fixed. (TEST 90) | Phoenix · Aria · Promeia > Alice · Burnice > Jane Doe · Yanagi > Piper | "The vortex-centred teams most modern anomaly play is built on. Carries that trigger ablooms off vortexes lead; disorder-focused agents trail. Miyabi and Vivian are not on this ladder: their best teams are elsewhere." |
| 2 | **Anomaly carries on Vivian/Remielle teams.** The carry slot, with Vivian and Remielle fixed. (TEST 93) | Miyabi > Alice > Promeia > Yanagi > Jane Doe > Aria > Piper | "The disorder-centred alternative. Miyabi leads here, and agents who want disorders climb, which is why Vivian still has a home." |
| 3 | **Miyabi's anomaly partner.** The second slot in Miyabi/X/Yuzuha. (TESTs 23, 30, 81) | Nangong > Vivian > Yanagi > Burnice | "Nangong's polarity and anomaly buffs put Nangong/Miyabi/Yuzuha at the top of Miyabi's teams." |
| 4 | **Anomaly support behind Nangong.** The third slot behind Nangong and Miyabi, Alice or Promeia. (TESTs 8, 92) | Yuzuha > Sunna > Astra > Nicole · Soukaku | "Yuzuha's disorder buffs make her the default. Aria is the exception: with another Angels of Delusion member, Sunna overtakes Yuzuha." |
| 5 | **Attack supports.** The support slot on a conventional stunner + attacker team. (TESTs 60, 83) | Sunna > Astra > Nicole | "Sunna beats Astra on most attack teams: a defensive assist, more daze and more personal damage." |
| 6 | **Stunners for rupture.** The stunner slot beside Yixuan and Lucia. (TEST 107) | Dialyn > Norma > Ju Fufu > Roxy > Koleda · Qingyi > Pulchra | "Dialyn's free ultimates and Norma's sheer conversion lead. Ju Fufu outranks Roxy here because Roxy's strengths point at armorers." |
| 7 | **Stunners for fire attackers.** The stunner slot beside Evelyn on fire-weak bosses. (TESTs 7, 33, 61) | Norma > Dialyn · Ju Fufu > Lighter > Koleda > Trigger · Pulchra · Qingyi | "Norma's chain-attack focus suits Evelyn best, and fire stunners climb on fire-weak bosses." |
| 8 | **Stunners for armorers.** The stunner slot beside Claret. (TEST 71; Norma ⚠ from her 3.3 note) | Norma · Roxy > Trigger > Koleda > Lycaon > Anby | "Armorers want defense shred and Laceration buffs rather than ATK, which pushes Roxy and Trigger up." |
| 9 | **Armorer supports.** The support slot beside Claret. (TESTs 64, 65, 104; Nicole vs Rina ⚠) | Robin > Nicole > Rina > Lucy · Astra | "Armorers' crit damage is fixed and ATK earns them nothing, so DEF and shred supports win. Nicole's defensive assist puts her above Rina." |
| 10 | **Electric DPS.** Who to bring to an electric-weak boss. ⚠ (tier notes) | Claret > Cissia · Seed > SAnby > Harumasa | "Claret sets the bar on most electric-weak bosses; Cissia and Seed stay strong, and older electric attackers trail." |
| 11 | **Rupture carries.** ⚠ (tier notes) | Yixuan · Starlight Billy > Yidhari > Banyue > Komano | "Yixuan is the safer generalist; Starlight Billy is the specialist, held back by physical-resistant Wandering Hunter." |

**Intentional tier inversions.** Ladders 2, 6 and 7 put a lower-tier agent above a higher-tier one,
e.g. Jane above Aria, Ju Fufu above Roxy, and Ju Fufu above Lighter. Each ladder is
context-specific, and showing that context is the point of the feature. Each note should say why.

## Open design questions

* **Unreleased units.** Ladder 9 names Robin (3.4). Under the current-only rule, the whole ladder
  stays hidden until 3.4. Alternatives: drop Robin until release, or let a ladder hide just its
  unreleased units.
* **Ladders that differ by boss.** Several tests split by boss, e.g. Yidhari's stunners on Thrall
  vs Hunter (TEST 109), or Banyue's on Pompey vs Hunter (TEST 110). Options: one ladder per boss
  family, a "varies by boss" note, or skip them.
* **Team-level ladders.** Some tests rank whole teams, e.g. Miyabi's teams (TEST 82: NMY >
  Miyabi/Vivian/Remielle · Nangong/Miyabi/Sunna · MVY > …). The unit-only `steps` format can't
  express these.
* **Linking holds to ladders.** A hold like "Jane remains at T1.5" is best explained by a ladder.
  Should a hold note be able to link to a ladder `id`?
* **Dating.** Ladders are current-only for now. Revisit if as-of views need period ladders.
* **Keeping ladders in sync with the tests.** The ladders duplicate orderings pinned in
  `test-rankings.mjs`. Decide whether a check should flag a ladder that contradicts its source test.

## Related

* [Tier notes](../issues/resolved/tier-notes.md): the data file and the hold entries.
* [Pages: Tier List](../ux/pages.md)
