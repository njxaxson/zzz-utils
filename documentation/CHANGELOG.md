# Changelog

What shipped, newest first. This file is history — nothing here is a statement about the
current state of the engine. For that, see [STATUS.md](STATUS.md).

**`?preview=true` works on every roster page**, 2026-10-29. Only Tier List accepted it. Now Deadly Assault, Agent Teams, Pull Recommendations, Team Builder, Team Recommendations, Favorites and Character Summary do too, through one module, `lib/common/preview.js`. See [preview mode](ux/pages.md#preview-mode).

* **Unreleased content:** `available: false` units and bosses are shown and selectable. The roster loads `calibration.preview.json`, so scores use the preview anchors. Before this, the web app never read that file.
* **Share off:** the roster and Favorites Share buttons are hidden. Incoming share links still open.
* **Storage read-only:** saved state loads, nothing is written back. Favorites stars are disabled, and the Favorites page hides Add a team, Add all and Share.
* **Header links** keep `?preview=true` between pages.
* **Not done:** no engine or data change, so no score moved and no suite was affected. `calibration.json` and `calibration.preview.json` were both already stale at HEAD and were not regenerated, so preview scores may look off until they are.

**Roxy/Sunbringer/Robin is Sunbringer's best team (SCORE-148)**, 2026-10-29. Claret/Sunbringer/Robin
topped every Sunbringer ladder. On Kusarikku it led 625.5 to 504.9, because the second armorer was
paid as a full carry, collected a second Maim from the same pool, and the pair counted as a
conventional team without a stunner. Owner ruling: Sunbringer's kit outclasses Claret as her
partner, even with Kusarikku's favored bonus for Claret. Scoped to fire-weak bosses and the neutral
boss.

* **[ARM-04]** The secondary armorer (Claret beside Sunbringer) takes teammates' pay at the sub-DPS share.
* **[ARM-05]** One Gash pool, one Maim: the secondary armorer adds none.
* **[ARM-06]** Two armorers + support with no stunner is a no-stunner tier, factor 0.85.
* **Rejected:** weighting stunners above armorers as Gash builders (owner: definitively incorrect).
* **Rankings:** the preview dump moved 134 rows, all containing Claret and Sunbringer, all down, with 0 exceptions. The released dump moved nothing. On Kusarikku: Roxy/Sunbringer/Robin 504.9 > Claret/Sunbringer/Robin 493.9 > Roxy/Claret/Sunbringer 467.6.
* **Calibration:** the released file changed only its fingerprint and timestamp. In the preview file, attack's anchor fell from 532.7 to 523.7, and armorer teams in its top 10 fell from 5 to 2. Certification passes.
* **Tests:** new mechanics TEST 54. Rankings TEST 103 gained the best-team and Kusarikku-order parts, and its Truvia part now ranks by calibrated score.

**Phoenix stops reading High beside Burnice/Velina/Remielle**, 2026-10-29. Owner: that roster already has fire-anomaly coverage. Two defects, both in coverage rather than in Phoenix:

* **[GAP-07]** Burnice's sub-DPS role is `notPresent: velina`, but coverage judged owned units with no team, so Burnice beside an owned Velina read as a sub-DPS. The roster had "no anomaly carry" (`dps-anomaly` 100) and "no fire carry" (`element-fire` 60). Owned units with a conditional sub-DPS role are now judged against the roster's legal teams.
* **[GAP-08]** Miyabi's titled-T0 Depth bypass (70) lifted every anomaly carry candidate with her, and Ye Shunguang's did the same for attack. The bypass now lists titled T0s only. Others join only through the normal gate, at 30.
* **Measured:** 600 seeded random rosters, before vs after. 3,545 unit verdicts moved, 3,513 down and 32 up, with 0 exceptions to the prediction "Velina + Burnice/Grace owned, or the old bypass fired". The 32 ups are card-position effects [PULL-05]. Scores did not move, because this is pull-engine only.
* **[GAP-09]** Owner follow-up: a promoted carry stands in only for candidates whose assist is no better than its own, and defensive beats evasive. Burnice still covers Phoenix. Grace (evasive) no longer covers Yanagi or other defensive anomaly carries. The coverage gaps (DPS, element, Depth) are detected per assist view, with an `:evasive` gap twin when the views read differently. Measured: 0 movers on 600 random rosters. On 300 rosters that all own Grace and Velina, 81 moved, all up, all non-evasive, 0 exceptions.
* **Tests:** new recommendations TEST 55, with part (d) for the assist gate. Every existing test passes unchanged.

**The partner ladder is data (PULL-009)**, 2026-10-29. `scaling.codependent` was three things: `true`, Phoenix's drop-one spec, and a Remielle ladder hand-coded in `pull-engine.js` and inferred from her ATK buff. It is now one 0–3 scale, read by the pull engine as a priority ceiling: `0` never recommends, `1`–`3` cap at Low/Medium/High, and a `{ cases }` spec takes the level of the best legal team. A spec with a `countTag` clause gets the team card, so its level is the verdict. [CODEP-04] [PULL-01]

* **Data:** Remielle's table became her spec, using the new `minRank` and `othersReact` predicates [PRED-04]. Phoenix moved to the owner's 3/2/1/0 table, so she is no longer recommended without Velina or Remielle. SAnby and Ye Shunguang moved from `true` to `3`.
* **Pull engine:** a new deduced check, so a damage-class buff needs a consumer on some legal team. SAnby drops one rank without an aftershock dealer [CODEP-05]. The ladder helpers (`getPartnerLadder`, `ladderCountTag`, `LADDER_*`) are deleted. Parity with the old ladder, checked on all 4,096 subsets of the other anomaly agents: 0 verdict, flag or pair changes. One note changed: with Piper + Velina, Remielle's note now names the S-rank partners that would make her High.
* **Rankings:** 0 of 167,420 rows moved. Calibration regenerated, with only the fingerprint and timestamp changed. Certification passes.
* **Tests:** new mechanics TEST 53 and recommendations TEST 54. Recommendations TEST 53 was rewritten in place for Phoenix's new table and now compares absolute verdicts.

**Limited units sit out the defensive-assist rotation (SCORE-147)**, 2026-10-29. `getEffectiveAssists` lowered the requirement by one per `rotations: "limited"` unit, while L1 still counted those units. A sat-out defensive unit (Remielle, Robin) was therefore subtracted *and* counted. The new team-level `getDefensiveAssistRotation` builds the rotation once. The requirement is `min(R, rotation)`, because the chain cycles through every rotation member (owner ruling). The count is the defensive units in that rotation. [DEFA-01]

* **Rankings:** prediction "every mover contains Remielle, Robin or Astra" held with 0 exceptions. 482 rows became non-viable: Remielle teams on Typhon and 2-assist bosses, and Astra teams on 2-assist bosses with an evasive partner. 113 more Remielle rows on Typhon lost some or all of the extra-assist bonus (−0.5 to −3.0, `l3` only). Nothing moved up. Calibration regenerated: counts only, no anchor moved. Certification passes.
* **Tests:** new mechanics TEST 52. Mechanics TEST 37's 2-of-4 lenient line dropped, because a demand caps at the rotation size. Rankings TEST 90's Grace rung retired (owner ruling) and her disqualification pinned instead.

**Tier moves and tier notes**, 2026-10-25. Five owner tier changes: Norma 0.5 → 0, Trigger 0.5 → 1, Nicole 1 → 0.5, Seed and Cissia 0.5 → 1 (see the adjudication of the same date).

* **Rankings:** the raw score dump moved 22,250 rows against the prediction "every mover contains Norma, Trigger, Nicole, Seed or Cissia", with 0 exceptions. Calibration regenerated; only the rupture anchor moved (557.2 → 558.0). Certification passes.
* **Pull engine:** each banner T0 now gets its own *Top-Tier Banner Agent* entry instead of sharing one, so two banner T0s are no longer treated as alternatives [PULL-06]. On the TEST 51 roster, Velina and Norma are now the two Highs.
* **Tests updated in place:** rankings TEST 7 (Koleda > Trigger > Ju Fufu on Neutral) and TEST 71 (Roxy leads on UCC too), recommendations TEST 51 (Highs are Velina and Norma).
* **Tier list page:** new `data/tier-notes.json` holds band definitions and a summary, detail and tier history per agent. Cards open a note panel (a popover on desktop, a bottom sheet on phones), tier labels open the band definition, recently moved agents get ↑ / ↓ / NEW badges, and Recent Changes is built from the histories. See [tier notes](features/tier-notes.md).

**Hugo stops outranking Sigrid**, 2026-10-22. Hugo's best team beat Sigrid's on 8 bosses,
Yidhari's on 3 and Miyabi's on Horizon. Owner ruling: among ice DPS he beats only Ellen, and his
best team still rates Good on Marionettes, Thrall and Revenant. His data was right; three credits
were not:

* **Recovery counted totalize twice** (`burst + totalize × 2`, and burst already holds totalize):
  31.9 into Hugo per stunner, now 7.9. Totalize-qty `5 → 4.2`, fitted to the two rulings above.
  Removing it outright left Marionettes at 271.6. [COMP-02]
* **Koleda's chain buff paid Norma as a carry** (34.8, from Norma's `chain: 3`), which made
  `Koleda/Norma/Hugo` Hugo's best team over `Norma/Roxy/Hugo`. A sub-DPS stunner now takes it at
  the 0.6 sub-DPS share (20.9). [BUFF-11]
* **Revenant's crit weakness paid both stunners in full.** A second stunner shares the field time
  the first covers, so it gets 15% (Roxy +9 → +1). [WEAK-02]

The recovery fix moved 3,235 rows, every one containing Hugo or Pyrois, all down, `l4` only. The
rest moved 7,947 rows against a three-part prediction with 0 exceptions: 7,622 Hugo/Pyrois rows,
313 Koleda + Norma/Roxy rows (down, `l4` only) and 12 Revenant Norma + Roxy rows (down, `l3`
only). Hugo's best is now Marionettes 292.0, Thrall 316.7 and Revenant 317.6, all Good. Sigrid's
smallest lead over him is 14.8 (Fiend, where Norma is resisted) and 17.5 elsewhere; Hugo's
smallest lead over Ellen is 23.0. Added mechanics TEST 48, falloff parts to TEST 47, and
rankings TESTs 101 (ice ordering on every boss) and 102 (Good floor, Roxy over Koleda).

**Infernal Revenant gets its mechanics**, 2026-10-22. It played as a generic wind/ice boss, so
anomaly took the top of the ladder on raw ceiling. Two new boss mechanics, neither naming
Revenant:

* `weak: ["cd"]` [WEAK-02]: every damage dealer earns `critDamageExposure × CD_WEAK_PER_UNIT`
  (30). Exposure is 1.0 for attack and rupture, `scaling.cd / 2` for a declarer (Miyabi 1.5), 0.3
  for anomaly, 0 for armorers, 0.5 for a stunner, plus 0.25 per point of active self crit damage
  (Severian), all × 0.6 on a sub-DPS.
* `debuffs.buildup: 6` [WEAK-03]: each native anomaly carry pays `shortfall × 16`, where shortfall
  is the debuff less its teammates' buildup buffs. Every `utility["anomaly:*"]` surplus is cut by
  `1 − shortfall / debuff`. The spec's gate would have charged Nangong as an activated anomaly
  DPS, costing NMY 48 against the owner ruling that it pays nothing, so the native tag is required.

3,528 Revenant rows moved and no other boss (released corpus). 163 crossed zero. Every
`l4` mover contains Roxy and moved down. Three Roxy rows also moved `l2`/teamwork, all down,
because Roxy's cut wind procs left Vivian or Pyrois without a reaction. NMY 370.3 → 404.2
(#2 → #1); `Norma/Yidhari/Lucia` #12 → #2; `Norma/Roxy/Hugo` #14 → #3; `Promeia/Remielle/Velina`
#1 → #15; `Miyabi/Vivian/Yuzuha` 348.5 → 319.2. With preview units, `Roxy/Severian/Sunna` is #4
at 363.9. The anomaly calibration anchor moved 629 → 630.5 because NMY entered its top 10, which
shifts every anomaly score by −0.24% on every boss. The other anchors are unchanged.

The Sigrid rung was not met by this change alone: `Norma/Sigrid/Sunna` (345.9) trailed
`Norma/Roxy/Hugo` (367.3). That was Hugo's overcredit, fixed in [COMP-02] above. Added mechanics
TESTs 46–47 and rankings TEST 100. Alice's polarity surplus is
knowingly cut too (deferred ENG-012).

**A plain attacker doing the conventional job is credited by tier**, 2026-10-21. Severian ranked
below Evelyn because L4 pays a carry only when a teammate feeds a declared need, and he declares
none. On Butcher Norma paid Evelyn 71.4 and him 22.2. The new L4 term [COMP-01] pays an attacker
in proportion to its tier under four conditions:

* the team is one attacker + stunner + support;
* neither teammate `avoid`s the carry, so Lucia doesn't qualify the team but Lucy does;
* the kit declares no `scaling`, has no team-scoped conditional `damage` and no totalize;
* its `join` does not mandate a second carry.

The dial is the new `MULT.CONVENTIONAL_FIT: 1.0`. Seed, Cissia, Pyrois and Hugo are out.
4,532 rows moved (preview corpus), all up, `l4raw+l4` only, 0 exceptions against "every mover
contains Severian, Nekomata, Soldier 11, Ellen or Zhu Yuan". Severian's best team now beats
Evelyn's on 11 of 14 bosses (was 3) and Sigrid's on 7 of 12 (was 2). `Norma/Severian/Sunna`
308.0 → 337.7 raw on Butcher, against Evelyn's 333.8. `Lighter/Severian/Astra` still trails Evelyn's, correctly: Severian can't use Lighter's buffs and wants Sunna more than Astra.
Calibration anchors are unchanged. Added mechanics TEST 45 and rankings TEST 99. Resolved
"Severian ranks below Evelyn for wanting nothing".

**Phoenix's and Jane's anomaly crit stops posing as proc damage**, 2026-10-21. Both buffs are now
`buffs["anomaly-crit"]` (Phoenix) and `buffs["anomaly-crit:physical"]` (Jane) ([BUFF-10]). A crit
lands only on covered anomaly damage, including Remielle's luminize on a covered morph (the one
exception to [LUM-02], new dial `MULT.ANOMALY_CRIT_LUMINIZE: 1.0`). Disorders cut it by proc
persistence; a vortex keeps the proc, so the vortex payout is unchanged. Phoenix declares
`scaling.buffs: 3` and Jane `scaling.buffs: 1`, so a crit that lands on nobody is charged. Jane
drops to T1.5. Owner re-ruled rankings TEST 93 to Yanagi > Aria > Jane Doe beside Vivian.
Recommendations TEST 50's fixture swapped Jane for Alice: two T1.5 carries now read as
outclassed, a different gap. Character summary shows "Anomaly Crit" / "Physical Anomaly Crit",
where neither buff rendered before. 3,514 rows moved (preview corpus), every one containing Jane
Doe or Phoenix, 0 exceptions; 3,387 down, 123 up. `Phoenix/Remielle/Velina` 570.0 → 574.6 on
Girtablullu. The largest falls are Phoenix with an uncovered support, e.g. `Phoenix/Velina/Yuzuha`
−33.8 on Pompey. Calibration anchors unchanged. Added mechanics TEST 44. Resolved SCORE-146.

**Phoenix's codependency reaches the pull engine**, 2026-10-18. Her `scaling.codependent: true`
was inert there: her only scaling key is a foundational stat and she has no conditional buff, so
no dependency check fired and owning Velina or Remielle changed nothing. `scaling.codependent` may
now be a `{ cases }` spec, resolved against the best legal team the roster can field ([CODEP-03]).
Phoenix declares `hasUnit` `anomaly:wind` or `anomaly:lumen`. Owner's ruling: either partner is no
penalty; neither is one rank down with a "Reaches full potential with Remielle or Velina" note,
never removal. Pull engine only: the scorer reads both forms as `true` and already prices the
dependence mechanically. 0 corpus rows moved; calibration anchors unchanged. Added
recommendations TEST 53. Opened SCORE-146 (Phoenix's and Jane's anomaly crit is priced as proc
damage, post-release). PULL-009 reopened at high, with the four gaps between the declared form and
Remielle's ladder recorded.

**An idle pseudo-role is a cohesion ceiling, not a discount; archetype declarations take
element qualifiers**, 2026-10-15. `Nangong/Pyrois/Sunna` read cohesion 0.65 on Vesper (323.3),
about 65 below `Dialyn/Pyrois/Sunna`. Nangong's utilisation was 1.00 as a stunner; a pseudo-role
alignment discount then cut it by 35% because her buildup buff missed. That rule is gone. A
non-DPS unit whose DPS pseudo-role is idle is now capped at 0.85, only when the primary carry is
**neutral** for it — intended needs no cap, and avoided is already charged −40 ([TWM-03]). Nangong
declares `intended: ["anomaly"]`. Declarations can be narrowed by the carry's element or variant
(`rupture:!ice`, `anomaly:ice:!frost`), read through one matcher by the scorer and the pull
engine ([ARCH-06]); Soukaku now avoids `rupture:!ice`, so she is a capped backfill for Yidhari
and still the wrong tool elsewhere. `--debug` prints every cohesion term with its reason
(`trace.cohesionTerms`). 605 rows moved, all containing Nangong or Soukaku, 0 exceptions; 20
went down, all Soukaku + Yidhari, worst −6.1. Calibration anchors unchanged. Vesper: NPS
323.3 → 395.1. Added mechanics TEST 43 and rankings TEST 98. Resolved SCORE-143; opened SCORE-144
(neutral and avoided charged in different currencies) and SCORE-145 (Zhao's rupture avoid).

**A team with no on-field carry is not CONVENTIONAL**, 2026-10-13. `Nangong/Vivian/Sunna` ranked
#3 on Vesper (324.3), ahead of teams with a real carry. Vivian is off-field and Nangong is a
stunner, but the classifier read Vivian as an anomaly hypercarry. A CONVENTIONAL team none of
whose carries is on-field now drops to ×0.85. A totalize ≥ 2 carry (Hugo) counts as a primary
off-field ([PIPE-04]). 575 rows moved, all downward, structure+teamwork only, zero prediction
exceptions; calibration anchors unchanged. Vesper: NVS 324.3 → 275.7, NVY 304.2 → 258.6. Added
mechanics TEST 42 and rankings TEST 97. Also opened SCORE-143 for `Nangong/Pyrois/Sunna`, which
is underscored on the same boss.

**Roxy and Norma count as sub-DPS; Grace no longer holds the anomaly sub-DPS slot shut**,
2026-10-12. An attack roster owning Roxy or Norma used to read "no attack sub-DPS"; they now back
the archetypes they join ([GAP-05]). Grace T1.5 beside Aria, Jane Doe and Yanagi now leaves the
sub-DPS gap open on Velina, at score 25 ([GAP-06]); Yanagi beside Miyabi gets the same low-priority
upgrade gap, and TEST 2 now expects it. Pull engine only; no score moved.

**Rankings TEST 94 asserts the median AoD gap**, 2026-10-12. The frost-weakness fix
([WEAK-01]) lifted Nangong/Miyabi/Yuzuha by 110.7 on Sacrifice Bringer — intended, Bringer is
built for Miyabi — and that one reference dragged AoD's mean gap from −22.2 to −30.1, past the
−25 floor. AoD itself did not move on any boss. The test went red in that commit while its
STATUS still read green. It now asserts the median (−19.0 before and after), which a single
home-turf boss cannot move; the band and `CONJUNCTIVE_SYNERGY_BONUS` are unchanged. Test-only.

**Recommendations tests renumbered 1–51**, 2026-10-12. The suite ran 51 tests numbered 0–53, with
19, 37 and 39 retired, so its count never matched its last number. Tests are now sequential:
0–18 became 1–19, 20–36 kept their numbers, and 38–53 became 37–51. References in the docs were
updated; older CHANGELOG entries below still cite the numbers of their day.

**Pull engine: a priority budget**, 2026-10-12. A roster that needs a lot came back as a wall of
High — six High cards and every banner tile but one on a narrow anomaly roster. Every entry is
now ranked greedily the way a player picks pulls (banner T0 first, branch out of a narrow
archetype, cover something not yet covered, pullable now), and at most **2** keep High and **4**
keep Medium [PULL-08]. On that roster the Highs are Velina and Roxy; Norma, who doesn't activate
Claret, sits below Roxy; Anomaly Depth drops to Low. Measured on seven rosters: nothing rose,
the owner's own roster is unchanged, and every over-budget roster now reads 2 High / at most 4
Medium. `absoluteVerdicts` keeps each unit's own verdict for the owner's per-unit rulings; TEST 9
now expects exactly 2 High on an empty roster.

**Pull engine: banner T0s, join-aware coverage, the narrow-roster rating**, 2026-10-11. On a
player's anomaly roster (Aria, Jane Doe, Yanagi, Grace, Remielle, Nangong, Yuzuha, plus a lone
Claret), Velina's banner tile read **No** and the roster rated **Well-Rounded**. Velina was in no
gap at all: Remielle (lumen) held the anomaly sub-DPS slot shut, Grace held the partner check
shut, and Wind listed only Severian. And the rating counted the anomaly-only Yuzuha and Nangong
as Elite support and stun for every team type. Pull engine only; no scorer or data change, and
calibration is untouched.

* A limited T0 on the current or upcoming banners is **High** unless codependency, the partner
  ladder, or a lack of any team to field it says otherwise [PULL-06]. Off-banner T0s get nothing.
* One verdict per candidate, `unitVerdicts`, feeds both cards and banner tiles [PULL-05].
* Who can play together is decided by legal teams, honouring `archetypes.avoid` [PULL-07]. The
  stunner gaps now respect join locks ("Your limited stunner Nangong can't join your attack or
  armorer teams"); Sunna counts for anomaly when Nangong brings her in; Nangong no longer pairs
  with Sigrid, Evelyn or Hugo in mechanical synergy.
* Remielle no longer holds the anomaly sub-DPS slot [GAP-02] and no longer appears as an
  "Anomaly Depth" carry [GAP-03]. Her verdict is the owner's triple-anomaly table, on or off a
  banner [PULL-01].
* The rating judges support and stun per team type, and a roster with premium stun and support
  for only one team type reads e.g. **Partial Coverage · Narrow: Anomaly** [GAP-04].

Measured across seven rosters before and after: Velina rises to High everywhere she is
unowned; the only rating tiers that moved are the two narrow anomaly rosters; every other
mover traces to a removed Depth card or a dropped illegal synergy pair.

**Variant weaknesses wired through every layer; a full variant match pays a premium**, 2026-10-08.
`[WEAK-01]` had only reached the L3 DPS bonus. The L4 element modifier, the L3 stunner and defense
bonuses, and the L2 reaction-disabled exemption still compared weaknesses by exact name. Sacrifice
Bringer's `ice:frost` therefore matched nobody, and Miyabi was charged off-element (×0.85) in L4 on
the boss built for her.

Owner ruling: a full variant match gets L4 ×1.30, a plain match (including plain ice on Bringer)
×1.15, no match ×0.85. The L3 DPS bonus gains a ×2.25 variant premium. A dead `reactionDisabled`
clause in the L3 DPS bonus, reachable only through the bug, is removed.

Measured with `score-delta`, two predictions with zero exceptions:
* Step 1: 1,894 Bringer rows, all with an ice unit, all up, 13 newly viable.
* Step 2: 187 rows, all Miyabi on Bringer, all up.

Miyabi/Astra/Yuzuha on Bringer goes from 416.1 (OK) to 464.7 (**Good**, 295.7 calibrated).
Every calibration anchor is unchanged. New: mechanics TEST 41, rankings TEST 96.

**Grouped header menu**, 2026-10-08. Ten flat links no longer fit once Favorites arrived. Gacha Simulator, Deadly Assault Matchups, Pull Recommendations, Agent Teams and Tier List stay in the bar; Team Recommendations, Team Builder, Character Summary, Favorites and Disc Calculator move under one **More** dropdown. Dropdowns open on hover, click or keyboard; the phone hamburger shows one flat list.

**Favorite teams**, 2026-10-08. A ☆ on every team card (Team Builder, Team Recommendations, Deadly
Assault results, Agent Teams results, and beside the Agent Teams focus slots once three agents are
chosen) saves the trio to a **Favorites** page, up to 12, in this browser. A favorite opens in Agent
Teams, fills a Deadly Assault plan slot or the Agent Teams focus bar from a new **Favorite teams** strip
in the shared agent picker, and shares as a `favorites.html?teams=` link that opens read-only with
**Add all**. No engine, data or calibration change. See [ux/favorites](ux/favorites.md).

**Agent Teams offers unowned agents**, 2026-10-08. The picker's popup now lists agents the player
does not own (grey ring, with an **Unowned** filter), so any agent can be a focus or teammate;
the flag can still switch it off. Faded agents are computed for unowned candidates too, with a
direct team-legality check (`canFormTeam`) that agrees with the team builder.

**Custom Deadly Assault matchup**, 2026-10-08. The Deadly Assault page gains an optional
**Plan your own matchup** section: pin one or two agents to a boss and the page completes the team
from your roster; fix all three and it scores exactly that team; leave a boss empty and it chooses.
Agents you do not own can be planned around (only where you pinned them). Plans persist, share via
a new `plan=` link parameter (old links are unaffected), and results look exactly as before. The
solver takes `pinsByBoss`, scores only the teams a pin allows (a fixed boss scores one), and with
no pins runs byte-identically to before. The agent picker was extracted from Agent Teams into a
shared component (`agent-picker.js`) and now caps the popup at 18 icons. A new **Abysmal** band
marks a pinned team nothing can score. "Show me more creative options" is hidden while a plan is
in use, since a plan is the player's own creativity and DPS bucketing over many pins is confusing. See [bucketing/deadly-assault](bucketing/deadly-assault.md#custom-plans-pins).

**Lenient mode no longer disqualifies where the game does not**, 2026-10-08. Four strict-mode
disqualifications become costs in lenient mode only: a stunner-less team on a stun-shill boss
(-8, [LEN-01](engine/element-resistance.md)), one defensive assist short (free,
[LEN-02](engine/element-resistance.md)), and a resisted or anti-typed DPS (-40 each,
[LEN-03](engine/element-resistance.md)). A lenient result is also never labelled better than **OK**
([LEN-04](engine/element-resistance.md)), on every page that shows a label. Strict scoring and every
calibration anchor are unchanged (regeneration moved only the fingerprint); the new rules matter to limited rosters and to pinned
teams on the Deadly Assault page.

**Results display unified across five pages**, 2026-09-30. Team Builder, Team Recommendations,
Deadly Assault Matchups, Agent Teams and Pull Recommendations now share one card: a coloured
accent (strength band, pull priority or element) and a darker panel of square portrait tiles.
Mobile no longer shows pill-style unit bars; every unit is a tile. Deadly Assault rows read boss,
strength, team, with a cropped boss banner on phones so all three bosses fit one screen. The
shared CSS is the `.result-card` section of `style.css`; conventions and the rejected
alternatives are in [ux/](ux/README.md). Display only: no engine, data or scoring change.

**Agent Teams page**, 2026-09-29. `agent-detail.html` takes a focus agent, plus up to two
optional teammates (via `?agents=a,b,c`, which is also linked from each Character Summary name and Tier List card).
Find Teams lists up to **5** roster teams containing them. A team earns a boss tile by placing in
the **top 3 among those teams** for that boss and reaching at least **Good**. Tiles are ordered by
band, then shill match (a boss that shills the team's carry archetype comes first), then score.
Comparisons stay within one boss ([reading scores](engine/reading-scores.md)). If nothing reaches
Good, it shows the best available instead. No engine or data change.

The browser pipeline that turns a roster into teams and scores them, which used to be copied into
three pages, now lives in `lib/common/team-pool.js`, and the unit card lives in
`lib/common/team-card.js`. Team Builder, Team Recommendations and Deadly Assault render
**byte-identical** results before and after the move.

**Severian's wind passive: a buff can target its own unit**, 2026-09-27. Severian's beta kit gives
*himself* +30% crit damage whenever another teammate is wind — no proc needed, just the element.
The engine had no way to say that: a buff always went to teammates, and a conditional stat or
scaling value read as 0. A buff spec can now carry `target: "self"`:

```json
"cd": { "target": "self", "cases": [ { "when": { "countTag": "wind", "minCount": 2 }, "value": 2 }, { "value": 0 } ] }
```

It pays its owner exactly what the same buff from a teammate would, reaches nobody else, and costs
nothing when it does not fire. Only native wind counts; a lumen unit morphed into wind does not.
The pull engine credits it to the teammate who switches it on, so Roxy's fit for Severian rises
and Dialyn's and Norma's do not. The character summary does not list it; the unit's description is
where a human notes it. See [BUFF-09](data-model/buffs-and-debuffs.md) and
[PULL-04](recommendations/mechanics-fit-score.md).

Priced faithfully as a `cd: 2`, by owner decision. That is small, and the ladder shows it (raw
score, Severian's stunner):

| Boss | Norma / Sunna | Roxy / Sunna, before → after | Norma / Astra | Roxy / Astra, before → after |
|----|----|----|----|----|
| Neutral | 343.2 | 329.9 → 332.7 | 339.9 | 326.4 → 329.2 |
| Thrall (wind-weak) | 387.4 | 389.1 → 392.3 | 381.8 | 383.3 → 386.5 |
| Scorched (wind-weak) | 347.4 | 381.1 → 384.3 | 373.8 | 375.3 → 378.5 |
| Typhon, Discordant (wind-weak) | not viable | 378.1 → 381.3, 427.1 → 430.3 | not viable | 375.3 → 378.5 |

The owner-stated target is Roxy over Norma on wind-weak bosses — it holds, now by about 5 on
Thrall instead of 1.5, and rankings TEST 95 pins it — and Roxy comparable to Norma on neutral. **The
neutral half is not met.** Norma still leads by about 10.5, and by owner decision that is not
tracked as an issue. Dialyn is out of reach for any crit buff: her free ultimates alone pay Severian
29.3.

Proved in two steps. The context split and the shared crit-buff pricing, with no data change, left
the `score-dump.mjs` corpus **byte-identical** across all 161,040 rows. Severian's data then moved
**614 rows, every one up, L4 only, zero exceptions**. Those are exactly the viable teams holding
Severian beside Roxy or Velina: 614 of 614 moved. `calibration.json` changed only in `generated`
and `engineFingerprint`. `calibration.preview.json` was already stale at HEAD from earlier commits,
and was regenerated. Its anchor changes match a regeneration at HEAD exactly, so none of them are
this change. Both files certify at 0 within-archetype rank inversions.

Pinned by mechanics TEST 36, rankings TEST 95 and recommendations TEST 47. Mechanics 36 and recommendations 47 were
mutation-checked: removing `target`, or bypassing the accessor at either of the two pull-engine
reads that mattered, turns them red.

**Scoring resolves onto a `UnitContext`; `units.json` data is now read-only**, 2026-09-22. The
engine wrote seven resolved values — activated roles, conditional damage, conditional on-field
state, effective AP, proc input, proc damage, the lumen morph target — straight onto the unit
objects parsed from `units.json`, then removed them again in a `cleanupRoles()` closure called by
hand on four exit paths. Those objects are parsed once per process and shared by every team, so a
pass was writing to state roughly 7,000 other teams read.

`scoreTeamForBoss` now wraps the team in `UnitContext`es at the single public entry and hands them
to `scoreTeamContexts`, which is the pass proper and the target of both morph-search recursions.
`cleanupRoles` and its four call sites are gone. See [unit context](engine/unit-context.md),
[CTX-01](engine/unit-context.md).

Three things this removes: parallel scoring was impossible while workers shared 62 unit objects; a
throw mid-pass left stale roles for the *next* call to read, since there was no `try/finally`; and
nothing pinned the cleanup, so a fifth early return would have leaked silently.

Behaviour-neutral, proved rather than assumed: the `score-dump.mjs` corpus is **byte-identical**
across all 137,942 rows, and a regenerated `calibration.json` changed only in `generated` and
`engineFingerprint` — every anchor identical. Certification still reads 0 within-archetype rank
inversions over 60 groups and 67,064 teams.

Pinned by TEST 35 and by the five suites deep-freezing the roster after load (`deepFreeze` in
`lib/data.js`), so any surviving write throws instead of landing. The freeze is deliberately not in
`loadUnits` — mutating the roster in memory and re-scoring stays available to ad-hoc CLI scripts.

Incidentally ~2x faster end to end (`score-dump.mjs` 27.4s → 9–16s on a noisy machine): ~550,000
`delete`s against shared hot objects were forcing V8 to drop them into dictionary mode.

**Armorer calibration pooled into attack, plus two engine fixes**, 2026-09-17. Adding Severian
exposed that Claret topped Typhon at 390.0 on a *lower* raw score (391.5) than the attack teams
below her (Seed 425.4, Severian 395.1). Cause: an anchor is a top-K mean, so it measures an
archetype's ceiling, and armorer had exactly **one** carry — its ceiling was Claret's own, pinning
her to the 400 target by construction. Every other archetype has 5 to 17 carries.

`ARCHETYPE_POOLS = { armorer: 'attack' }` folds armorer into attack's anchor pool. The pooled anchor
was bit-identical to attack's, so anomaly/attack/rupture did not move from the pooling itself.

Two defects surfaced while validating it, both fixed:

* **The titled off-shill bonus was double the shill bonus.** A titled on-element carry collected a
  bare literal `15` for a boss shilling a *different* DPS archetype against `SHILL_MATCH_BONUS = 8`
  for its own — a net −7 for the right shill. Now derived as half. Ye Shunguong's best boss moved
  off Miasmic Fiend onto Thrall/Defiler. See [ARCH-05](archetypes/README.md).
* **The synthetic neutral boss was in the calibration fit**, contributing 6,185 pairs and inflating
  every reported `n` by ~10%. Removed; it moved no anchor. See [CAL-01](engine/calibration.md).

`CONTROL_QUICKTIME` also went 10 → 17 ([ARM-02](concepts/armorer-laceration-gash-maim.md)), which is
what puts one Claret team (Trigger/Claret/Rina on Kusarikku, 354.3) into *Excellent* — armorer would
otherwise have been the only archetype with no team in the top band.

Typhon now reads Seed 326.4, Claret 325.2, Severian 303.2, under an anomaly #1 at 347.8.

All five suites green with all three `KNOWN_RED` maps empty, and both calibration files certified.


**Strength labels re-derived by hand against the post-calibration corpus**, 2026-09-17. The six
cutoffs in `strength-rating.js` had been fitted before the anomaly overhaul and the L4 cap
removal, and had drifted; the owner reviewed the whole corpus and re-valued them rather than
rescaling the old set.

The reshaping is substantial and deliberate — the top three labels are now genuinely exclusive
where they used to be broad:

| label | cutoff | share of viable (boss, team) pairs |
|----|----|----|
| Excellent | 353.3 | 0.2% |
| Great | 318.2 | 0.5% |
| Good | 291.3 | 0.9% |
| OK | 172.7 | 21.3% |
| Tough | 134.4 | 14.1% |
| Risky | 123.2 | 4.2% |
| Bad | — | 58.8% |

Measured over 60,879 viable pairs including boss variations. Re-measured after armorer pooling; the
shares did not move at the reported precision.

Note the two corpus sizes in play, which are **not** a discrepancy to reconcile: 60,879 is the real
boss corpus, and `calibration.json` reports 67,064 because `calibration-check.mjs` appends its own
synthetic neutral boss as a diagnostic reference. The *fit* excludes it — see [CAL-01].

**This is not expected to recur — with one exception added since.** The cutoffs sit on the
calibrated scale, and calibration pins each *self-anchoring* archetype's top-10 anchor to a fixed
target of 400, so an ordinary retune moves the anchor and the factor absorbs it. A **pooled**
archetype (armorer, today) takes its host's factor instead, so it is not self-absorbing in either
direction: retuning it moves its own labels, and retuning its host rescales it for free. See
[calibration](engine/calibration.md). The L4 cap was the exception because compression was *non-linear* — it
squeezed high scores harder than low ones, so removing it rescaled the whole corpus (every
archetype, not just anomaly) and changed the spacing between teams, which a per-archetype scalar
cannot absorb. With anchors now computed on uncompressed output there is no non-linear term left
in Layer 4 to cause it again. See [reading scores](engine/reading-scores.md).

**The Angels of Delusion are declared, not modelled**, 2026-09-16. `Nangong/Aria/Sunna` was
underpriced by about 150 points against the two premier anomaly teams, and that is *sensible* —
much of its real strength is innate faction synergy that is very hard to model, and the game is
suspected of carrying hidden modifiers that fire only when all three are together.

A **conjunctive group** is the literal encoding of that sentence, so all three units declare one.
`CONJUNCTIVE_SYNERGY_BONUS` was re-derived **55 → 45** at the same time: its 55 had been sized for
the Trigger/SAnby/Seed stopgap, which no longer exists, so the constant had no users at all when
this landed. Three declarations at 45 is 135 raw.

**Measured: AoD now averages 17.5 points behind the better of `Nangong/Miyabi/Yuzuha` and
`Aria/Remielle/Velina`**, across the 14 bosses where it and a reference are both viable — the
owner's target was 15–20 — and it is the top non-Miyabi, non-Remielle anomaly team on 12 of those
14, never worse than third.

**Conjunctive rather than mutual, and the difference was measured.** A mutual Nangong ↔ Aria pair
would also pay on every other team holding those two. The conjunctive form moved **exactly 14
team-boss rows, all of them this one team** — no two-of-three team touched. Rankings TEST 94 pins
the sizing from both sides; mechanics TEST 32 pins the gating and was corrected in passing, since
its `>= 55` turned out to be a hidden pin on the constant rather than a test of the mechanism.
Full reasoning and the sizing table are in `[AOD-01]`.

**Phoenix tops the anomaly ladder, and the ladder now runs the whole roster**, 2026-09-16. This
closed the last `KNOWN_RED` entry in the engine.

TEST 90 pins the owner's playtested third slot behind Remielle + Velina. It now reads
Phoenix > Aria > Promeia > Alice > Burnice > Jane Doe > Yanagi > Piper > Miyabi > Vivian, with
Grace on a boss-conditional rung. The bottom five were already correct before they were asserted;
they are pinned so they stop being true by accident.

Three data changes, each measured on its own:

* **Phoenix `stats` 2/2 → 2.5/2.5.** She was statted at the anomaly median while being the unit
  the ladder expects to top. 549.4 → **570.0** on Girtablullu. **Zero corpus rows** — she is
  `available: false` and outside the dump's corpus.
* **Aria `tier` 0 → 0.5 and `ap` 3 → 3.75.** The demotion is the point; the Proficiency raise buys
  back enough of the half-tier to clear Promeia. 3,793 rows moved — **2,748 down, 1,045 up, zero
  exceptions** — which is exactly the shape "half a tier lower but a better proccer" should have.
* **Grace `ap` 3 → 2.5.** She carried Aria's old base Proficiency on a tier-1.5 standard-banner
  unit, which lifted her past Burnice. 2,595 rows, all downward, zero exceptions.

4 meaningful adjacent-pair inversions out of 60,858 for Aria, 1 for Grace.

**Phoenix's margin is deliberately thin** — 4.4 and 2.7, inside one rank band. This is early beta
and the magnitude by which she beats Aria and Promeia is not yet knowable, so the ordering is
asserted and the magnitude is not. Measured levers to widen it later are tabulated in
[adjudications](notes/adjudications.md), along with the one that looks obvious and is worst.

**Alice over Burnice stopped being a tossup.** The rung's upper band assertion was retired by
owner ruling: post-overhaul Alice really is the better unit here. Strict ordering stays.

**The Vivian ladder is now pinned too, as TEST 93** — the sister of 90, same two bosses, Vivian in
the Velina seat: Miyabi > Alice > Promeia > Yanagi > Jane Doe > Aria > Piper. It needed no engine
change; the engine already produced it. Two reorderings against TEST 90 carry the content, and
each is asserted separately from the chain so a failure names the mechanism:

* **Miyabi leads here and is second from bottom there.** She is the only carry on the roster who
  prefers the Vivian seat (+78.0, against −94 to −216 for everyone else) — frost vortexes badly,
  so a disorder partner beats a wind one.
* **Aria collapses from second to sixth.** She, Vivian and the ether-morphed Remielle land three
  ether elements, so the team generates no disorder at all: zero disorder lines in the trace
  against six for Alice or Yanagi in the same seat.

**The L4 soft cap is gone**, 2026-09-15 — and with it the ceiling that was making the engine
progressively worse at separating new top-end units.

The cap compressed Layer 4 toward a fixed asymptote of 350. That number never moved; the roster
does. So every release pushed the top of the ladder deeper into the compressed region, and a new
mechanic arrived worth less than the last one. Phoenix was the witness — raising her signature buff
by a third bought **1.5 points**. With the cap gone, a 0.5 step in two of her stats is worth
**20.6**, which is the same fact stated from the other side.

It also buried mistakes. With the cap off, the engine ranked **Astra below Soukaku** behind
Nangong/Miyabi, a plainly wrong answer that had been damped into a 0.3-point margin for as long
as the cap existed. Full reasoning in [adjudications](notes/adjudications.md); read
[known pitfalls](notes/known-pitfalls.md) before proposing anything shaped like a compression
curve, including a scoped one.

**What replaced it is one constant.** `STRUCTURE.NO_SUPPORT` 0.80 → 0.75, in the structure layer
where the supportless judgement belongs. 8,430 rows moved, all downward, zero exceptions.

**Three real defects surfaced and were fixed at the root:**

* **Sunna buffs anomaly proc damage**, and never had. The engine had no first-class way to express
  it until recently. Closes TEST 9, which was failing by **0.1 points**, and produces the owner's
  support rule for free: Yuzuha > Sunna > Astra behind Nangong, except behind Aria where the same
  flat buff flips a 0.1-point gap and nothing else. New TEST 92.
* **Soukaku only plays anomaly when she is BACKFILLING a disorder partner.** She used to promote
  beside Miyabi unconditionally, which made an A-rank support a full third carry. Needed three new
  pieces — an `allOf` combinator, an `othersDisorder` predicate, and two-pass role activation —
  all in `[PRED-02]`. Astra now beats her by **52 points** where she had lost by 0.3.
* **Buildup buffs no longer reach lumen.** Velina was handing Remielle a proc-rate buff for procs
  she does not make. 469 rows.

**Two tests were rewritten rather than re-fitted.** TEST 14 was an absolute score band; an upper
bound pins nothing and breaks on every repricing, so it is now an ordering plus a playable floor,
with Koleda added. TEST 82's two closest rungs are banded, since the order between them was never
a claim.

**And one constant was re-derived because its basis disappeared:** `STUNLESS_SHILL_CREDIT`, whose
documented sizing was quoted "after the L4 element modifier **and soft cap**".

**What it left open, and how that resolved.** Phoenix did not top the Remielle/Velina ladder, and
removing the cap did not by itself change that; Aria also fell below Promeia, which uncapping
caused. Both were closed the next day by the ladder entry above — *not* by anything shaped like
the cap, and the prediction recorded here at the time (that no repricing of Phoenix's kit could
close a half-tier L2 deficit) was measured under the cap and expired with it.

**`VORTEX_BASE` re-derived, 15 to 12**, 2026-09-14. A vortex was worth about five times a full
abloom engine, and the scalar in front of the vortex model had never been re-derived after phase 2
stacked Proficiency, proc rate and tier compression on top of it. The physics were **not**
re-litigated — only the constant.

The binding anchor is rankings TESTs 34/44: ice must out-vortex frost on Scorched Horizon, the
boss where vortex is the whole point. That margin falls linearly with the constant and inverts at
9; **12 is the lowest value that keeps it outside one rank band.**

Vortex on `Phoenix/Remielle/Velina` falls 95.3 to 76.3 against an unchanged 26.0 of abloom (4.8x
to 3.8x). Teams above raw L4 200 fall from 295 to 234. Of 67,003 adjacent team pairs, **only 6
invert where the original gap exceeded one rank band** — the other 1,923 are within-band shuffles.

**Mechanics TEST 28 was silently pinning the constant** and has been fixed: its second assertion
compared a team holding an element donor against one without, so it measured pool dilution net of
the donor's own disorder and proc contributions. It now reads the pooled tier the payout used
(4.0 / 3.0 / 2.5), is immune to `VORTEX_BASE`, and is mutation-checked against a `max` pool.

Closes SCORE-143. Full reasoning in [adjudications](notes/adjudications.md).

**Anomaly overhaul, phase 4** — the mechanics take over the ladder, 2026-09-14.

Phase 3 stripped the declarations and asked what the mechanics could carry. Phase 4 is the
answer: `stats.am` became live data, proc rate and Proficiency were separated, and the vortex
event stopped being charged three times over.

* **`stats.am` now does two different jobs, and only one of them is conversion.** A unit's own
  Mastery drives `procRate` — geometric in steps, `1.2 ^ (am - 2)`, so one point of Mastery is
  20% more procs and Aria's defining trait finally pays. Separately, a unit that declares
  `scaling.am` converts its **own** Mastery into Proficiency. `computeEffectiveAP` used to build
  that conversion pool out of the team's `buffs.buildup`, which was wrong on its own terms:
  nobody in the game hands anybody Anomaly Mastery. Supports buff *buildup*, a derived rate.
  Promeia's Proficiency is now a property of how she is built rather than of who she stands
  next to. **Lumen is off the proc curve entirely** — Remielle fills no gauge, so she is
  excluded rather than handed a rate below 1.0.
* **A vortex event is paid once.** The wind agent is credited for *creating* events, not for
  their damage, so Velina scores the same beside Aria as beside Promeia — identical wind in
  both cases. The element difference lands once, on the agent whose proc was consumed.
* **"Anomaly affinity" is gone.** One invented multiplier was scaling three unrelated buffs
  (buildup, disorders, vortex) off the consumer's `scaling.am`. The owner did not recognise the
  concept, which was the tell — it corresponded to nothing in the game. Each buff now gets the
  gate it actually depends on: can this consumer proc, contribute to a disorder, contribute to
  a vortex — present or absent, then a flat amount.
* **`buffs.vortex` is flat.** Velina's vortex buff raises post-calculation vortex damage
  regardless of how the vortex was caused, so tier-scaling it was charging the element a third
  time.
* **Ice fell 4.5 to 4.0**, a deliberate divergence from the in-game ratio on playtesting
  grounds. Recorded in [adjudications](notes/adjudications.md), not left looking like a tuning
  slip.
* **Velina is off-field.** She had no `onfield` flag and defaulted to on-field because she is
  anomaly-tagged, which denied a sole-carry bonus to every team pairing her with a real carry.
  Burnice needed a conditional `onfield` alongside it, since marking Velina off-field otherwise
  leaves `Burnice/Remielle/Velina` with nobody on field at all.
* **The bare `buffs.anomaly` key is wired**, matching procs of every element rather than one.
  Phoenix is its first user.

**Phoenix, modelled from beta information, tops both ladders on a thin kit.** `phoenix.json` is
a probe unit run through `spec-unit.mjs`, not a roster entry. One defining mechanic — a
triple-anomaly-gated proc-damage buff, Jane's gimmick generalised to every element — plus an
abloom, and everything else at class baseline. She reaches **#1 on both Girtablullu and
Stagnant Aberrant** with no declared synergy of any kind, which is what the phase existed to
prove was possible.

**Field-time economy resized**, and two mis-priced mechanics fell out of it. The solo-carry
bonus was consistently outweighing mechanical interactions — worth roughly 38% of the mean L4
total on the 23% of viable rows that collect it. `SOLO_CARRY_BONUS` 15 → 10; the penalties are
untouched. Both suites that went red turned out to be mechanics hiding behind the bonus:
`STUNLESS_SHILL_CREDIT` 48 → 53 (a stunless team is a solo-carry shape by construction) and
the armorer `defense` weight 2 → 3 (Trigger was beating Roxy behind Claret on field time, not
on her defense shred). See [PIPE-01](engine/layers.md#code-notes) and
[ARM-01](concepts/armorer-laceration-gash-maim.md#code-notes).

**Where the ladder stands.** Beside Remielle and Velina on Girtablullu:

| rung | required | phase 3 | phase 4 |
|----|----|----|----|
| Aria > Promeia | yes | no, by 39.8 | **no, by 11.3** |
| Promeia > Alice | yes | yes, by 64.7 | **yes, by 48.5** |
| Alice > Burnice | yes | no, by 20.0 | **no, by 11.8** |
| Burnice > Jane | yes | no, by 6.4 | **no, by 21.9** |

Three of four are still inverted, but two closed most of their gap on mechanics alone. The
Burnice/Jane rung got worse, which the phase-4 plan predicted in advance: the remaining
candidate is that Jane's buff is over-priced rather than anything about Burnice, and neither of
her dials has an anchor. Still held in `KNOWN_RED`.

**The calibration anchor.** Anomaly's anchor is now **571.7** (factor 0.700), against attack's
514.5 and rupture's 533.1. It was 640.2 before the overhaul began.

**Anomaly overhaul, phase 3** — the props came out, 2026-09-10.

Every declared anomaly `synergy.units` relationship is gone: Remielle↔Velina, Aria↔Remielle,
Aria↔Sunna, Aria↔Nangong, Burnice→Velina, and Alice's `"Remielle+Velina"` conjunctive group.
Removed one at a time and measured individually; every strip moved downward only, and the largest
single one (Remielle's pair) was worth up to 78.8 points on one team. The non-anomaly groups
(Trigger/SAnby/Seed, Ye Shunguong/Dialyn, Ju Fufu) are untouched.

**Both boss levers were converted to mechanics.** Bringer's `shillIntensity: 6` became a
`weaknesses: ["ice:frost"]`, which needed boss weaknesses to understand element variants — they
now do, and a variant weakness pays a plain-element unit half. Aberrant's `shillIntensity: 3`
became `weak: ["luminize"]`. Both keep `favored`, which is real modelling. **No boss sets
`shillIntensity` today and the field stays**, by owner ruling: it is the release-deadline lever
and removing the capability would be a mistake. Closes DATA-001 and DATA-002.

**What the mechanics can and cannot carry.** Beside Remielle and Velina, with nothing propping
the ladder up:

| rung | required | actual (Girtablullu) |
|----|----|----|
| Aria > Promeia | yes | **no**, by 39.8 |
| Promeia > Alice | yes | **yes**, by 64.7 |
| Alice > Burnice | yes | **no**, by 20.0 |
| Burnice > Jane | yes | **no**, by 6.4 |

Aberrant gives the same picture. The Aria rung is the buildup question, deliberately left
unsolved. The Burnice/Jane rung inverted because Jane now has a real mechanic instead of a fake
vortex buff. Held in `KNOWN_RED` while the fallout is assessed.

**The calibration anchor tells the story on its own.** Anomaly's anchor fell from 640.2 to
**575.2** and its factor rose from 0.625 to **0.695** — that is the fudging coming out of the raw
scale. Anomaly now sits much closer to attack (514.5) and rupture (535.1) before calibration than
it ever has.

**TEST 91 was rewritten, not disabled.** It pinned the conjunctive-group mechanism through
Alice's declaration; the mechanism is unchanged and still has a live user, so the test moved onto
Trigger/SAnby/Seed.

**A proc-damage buff is no longer paid twice**, 2026-09-10. `buffs["anomaly:<element>"]` was
landing through two channels at once: the general affinity payout ("extra damage against an
afflicted target") and the vortex amplification ("the vortex is built on the proc you buffed").
For a consumer that is actually reacting with wind those are the SAME damage, so the affinity
channel now skips them. A consumer with no vortex — Remielle, or Harumasa in a monoshock team —
still collects it, because their proc damage is not being counted anywhere else.

310 rows, all downward, every one of them a team holding Jane, Grace or Rina **and** a vortex
source. Zero exceptions in both directions.

**Anomaly overhaul, phase 2e-2h** — the rest of the model, 2026-09-10.

* **Disorder damage scales on proc damage.** A disorder's damage comes off the two procs that
  made it, and Miyabi's procs run on crit rather than Proficiency — which is why she is
  simultaneously the best disorder carry and a poor vortex partner. Same fact, opposite
  conclusions. The flat disorder bonus stopped skipping agents who declare a disorders need: that
  skip was fair while both channels were flat and wrong once they answered different questions
  (damage versus the consumer's conversion), and it meant the hardest-hitting procs in the game
  earned nothing.
* **`:` is now a classifier.** `X:Y` is a subclass of `X`, with `ultimate:*` explicitly carved
  out because magnitude and frequency are orthogonal axes, not subclasses. This is what makes the
  abloom split safe: relabelling Velina to `damage["abloom:free"]` moved **0 rows**, and
  disabling the classifier drops `Promeia/Velina/Yuzuha` on Horizon by 21 raw as she falls out of
  the abloom weakness and Promeia's buff stops reaching her.
* **Proc-dependent abloom is discounted by proc persistence** — a discount, not an anti-synergy.
  670 rows, max 3.1 points. Miyabi/Vivian is untouched, as required.
* **`buffs["anomaly:<element>"]` is live** for Grace, Rina and Jane, and Jane's `buffs.vortex`
  stand-in is gone. This is a **monoshock** fix as much as an anomaly one — Grace and Rina
  amplifying shock is how Harumasa's `scaling.anomaly` was always meant to pay off, and none of
  it had ever scored. The buff also amplifies a vortex built on the buffed proc, which is how
  Jane buffs vortexes for real; that restored rankings TEST 49's boss-conditionality from a
  0.8-point margin to 20.8.
* **Remielle's channels read her teammates' Proficiency**, and `damage.luminize` finally feeds
  burst (it was read by nothing at all).

**Two corrections worth keeping.** Scaling the disorder NEED channel by proc damage zeroed a
non-anomaly consumer outright (`ap` 0) and inverted the Yanagi/Burnice rung; that channel prices
the consumer's conversion, not damage. And Remielle's channels were briefly weighted by proc
damage rather than AP, which made crit-driven Miyabi her *best* partner — the exact inversion.
Luminize and Refringe scale on Proficiency; disorder is the channel that reads proc damage.

**Anomaly overhaul, phase 2c/2d** — Anomaly Proficiency, and tier compression, 2026-09-10.

**Vortex damage now scales on the Proficiency of the agent whose proc was consumed.** Effective
AP is base `ap` plus whatever a unit's declared `scaling.am` converts out of the team's buildup
supply, so Alice, Promeia and Vivian improve as their team feeds them Mastery while Miyabi, who
declares no Mastery appetite, gains nothing from a buildup buffer. 1,817 rows moved. The largest
losses are Miyabi and Soukaku teams on Scorched Horizon, both `ap: 1` and both halved — which is
the model doing its job: Miyabi's dislike of wind no longer rests on a suppressed frost tier.

**Tier values are compressed at the square root before payout**, anchored at 2. A tier is a
damage ratio; a team's value is not linear in one damage channel. Same argument and same shape as
buff delivery's `scaleImpact` `[COH-03]`, so it is a principle rather than a fitted constant. Ice
falls 4.5 to 3.00, the ether/fire/physical majority does not move at all, electric rises 1 to
1.41. 1,016 rows moved. Grace beside Remielle and Velina gained 12 points, which is the owner's
stated game fact — her electric is the weakest wind mix-in and she is good there anyway.

Three separate routes to one trap are now closed: AP, compression and pooling all scale the
**payout** and never the stored tier, because the stored tier is what the wasted-vortex charge
compares against `VORTEX_PRIMARY_MIN`. See `[VTX-02]`, `[VTX-03]`, `[VTX-04]`.

**Decision-gate reading, interim.** Beside Remielle and Velina with the declared L5 stripped, the
Aria-to-Promeia gap has closed from **-58.7 to -41.1** on Girtablullu (-42.3 on Aberrant), and
Alice-to-Burnice from -27.9 to -22.5. Both still in the wrong order. Compression did the work;
AP alone made the Aria gap slightly *worse*, because both agents have high Proficiency and
inflating the channel widens an absolute gap. That was the plan's own forecast.

**Anomaly overhaul, phase 2b** — the vortex tier became a pooled mean, 2026-09-10.

Vortex events are gated by the wind agent's cyclones, which the non-wind agents **share**. A
second non-wind element does not add vortex events, it splits them. The tier is now the mean of
the team's distinct non-wind elements rather than the max over them, so a weak element dilutes
the pool for everyone. That is why `Nangong/Miyabi/Velina` is poor despite Nangong plus Velina
looking like a plausible shell — Miyabi's frost drags Nangong down with it.

49 rows moved, all downward, `l4` only. Predicted set was "a wind source, at least two distinct
non-wind elements **with differing tiers**, and not the wind-state boss": **zero exceptions in
both directions**. Remielle teams and Scorched Horizon rows were predicted not to move and did
not — she fills no gauge, and a wind-state boss consumes every proc so nothing is shared.

The prediction needed sharpening once: 42 viable teams matched "two distinct elements" and did
not move, because their pools were all tier 2 (ether, fire, physical) and a mean of equals is the
max. **The pooling only bites when the pool is uneven**, which is when it should.

**One trap, closed.** The reaction object now carries two tiers: `vortexTier`, the pooled mean
that drives payouts, and `ownVortexTier`, read by exactly one thing — the wasted-vortex cohesion
charge. That charge asks whether a carry's *own* element makes vortex worth building around, and
pointing it at the pooled value instead lets Miyabi read 1.4, clear `VORTEX_PRIMARY_MIN`, and
delete the charge silently, worth about **+70** to the team it exists to punish. Mechanics
TEST 28 pins both halves and both mutations were checked; the gate mutation also turns the
rankings suite red.

**Anomaly overhaul, phase 2a** — frost's real vortex multiplier, 2026-09-10.
`VORTEX_TIERS['ice:frost']` went from a synthetic **0.001 to its real 0.8**, the same value the
other elemental variants carry. The 0.001 was suppression of one unit rather than a statement
about the element; the reason Miyabi genuinely dislikes wind is that vortex damage scales on the
proccing agent's Anomaly Proficiency, which phase 2 models next.

276 rows moved, all upward, all `l4` only — cohesion never moved, so the wasted-vortex charge
still fires. Predicted set was "teams containing Miyabi **and** a wind source (Velina, Roxy) or
the wind-anomaly boss": **zero exceptions in both directions**, once already-non-viable rows are
excluded. Calibration anchors did not move; the affected teams are not in anomaly's top ten.

Two things this exposed, both fixed:

* **Rankings TEST 62's fourth assertion went from a 17.8-point margin to exactly 0.00** and was
  passing by coincidence. Its comment claimed a "same class of scores comparative to proper
  vortex teams" judgement while the code asserted a bare 15-point gap between two teams, so it
  now asserts against the proper vortex teams — what was meant, and worth 25.1 points of margin.
  Mutation-checked: disabling the wasted-vortex charge turns it red.
* **Frost at 0.8 clears `VORTEX_PRIMARY_MIN` (1.0) by 0.2**, and that inequality is the whole of
  the Miyabi-wastes-Velina ruling. The scorer now throws at load if anyone closes the gap.

**Anomaly overhaul, phase 1** (data model only), 2026-09-10. Added `mechanics.stats` — a unit's
stat line, distinct from what it needs and what it buffs — with per-role baselines in the scorer
and explicit `am`/`ap` rows on all twelve anomaly agents plus Nangong and Soukaku. Renamed
`buffs.anomaly` to `buffs.buildup`, so the `anomaly:<element>` classifier can mean proc damage
without colliding with buildup. Removed Remielle's `damage.aftershock`, which was simply wrong.

**Nothing consumes `stats` yet**, deliberately: authoring the data and reading the data are two
separately measurable changes. Measured delta over the full preview corpus: **0 of 139,441 rows
moved**, and regenerating `calibration.json` changed only `engineFingerprint` and `generated`.

Removing Remielle's aftershock moved nothing because **no legal team pairs her with either
aftershock buffer** — she joins on anomaly or faction, Orphie and SAnby join on stun or support.
The estimate that it would cost her 12 and 18 points was arithmetic on a pairing that cannot
exist. Worth remembering as a shape: a *reachability* check is cheaper than a magnitude estimate
and settles the question outright.

**Archetype calibration**, 2026-09-03. `calibrated = raw x factor[archetype]`, one factor per
archetype, applied at the boundary rather than inside the scorer. The engine still returns raw
scores and nothing about its mechanics changed. See [calibration](engine/calibration.md).

Re-anchoring the numeric bands was considered and **dropped** — owner's call, obviated as long as
the suite stays green and the rankings read correctly.
