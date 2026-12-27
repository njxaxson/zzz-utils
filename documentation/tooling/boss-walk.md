# Boss Walk

A boss walk is a slow, one-boss-at-a-time review of each boss's top teams, done with the owner
before a release or after a round of engine changes. The engine's tests pin individual rules and
ladders. The walk is where someone who plays the game looks at whole boards and says "that's wrong".

**The owner judges; you present.** Your job is to put each board in front of the owner clearly, point
at what changed or looks odd, and record the verdict. The walk is an observation pass, not a tuning
session. Don't fix anything mid-walk unless the owner asks for it.

## When to walk

* Before a release, once the engine work for it has settled.
* After a round of changes that moved scores across the corpus, such as a calibration change, an
  element or shill rework, or a new unit's kit.
* A re-walk can cover only the boards that moved. Say which changes landed since the last walk, so
  the owner knows what to look for.

## The tool

```bash
node top-teams.mjs boss <id> [profiles=14] [variants=3]    # one board
node top-teams.mjs tiercheck [K=20]                        # units below T1.5 in each top K
```

* **Calibration.** Default is every unit, available or not, under the **preview** calibration. That
  shows upcoming units, such as the next phase's limited, so flag them as unreleased when they appear.
  `--released` restricts the board to available units and uses the released calibration.
* **Header.** It prints the boss's weaknesses, resistances, `shill` map, assists, favored units,
  availability and extras (control, chain parry, freezable, debuffs, `shillIntensity`, anomaly state).
* **Rows.** Each row is the best team of one **profile** (see below), with its overall rank among all
  viable teams, its calibrated score, its rating, its archetype and how many variants the profile has.
  The line under it lists the best few fillers.

### What a profile is [WALK-01]

Two teams with the same damage dealers are the same strategy with different supports. The walk
compares strategies, so the board collapses each strategy to its best team.

* **Damage dealers** are units tagged `attack`, `anomaly`, `rupture` or `armorer`. The profile is
  named after them, e.g. `Phoenix + Remielle + Velina` or `Sunbringer`.
* **Fillers** are everything else: stunners, supports and defense units. The best fillers are shown
  under the row.
* **Orphie is a filler.** She is tagged `attack`, but in practice she is a support, so she never makes
  a profile.
* **Full AoD is its own profile.** Aria/Nangong/Sunna, all three from the Angels of Delusion faction,
  has whole-team synergies. Don't fold it into other Aria or Nangong teams.
* **Pyrois + double stun is its own profile**, whichever two stunners are used. It takes precedence over
  Norma + Roxy, because Pyrois is still the main DPS.
* **Norma + Roxy is its own profile.** A team with both is a Norma/Roxy result: the two Season 3
  sub-DPS stunners carry it. The third unit is shown as their filler, so Hugo beside them doesn't
  read as a Hugo result. The carry's own row shows its best line without the pair.
* **Some cores have named partners plus an "others" bucket.** A named partner makes a distinct
  strategy. Every other partner is the same strategy, collapsed into one row:
  * **Seed**: `Seed + Cissia`, `Seed + Orphie`, and `Seed + others` (Harumasa, Nekomata, Severian,
    anyone else). Cissia takes precedence if both are present.
  * **Remielle + Velina**: `Phoenix + Remielle + Velina`, `Aria + Remielle + Velina`,
    `Promeia + Remielle + Velina`, and `Remielle + Velina + others` (Jane Doe, Burnice, Grace, Alice,
    Piper, anyone else). The "others" row shows its third member as the filler.

## The premise to hold the board against

Top teams should come from tiers 0–1.5. Run `tiercheck` once at the start. A lower-tier unit in a top
twenty is a flag in itself.

## The order

One boss per turn, in release order:

> butcher, ucc, marionettes, pompey, typhon, bringer, priest, fiend, defiler, hunter, thrall,
> nightmare, vesper (Discordant Solo), sweeper, horizon, girta, aberrant, kusa, revenant,
> truvia (Blasphemer), knot

New bosses go at the end. A new boss gets a full board on its first walk even if nothing else moved.

## One turn

1. **Acknowledge** the owner's verdict on the previous boss, then log it (see below).
2. **Run** `node top-teams.mjs boss <id> 14 3`. Widen to 16 when the board's interesting units sit
   lower.
3. **Header.** The boss's full name, then its mechanics in plain words: weaknesses, resistances,
   shill ratings, assists, favored units, control, chain parry.
4. **The table**, exactly these columns:

   ```
   | # | Rank | Score | Rating | Profile | Best fillers | Previous walk |
   ```

   * `Rank` is the overall rank (`#12`).
   * `Best fillers` is the top filler set only.
   * `Previous walk` is the score, and rank or rating, the last walk recorded for that profile, or `—`.
     Past walks saved only the flagged numbers, so most cells are `—`. Say so in a line when that's the case.
5. **"What moved, and what might catch your eye."** Three to six bullets, most important first:
   * Every prior flag the owner raised on this boss, and whether it's fixed, improved, unchanged or
     worse, with numbers.
   * What changed since the last walk, and which engine change caused it (name the tag).
   * Anything that would surprise a player: a lower-tier unit high up, a favored unit missing, a
     double-carry team over its solo, an off-element team rated surprisingly high or low.
   * Absences that are correct, briefly: disqualified by a `−2` shill, or by a resisted element.
   * Ladders the tests pin on this boss, and whether they hold and by how much.
6. **Ask for the verdict** on this boss, and stop. Don't run the next board in the same turn.

## Reading the board

* **Scores are calibrated.** Each archetype's raw score is scaled so its own top-10 mean lands on its
  target: 400 by default, anomaly 420 and armorer 405 for power creep by recency
  ([calibration](../engine/calibration.md), [CAL-05]). So "anomaly should be far above attack here" is
  partly a calibration question (the targets), not only a team question.
* **Comparing with an older walk.** If calibration or the engine changed between walks, old scores
  are on a different scale. Compare ranks and bands, not points.
* **The owner judges ranks and bands, not points.** A band is the rank band, `max(5, 0.02 × score)`
  ([BUCK-01](../bucketing/deadly-assault.md)). Two teams inside one band are a tie. Speak in bands
  when comparing.
* **Ratings** come from `getStrengthRating` in `app/public/lib/common/strength-rating.js`
  (Excellent, Great, Good, OK and so on). Quote the label the tool prints; don't restate the cut-offs
  from memory, because they move with calibration.
* **"X beats Y"** means the carry's real best team on that boss, of at least Good, not a matched pair
  of teams.
* **Pronouns.** Read the unit's `gender` field in `units.json` before using one.

## Handling the verdict

The owner's answer is one of these:

* **Approved.** Log it in one line with the key numbers and move on.
* **Good enough for release, but wrong.** Log it, then file an issue in `documentation/issues/open/`
  following the [issues README](../issues/README.md). The slug names the concrete case (a unit, a boss),
  not a mechanism. Use the owner's priority. If they name none, pick one and tell them which. Add a
  row to the `## Open` table in [STATUS](../STATUS.md).
* **Part of an existing issue.** Add the new board to that issue rather than opening a second one.
* **Fix now.** Only then do engine work. It follows the normal loop: prediction, dump and delta, six
  suites, calibration ([measuring a change](measuring-a-change.md),
  [verification loop](verification-loop.md)). Afterwards, re-show the boards it moved.

Ground rules:
* Don't re-litigate [adjudications](../notes/adjudications.md).
* An issue the owner deferred stays deferred until they say otherwise.

## The walk log

Walk notes live in `matchups/top-teams-review.md`. It is gitignored, scratch for the owner and you.
Each walk gets a dated section:

```markdown
## Final walk (pre-3.4 release, YYYY-MM-DD)

* **Butcher:** approved. Miyabi 398.5 #1, Full AoD 394.3 #3 (second-walk flag closed by [AOD-01]).
* **Pompey:** good enough for release. Sunbringer 31 over Phoenix; owner: Phoenix should lead (SCORE-165).
```

End the section with the overall verdict and the list of issues filed. Then update the walk item in
STATUS's "Before the release" list.

## Code notes

### [WALK-01] Profiles collapse supports, not strategies

A profile is the set of damage dealers, because supports and stunners are swappable and the walk is
about which strategies the engine prefers. The special cases come from the owner, each because
the general rule grouped the wrong teams:

* **Orphie** is tagged attack but plays as a support.
* **Full AoD** earns synergies that no other Aria or Nangong team gets.
* **Pyrois + double stun** (owner ruling): Pyrois is the main DPS of a double-stun team, Norma/Roxy included.
* **Norma + Roxy** (owner ruling): Hugo reaches Excellent on Revenant mostly on the strength of
  them, the same concept as "Hugo in a vacuum" in the adjudications. Profiling by the carry alone
  reads that as the carry's result.
* **Named partners plus "others".** Seed (Cissia, Orphie, others) and the Remielle/Velina core
  (Phoenix, Aria, Promeia, others) have a few partners that make genuinely different strategies.
  Every other partner is interchangeable, so listing each separately would bury the real
  alternatives.
