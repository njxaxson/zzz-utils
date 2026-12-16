# Coverage and Gap Detection

Before the [pull engine](pull-engine.md) can say what you are missing, it has to say what you
have.

## Coverage

Owned units are bucketed by carry archetype, sub-DPS, support, stunner, and element.

Each bucket's quality is derived from its **best tier**, labelled descending:

> Elite → Strong → Decent → Borderline → Weak → Marginal → None

A composite score averages the archetype, support and stunner qualities. That composite drives a
**calibration factor** which compresses gap scores for a well-developed roster — so a player who
owns everything is not told they have five urgent gaps.

The **roster rating** uses a team-aware version of the same average: support and stunner are
judged per team type, counting only units that can legally join it, and a roster with premium
stun and support for only one team type is labelled narrow. See [GAP-04](#gap-04-the-rating-judges-team-types-not-single-best-units).

### Only primary carries count

Sub-DPS units are filtered out of archetype and element quality. Owning Vivian does not mean you
have an ether anomaly carry.

## Gap detectors

Each detector emits a gap with a title, a reason, a score and a candidate list drawn from
unowned limited S-ranks that [can be a pull](who-is-a-pull.md) [PULL-09].

| Detector | Looks for |
|----|----|
| DPS by archetype | A missing or weak carry in one of the four archetypes |
| Support | One card per archetype you play, by support tier [PULL-14] |
| Stunner (premium and depth) | Both quality and quantity — and a limited stunner who can't join some team type you play; by archetype, never element ([PULL-07](pull-engine.md#pull-07-who-can-play-together-is-decided-by-legal-teams)) |
| Sub-DPS | An anomaly carry with no reaction partner ([GAP-02](#gap-02-a-reaction-partner-must-be-able-to-react)) |
| Anomaly partner | A partner to complete [reactions](../concepts/anomaly-reactions.md) |
| Element coverage | An element with no carry |
| Named synergies | `synergy.units` relationships the roster can nearly complete |
| Mechanical synergies | Fit found through [`mechanicsFitScore`](mechanics-fit-score.md) |
| Depth | Fires for **titled T0 carries on a banner regardless of archetype quality**; other carries only through the quality gate ([GAP-08](#gap-08-the-titled-t0-depth-bypass-belongs-to-the-titled-unit)) |
| Banner T0 | A T0 on the current or upcoming banners ([PULL-06](cards-and-priority.md#pull-06-the-banner-t0-floor)) |
| Ladder team | The team a laddered codependent completes ([partner ladder](partner-ladder.md)) |

Depth deserves the emphasis. It recognises paradigm-shift carries that create entirely new
archetypes — a unit that is worth pulling even though you already have a good carry in its
archetype, because it changes what teams are possible. It is for carries only
([GAP-03](#gap-03-depth-is-for-carries)).

## Its own disorder-partner check

The pull engine keeps a separate disorder-partner check for gap gating rather than sharing the
scorer's. It must stay
[variant-aware](../concepts/anomaly-reactions.md) for the same reason the scorer is, or it will
gate a unit out for lacking a partner the scorer is happily scoring.

## Sub-DPS buckets

`analyze()` buckets sub-DPS per carry archetype — anomaly, attack, rupture, armorer
([GAP-05](#gap-05-a-sub-dps-backs-the-archetypes-it-joins)). Only the anomaly and attack buckets
have a gap detector; a rupture or armorer sub-DPS gap is not built.

## Code notes

### [GAP-01] An element with only a sub-DPS is not an element with nothing

Element quality counts primary carries only, so a roster holding Velina (T0 wind anomaly
sub-DPS) reports wind quality 0, the same as a roster with no wind unit. The element detector
tells the two zeroes apart, as `detectDPSGaps` does for archetypes, and says "You have Wind
sub-DPS agents but no primary Wind DPS to lead your teams" instead of the visibly false "no DPS
options". The score is the same either way: the missing carry is the same size of gap. The
roster summary's "lacks Wind element coverage" is a statement about carries and stays.

### [GAP-02] A reaction partner must be able to react

`isReactionPartner` is any anomaly agent that can react with a teammate of another element: a
disorder, or a vortex when wind. **Role does not matter** — Jane Doe and Yanagi are both
on-field carries and disorder together fine. Lumen has no anomaly gauge, so Remielle never is
one. The two gaps ask different questions:

A partner candidate of every anomaly carry's own element is not listed at all.

* **Reaction partner** — can your anomaly carries react at all? Any agent of another element
  counts, carries included; a lone carry is never her own partner.
* **Sub-DPS** — is there an off-field partner? Two reacting carries is workable but not peak, so
  this gap still fires for Jane Doe + Yanagi, worded as an upgrade. It measures anomaly sub-DPS
  that can react, so an owned Remielle does not hold it shut.

The wording names vortex alongside disorder because Velina never makes a disorder; the two stay
one need because no measured roster separates them. Where Velina goes unnamed, Vivian does too —
a [GAP-06] threshold question. Roxy's `anomaly:wind` utility vortexes in the scorer and she is
legal beside Aria and Promeia, but she is **not** a reaction partner: at T0.5 she would close the
gap on rosters whose best teams need a real anomaly partner (Roxy / Promeia / Orphie 389 against
Promeia / Remielle / Velina 630).

### [GAP-05] A sub-DPS backs the archetypes it joins

`subdpsArchetypes` buckets a sub-DPS by its archetype tags when it has any, otherwise by the
archetypes in its `join`. This catches stunners with an unconditional `subdps` pseudoRole and no
archetype tag: Roxy backs attack, armorer and rupture; Norma attack and rupture. Neither joins
anomaly, so neither enters the reaction-partner check. Unowned, both are attack sub-DPS gap
candidates. A sub-DPS (or hybrid supplier) makes a synergy claim only for an owned carry of an
archetype it backs, and only if its conditional role switches on beside that carry: Velina is no
partner for Severian, Cissia none for Claret or Sigrid. Suppliers are pitched to carries, never
to a DPS playing sub-DPS in this roster.

### [GAP-06] A filled slot is still a gap when the candidate is far ahead

Both anomaly detectors fire at full score when the slot is below quality 40, and also at 25 when
the best unowned candidate is `UPGRADE_TIERS` = 1.5 tiers ahead of the best owned sub-DPS (or
covering partner). This stops Grace (T1.5, quality 40, only good at P6 beside Velina) holding the
slot shut: Grace against Velina T0 meets it; Burnice or Jane Doe at T1 do not. **1.5 is fitted,
not derived.** Intended consequences: a pullable T1 sub-DPS beside Miyabi gets the upgrade gap too (TEST 4
pins it with a pullable Yanagi; the real one is loss-pool, [PULL-09]), and on Aria,
Jane Doe, Yanagi and Grace only the sub-DPS gap opens, because Aria T0.5 covers the partner gap.
Pinned by recommendations TEST 2.

### [PULL-14] Support gaps are per archetype, by coverage level

Each archetype with a carry worth building on gets its own support card; there is no generic
"Premium Support" card. A support slot is a support or defense unit, or an unconditional
pseudo-role support (Remielle); a pseudo-stunner (Caesar) is not. Its standing for a carry it
serves: **dedicated** if `intended` covers the archetype; **alternate** if neither intended nor
avoided and one of its top-weight buffs lands at full value there (ATK not on rupture or armorer).

| Level | Who | Card |
|----|----|----|
| Full | limited S-rank, dedicated, T0.5 or better | none |
| Partial | any other S-rank (Rina, Zhao, Yuzuha on attack) | 64 |
| Stopgap | an A-rank (Nicole, Pan, Soukaku, Lucy) | 72 |
| None | nothing that serves | 80 |

Coverage is not recommendability: Nicole counts but is never named ("only A-rank supports"), and
an A-rank never cancels an S-rank's synergy line. Candidates beat the owned level: dedicated
first, alternates on a lower rung with a line saying why. A candidate whose join lacks the
archetype names the owned teammates that switch it on ("Sunna supports anomaly teams alongside
your Nangong"). An owned S-rank built for the archetype with no legal team yet covers nothing, and the
card names it: "Sunna can work on anomaly teams, but only once you acquire the right partners".

### [GAP-03] Depth is for carries

Depth gap candidates are carries only, including under the titled-T0 bypass. Remielle is a
sub-DPS and pseudo-support and adds no carry depth; her verdict comes from the
[partner ladder](partner-ladder.md).

### [GAP-04] The rating judges team types, not single best units

`buildTeamCoverage` finds, for each team type with a carry, the best stunner and support that can
[legally join it](pull-engine.md#pull-07-who-can-play-together-is-decided-by-legal-teams). These
are tier lookups, not scored teams. Averaging the single best support and stunner as if they
joined everyone rated an anomaly roster with Yuzuha and Nangong (both anomaly-only) Elite. So:

* the support and stunner terms are averaged over the team types you have a carry for;
* **narrow** — premium stun *and* support (T0.5 or better) for exactly one team type you play
  (carry quality 40+) — caps the rating at Partial Coverage and adds a sentence naming the best
  stunner and support available elsewhere;
* three or more High gaps cap it at Solid Foundation.

The composite and calibration factor are untouched, so gap scores do not depend on this. Averaging
each team type's carry, stunner and support instead was rejected: it dropped every sparse roster
a tier, narrow or not.

### [GAP-07] An owned carry is judged against the teams the roster can field

Burnice and Grace are sub-DPS `notPresent: velina` — beside Velina, they lead. The no-team
default ([PRED-03](../data-model/predicates.md#pred-03-hasrole-one-shared-evaluator-and-the-no-team-defaults))
answers `notPresent` permissively, so a Burnice/Velina/Remielle roster would read as having no
anomaly or fire carry, and Phoenix would come out High on a roster the owner reads as covered.

An owned unit with a conditional sub-DPS role counts as a carry when it leads at least one legal
team this roster can field (`makeRosterCarry`, exposed as `legality.isCarry`). Everyone else, and
every unowned candidate, keeps the no-team default. In practice only Burnice and Grace beside an
owned Velina change, and for the coverage gaps a promotion is further limited by assist type
([GAP-09](#gap-09-a-promoted-carry-only-stands-in-for-a-candidate-it-could-replace)).

### [GAP-08] The titled-T0 Depth bypass belongs to the titled unit

The Depth gap skips its quality and count gates when a titled T0 carry is on a current or upcoming
banner: a unit with a long shelf life you can pull now. Off-banner, a title is only tier and
coverage, so the unit competes in its ordinary gaps (TEST 69 (c), (g)). The bypass lists titled T0s only, and does not fire when
codependency gating removed the titled unit. Other candidates join the card only if the normal
gate passes (quality ≥ 75 and a single premium carry), at that gate's score of 30, through
`unitGapScoreOverrides` — otherwise Phoenix and Aria ride Miyabi's bypass, and Harumasa and Zhu
Yuan ride Ye Shunguang's. Pinned by recommendations TEST 55, with GAP-07. No titled-T0 anomaly
carry exists (Miyabi is T0.5), so TEST 55(c) uses a T0 copy of her to pin the rule.

### [GAP-09] A promoted carry only stands in for a candidate it could replace

A [GAP-07] promotion does not make the carry a substitute for every candidate: the **assist**
matters, and defensive beats evasive (owner ruling). Burnice (defensive) stands in for Phoenix
(defensive); Grace (evasive) does not stand in for a defensive electric anomaly carry like Yanagi,
but would for an evasive one.

So the three **coverage** gaps — DPS, element and Depth — are detected per assist view:
`legality.isCarry(u, forAssist)` counts a promoted carry only when its assist rank is at least the
candidate's. Normally both views count the same carries and there is one pass. When they differ,
defensive candidates take the plain gap ids; evasive candidates take the same gap if it reads
identically, otherwise an `<id>:evasive` twin, so each card's reason is the coverage that
candidate was judged against.

Everything else keeps the unconditional promotion — support and stunner fit, legality, the
anomaly-partner check and the roster rating. A Grace/Velina team is a real team whoever you pull.
Pinned by recommendations TEST 55 (d), with synthetic clones.
