# Adjudications

Settled calls, kept so the same argument isn't had twice. Each entry gives the complaint, the
ruling and the reason. In several, the engine turned out to be right and the complaint was
withdrawn.

An entry is kept only while someone looking at today's ladders could plausibly raise it again.
A ruling the code or the data now enforces structurally lives in its code note instead.
Scores quoted are raw ([calibration](../engine/calibration.md)).

---

## Game-knowledge rulings

### Evelyn's stunner on fire-weak Pompey: Norma ≈ Dialyn > Lighter

The owner first confirmed the engine's ladder with Lighter ahead, then reversed it after checking
aggregated player statistics: **Dialyn is definitively better than Lighter**, and Norma and Dialyn
sit in one band. The reversal stands. Its method lesson is in
[known pitfalls](known-pitfalls.md#confirming-engine-output-is-much-weaker-evidence-than-an-independent-spec).

### Burnice beats Yanagi as Miyabi's partner, except beside Yuzuha

**Complaint:** Yanagi should beat Burnice everywhere. **Ruling:** only beside Yuzuha.

Disorder supply is 4 either way, by different routes: Yanagi through cycling plus her own
polarity, Burnice through off-field parallel buildup. So the rest decides it. Burnice holds the
screen alone and is half a tier higher. Yuzuha buffs disorders, polarity is a disorder, and
Yanagi deals polarity damage, so with Yuzuha in the third slot Yanagi wins. The rung is keyed off
the third slot's *disorder buff*, not Yuzuha's name.

Being off-field pays twice on a Miyabi team (disorder-rate doubling and the sole-carry bonus).
They are different effects of one fact, so this is not double counting.

### Remielle off triple anomaly is a sub-DPS that missed its flagship

Owner: off triple anomaly she is "a slightly better version of Lucy". Her M6 does nothing but
lift the triple-anomaly gate, and that shows how large the gap is. Two general rules came out
of it:

* For damage she is a sub-DPS, for buff relevance she is a support, and **support wins** ([COH-01]).
* A team-scoped conditional **is** the unit's flagship. It must land strictly above the
  threshold, and half unlocked is a miss.

### Same element is not interaction

Two attack carries of one element (`Norma/Ellen/Sigrid`) can't disorder each other and can't
both hold the field, so they get no favourable structure tier. A second attacker counts only on
a **declaration in the data**:

1. a `subdps` pseudo-role;
2. a `support` pseudo-role;
3. a `join` that offers no non-carry activation ([PIPE-03]; Seed is the only such unit).

**Do not generalise this to anomaly**, the role that really does want two bodies. Anomaly
mastery and proficiency are stats, never evidence that a kit runs on anomaly.

### A missing stunner costs archetypes differently; rupture never takes a second carry

Graded rather than blanket. Attack without a stunner is badly off, rupture less so, and anomaly
has no such tier (it leans on reactions and wants supports more). Rupture never accepts a
second carry. See [layers](../engine/layers.md#no-stunner-is-its-own-tier-too-graded-by-carry-role).

### A stunner's daze isn't charged on a stunless carry

Qingyi's daze finds no consumer beside Ye Shunguang. That is a property of YSG, not a mismatch
on Qingyi's side, and a stunless team's freed slot is already priced elsewhere.

### Miyabi's ladder may reorder on element-neutral bosses

Forcing the full ladder on every boss was proved impossible with any uniform lever. Ruling: the
ladder is definitive on Butcher and Marionettes and may switch on Girtablullu and Neutral, "as
long as [the top two] are the top 2 in all cases". So TEST 82 asserts the full ladder on the
favourable bosses and the top two across every boss.

### Miyabi/Astra/Yuzuha on Bringer is at least Good; a variant match beats a plain one

* The team is "at the very least Good" (rankings TEST 96).
* A full variant match (frost on `ice:frost`) pays more than a plain element match, because it's
  "deep Miyabi shill": a flat L3 premium on top of the plain match ([WEAK-01]).
* Nangong/Miyabi/Yuzuha at 650 on Butcher is a legitimate ceiling. Leave it alone.
* For this kind of complaint, disorder pricing, cohesion and the anomaly ladder rungs are out of
  bounds: "anything screwing around with disorders is RISKY".

### Ju Fufu beating Dialyn for Banyue on Pompey is correct

Banyue is **field-hungry**, so an off-field stunner suits her. Field hunger is different from
`scaling.greedy` (the stun window) and is
[deliberately not modelled](../engine/deliberately-unmodeled.md). **Do not add it.**

### Phoenix's and Jane's anomaly crit; Jane is T1.5

Owner rulings closing SCORE-146. The mechanism is [BUFF-10].

* **Jane Doe drops to T1.5.** She is not quite Burnice, across the board, and sits level with Yanagi.
* **The Vivian ladder is Yanagi > Aria > Jane Doe.** Jane's crit reaches only physical anomaly
  damage, and Vivian's disorders erase those procs. The two Jane rungs couldn't both hold, and the
  owner chose this one (Yanagi/Vivian has the better disorder synergy). Player reports that Jane
  is "not much better than Piper" agree.
* **`scaling.buffs`: Phoenix 3, Jane 1.** Phoenix's crit has to land or she falls off. At 1, Jane
  clears Yanagi on the Velina ladder by a fragile margin, because her crit lands on Velina's vortexes.
* Crit weights stay Phoenix 4 / Jane 3, matching the 40% / 30% in-game rates.
* If Grace's band assertion against Jane ever breaks, retire it rather than fit around it. Her
  place between Burnice and Yanagi matters more.

### Vortex isn't its own gap, and Roxy isn't a reaction partner

Pull engine (PULL-013). Disorder and vortex stay one partner need ([GAP-02]). Velina is the only
wind anomaly agent: when she's a clear step up, [GAP-06] names her, and when it doesn't, Vivian
is missed the same way, so a vortex gap adds nothing. Roxy's anomaly teams sit far below a real
partner's (Roxy/Promeia/Orphie 389 against Promeia/Remielle/Velina 630), and counting her would
shut the gap on the rosters that need it open. **Do not re-propose either.**

### Sunbringer's best team is Roxy/Sunbringer/Robin

Owner: Sunbringer "is stacked with huge damage bonuses… There is no way Claret can compete with
that." On Kusarikku: Roxy/Sunbringer/Robin > Claret/Sunbringer/Robin > Roxy/Claret/Sunbringer,
even with Kusarikku favouring Claret. The ruling covers fire-weak bosses and Neutral. On
electric-weak bosses, a Claret-led double-armorer team may still win (rankings TEST 103;
[ARM-04..06]).

**Rejected:** weighting stunners above armorers as Gash builders ("definitively incorrect"). An
armorer counts the same as a stunner toward another armorer's Maim builder count.

### On-archetype beats on-weakness; Starlight Billy and Aria are equals on Priest

**Complaint:** on Miasma Priest (weak to ether, rupture +2), off-element Starlight Billy and Banyue sat
in Good, under on-element Pyrois (Great) and Aria (Excellent).

**Ruling (owner, 2026-11-25):**

* In ZZZ, being on-archetype matters much more than being on-weakness, though hitting a resisted
  element is worse than a resisted archetype. A 4:1 weight of element over archetype is
  unprincipled. Re-fitted as [ELEM-01] 0.12 → 0.08, +2 at 10% and [SHILL-03].
* Priest is **not** anti-attack or anti-anomaly. It is ice-resistant to shaft Miyabi, Zhu Yuan was
  the intended fallback for players without Yixuan, and Vivian teams were meant to stay usable. Do
  not rate Priest's attack or anomaly negative.
* After the re-fit, Aria sits about 4 ahead of Starlight Billy, both Excellent. Accepted: in
  practice Aria is pulled to an anomaly team to make room for Billy, and same-band carries bucket
  fine.

### Hugo in a vacuum loses to Miyabi; a Hugo team carried by an on-weakness sub-DPS may not

**Complaint:** Norma/Roxy/Hugo beats Miyabi's best team on Infernal Revenant, which breaks the rule
that every ice DPS except Ellen beats Hugo (rankings TEST 101).

**Ruling (owner, first stated 2026-11-17 for Roxy on Horizon, generalised 2026-11-25):** a Hugo team
with an on-weakness sub-DPS beside him is not Hugo himself competing. On Revenant, Roxy (wind) is
on-weakness, and Norma is a high-tier sub-DPS too. Any such team may beat Miyabi. The principle that
holds is narrower: Hugo in a vacuum loses to Miyabi. TEST 101 excludes those teams from Hugo's best
on every boss.

### No Miyabi team is Excellent on Infernal Revenant

**Complaint:** Nangong/Miyabi/Yuzuha dropped from Excellent to Great on Revenant when anomaly
became a −1 rating there [SHILL-02].

**Ruling (owner, 2026-11-25):** that is the correct result, and the old Excellent was "always a bit of
a bug". NMY in Great is within expectation, and no Miyabi team should be Excellent there. It is still
the best anomaly team by a clear margin. Pinned by rankings TEST 100 (a).

### 3.3 second-banner tier moves

Norma T0, Trigger T1, Nicole T0.5, Seed and Cissia T1. The per-agent reasons are in
`data/tier-notes.json`. Settled alongside, and not to be re-opened:

* **Yixuan stays T0.** She's the best generalist rupture agent. A tier measures value to the
  whole account (Bagel, Threshold), not only Deadly Assault and Shiyu.
* **Harumasa stays T2.5.** He can no longer fully clear UCC, a boss older than he is.

---

## Calibration and tuning rulings

### `shillIntensity` stays as the release-deadline lever

Both uses were converted to real mechanics (Bringer → `weaknesses: ["ice:frost"]`, Aberrant →
`weak: ["luminize"]`). **The field is kept.** Owner: number-fudging levers "are what allowed us
to ship 3.2 on time… we should not be removing these capabilities, they are CRITICAL as a backup
mechanism." `favored` is a separate claim, and a real one.

**First use (2026-11-22 to 2026-11-26):** The Blasphemer carried `shillIntensity: 5` as the
release-deadline escape hatch, so the favoured Phoenix would beat Sunbringer (464.9 to 449.1). It was retired
by SCORE-171 once calibration targets [CAL-05] and the tier shift [PIPE-09] made it unnecessary: Phoenix
434.5 vs Sunbringer 433.0 without it. **The field stays available**, per the ruling above.

### Rupture's mid-range sitting 28% below attack is not a defect

There are only five rupture units, so most corpus "rupture teams" borrow a second carry and are
mixed. Attack's median measures cohesive teams. The gap is the engine correctly punishing the
mixture, and the corpus median ranks teams no player would build. **Ship the linear form; no
per-archetype curve.**

### Ultimates pay by fraction of need met, and only ultimates

Supplier credit follows how much of the consumer's need is met. Ju Fufu covers all of Miyabi's
need of 1, half of Yixuan's 2 and a third of YSG's 3, so credit runs roughly 6 / 3 / 2. Every
case is a bonus, and an unmet ultimate need is never penalised. A consumer whose declared need
is above the largest provision is under-covered by everyone, and that is intended. The other need
keys keep the flat discount: generalising the shape would move every undersupplied pair by 10–20
for an ultimates-specific rationale.

### Stunners and supports already differ; don't add a second penalty constant

A stunner with nothing landing still drives stuns, chains and windows. That's already encoded
three ways: a bare stunner never falls into "supplies nothing", a stunner beside any carry earns
baseline window value, and cohesion penalties are damped to two-thirds for stunners. If more
separation is wanted, lower the stun default in that damping.

### The solo-carry bonus is 10

Optimising field time is not the same size of decision as bottlenecking three on-field agents.
Only the bonus shrank; the penalties weren't touched. **"Off-field pays twice" is not re-opened**:
resizing a payment is different from deciding it isn't owed. **Do not widen `RANK_BAND_RATIO`**
(team-builder.js) to absorb a parity gap, because it defines a tie for every allocation. See [PIPE-01].

### `VORTEX_BASE` is 12

The vortex physics (tier × Proficiency × proc rate × proc-damage buff) were **not re-litigated**,
only the scalar. 12 is the lowest value that keeps ice beating frost on Scorched Horizon by more
than one rank band (rankings TESTs 34/44). It inverts at 9. See [VTX-04] and [VTX-05].

### The L4 soft cap is gone; the supportless rule is a structure factor

The cap enforced a structural judgement (a supportless team shouldn't outrank its supported
counterpart) from a damage layer. Its fixed asymptote also made every new mechanic worth less
on arrival. `STRUCTURE.NO_SUPPORT` 0.75 now carries the judgement. **Rejected:** scaling the
supportless penalty by landed buff weight (it runs backwards on Nangong, a buff-rich stunner),
and a cap scoped to supportless teams (wrong mechanism, not wrong scope). See [PIPE-02] and
[known pitfalls](known-pitfalls.md#the-l4-soft-cap-is-gone--do-not-reintroduce-it-in-any-scope).

### Phoenix tops the anomaly ladder, by an ordering rather than a magnitude

TEST 90 asserts Phoenix > Aria > Promeia > Alice > Burnice > Jane Doe > Yanagi > Piper > Miyabi
> Vivian behind Remielle + Velina, with Grace on a boss-conditional rung. Phoenix's margin is
deliberately thin (inside one rank band). Her beta magnitude is unknown, so only the order is
claimed. Alice over Burnice is a strict ordering, no longer a tossup band.

**The trap for widening it later:** raising Phoenix's own proc-damage buff looks obvious and
is the worst lever. It lands only on Velina (lumen never receives it [LUM-02], and her own procs
are already realised as vortex [BUFF-05]). **Buffing a key that lands on one teammate is not a
way to price a unit.**

### Seed never gets the conventional-fit credit

Owner, 2026-12-01 (SCORE-178): the conventional-fit credit [COMP-01] means "don't penalise me for being straightforward;
I do my job exactly as expected". Seed is not straightforward. She "succeeds or fails based on the strength of the
mechanical interactions she forces you to use". When Seed lines look low, look at how her partner interactions are
paid, not at the fit gate.

### Pyrois edging Seed/Cissia on UCC is correct, though unintuitive

On Unknown Corruption Complex (2026-11-22, after [ELEM-01]) Norma/Pyrois/Roxy sits above Ju Fufu/Cissia/Seed.
Owner: prima facie wrong, but Pyrois is propped up by two killer stunners, and Norma/Astra is only just
enough over Cissia/Seed. "The result is right but highly unintuitive." Do not fix it; Seed's own
baseline is a separate issue. (Claret also trailed Pyrois there until Maim was re-sized [ARM-07]; she
now leads him, 356.7 to 343.5.)

### `RUPTURE_ATK_EFFICIENCY` models a game fact; it is not a lever

Rupture carries convert ATK buffs at a third (`RUPTURE_ATK_EFFICIENCY`, 0.33) because of how sheer
damage scales in the game. Owner, 2026-11-22: it models actual game facts and cannot be adjusted.
When rupture lines look under-credited, look elsewhere (no-fuss credit, shill credit).
