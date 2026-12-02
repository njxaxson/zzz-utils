# Element Resistance and Role

A boss that resists your carry's element ends the run; one that resists your support's barely
matters. The line between them is narrower than you would guess.

## The rules

**Pure support and defense units are not disqualified** by element resistance: they contribute
buffs and utility, not damage. Defense units keep a small on-element bonus; support units get
nothing either way. One with meaningful `damage` still takes a damage-proportional penalty when
resisted.

**Standard sub-DPS units are disqualified when resisted**, like any carry. Only pseudo-supports
bypass it.

## The narrow check

The disqualification reads a dedicated `isDamageDealer` test — a primary carry role *or* a
sub-DPS pseudo-role — and that test is used by the resistance disqualification and nothing else.

The general DPS-role list must **not** absorb `subdps`: ultimate provision is limited to one
primary carry ([the two-channel model](ultimates-two-channel.md)).

### The Norma case

Norma is tagged `stun` with an active `subdps` pseudo-role, so a fire-resistant boss disqualifies
her (otherwise she survives on the flat stunner penalty and shows up in Yixuan's rankings on
Miasmic Fiend). A **pure** stunner keeps that flat penalty and stays viable: her job is the
window, and a resisted element does not take that away.

| Unit (fire-resistant boss) | Outcome | Why |
|----|----|----|
| Norma | Disqualified | Stun tag, but an active sub-DPS pseudo-role |
| Koleda, Ju Fufu | Merely penalised | Pure stunners |
| Orphie | Untouched | Fire, sub-DPS pseudo-role, but playing support |

## Lenient mode

For players with limited rosters. Violations that would remove a team become costs where the
engine can price them, so relative quality stays visible.

| Strict | Lenient |
|----|----|
| Stun-shill boss, no stunner and no stunless carry: disqualified | Kept, at a flat -8 [LEN-01] |
| Fewer reliable defensive assists than the boss requires: disqualified | One short is allowed: 2 of 3, 1 of 2, 0 of 1 [LEN-02] |
| A DPS the boss resists, or is anti-typed against: disqualified | Kept, at -40 per such DPS [LEN-03] |
| `synergy.avoid` (unit) disqualification | A heavy penalty |
| L2 low-tier penalties | Shrunk |
| Off-element DPS | No charge: only a weakness match moves the element factor [LEN-05] |
| **L1 disqualifications** (illegal join with no valid pair, no DPS, triple DPS, two or more assists short) | **Still disqualified** |

The base score also starts higher in lenient mode (250 against 175), so a lenient score is not
comparable with a strict one.

The Deadly Assault page also scores a **pinned** team leniently when strict scoring cannot place
it, so a player's own plan is answered rather than refused (Abysmal if lenient cannot score it); see [bucketing/deadly-assault](../bucketing/deadly-assault.md#custom-plans-pins).

## Code notes

### [LEN-01] Why lenient mode keeps a stunnerless team on a stun-shill boss

A stun-shill boss only takes real damage inside stun windows, so strict mode treats a stunner (or
a stunless carry) as a hard requirement (rankings TESTs 50 and 75).

That requirement is not a verdict on whether the team can clear: `Yixuan / Pan Yinhu / Lucia` has
no stunner and clears Thrall in the real game. Lenient keeps the team and charges a flat
`LENIENT_MISSING_SHILL_PENALTY` of -8 (owner ruling), on top of the credit it forgoes, which
already keeps it beneath the same carry given a stunner. Rejected: -30 or -60, because each drops
that team a band.

### [LEN-02] Why lenient mode allows one missing defensive assist

A roster one short of the assists a boss demands is usually still playable: the player parries or
dodges the gap by hand. Lenient lowers the bar by exactly one (`max(0, required - 1)`); two short
is still disqualified. No score penalty. Pinned by test-mechanics TEST 37.

### [LEN-03] Why lenient mode prices a resisted or anti-typed DPS instead of disqualifying it

Neither an anti-typed DPS (an anomaly DPS on Wandering Hunter) nor a resisted one (Ye Shunguang
against a physical-resistant boss) is a guaranteed fail in the real game: Miyabi clears Hunter on
weakness and ceiling, Yanagi and Rina by stacking penetration, and Ye Shunguang clears
physical-resistant bosses outright.

Lenient charges `LENIENT_BLOCKED_DPS_PENALTY` (-40) per offending DPS, before the teamwork
multiplier like every L1 term, once per rule broken (anti-typed and resisted pays twice). Pinned
by test-mechanics TEST 38.

### [LEN-04] Why a lenient result is never labelled better than OK

A lenient number says "the least bad available", not "recommended", but the higher base score can
land it in Great or Excellent. So
`getStrengthRating` takes `lenient` and caps the label at **OK**; a lower label is kept, and
Abysmal still outranks the cap. Every page that shows a strength label passes the flag; the label
keeps its `*`. The number is untouched, so sorting and allocation are unaffected. Pinned by
test-mechanics TEST 39.

### [ELEM-01] The element matchup is one factor per team

Owner ruling: whether the team's damage dealers match the boss is a matchup decision, priced once,
as a factor on the team's score, `teamElementFactor`.

| Unit | On-element | Merely not weak | Resisted |
|----|----|----|----|
| primary carry (several carries average) | `+k` | `-k` | disqualified |
| native sub-DPS (Cissia beside Seed, Velina) | `+k/2` | 0 | `-k/2` |
| pseudo-DPS (Nangong) or borrowed lumen element (Remielle) | `+k/4` | 0 | `-k/4` |

`k` is `ELEMENT_MATCH_RATE` (0.08); sub-DPS together move the factor by at most `k/2`. Stunners
are not counted: their own L3 on-element bonus covers them, and counting Roxy as a sub-DPS breaks
the Thrall ladders. The factor multiplies everything except L3, whose other terms (a resisted
stunner's -80, a stunner's +15) are already absolute.

**Why proportional.** Calibration is a per-archetype multiplier on raw, so flat element charges
land unevenly across archetypes; a proportional factor lands the same share for every archetype.

**Why 0.08.** Owner rules: being on-archetype matters more than being on-weakness (though a
resisted element is worse than a resisted archetype), so at equal tier on-archetype beats
on-weakness, with boss preference carried by the shill factor [SHILL-02] [SHILL-03]. Among the
upper tiers an on-element team can beat an off-element team about a tier stronger, and no T2.5
beats a T0. Size on different-element pairs only; same-element pairs (Pyrois and Yixuan, Hugo and
Sigrid) say nothing about this rate.

**Why sub-DPS are not averaged with the carry.** An average cannot tell Seed and Cissia both hitting
the weakness from SAnby hitting it while Orphie's fire is resisted (rankings TEST 19). A flat half
for every sub-DPS over-pays pseudo-DPS and borrowed elements (bucketing TEST 2). Pinned by
mechanics TESTs 41 and 57.

### [ELEM-02] On a wind-weak boss, an anomaly carry beside wind anomaly is not off-element

Wind anomaly damages through vortexes, which need a non-wind anomaly partner whose element sets
how hard they hit. So on a wind-weak boss, an anomaly carry beside a wind anomaly unit (Velina)
counts as neutral, not off-element (and not as a bonus). A carry that is on-element anyway keeps its credit (Yanagi
beside Velina on electric/wind Typhon). Owner ruling: without it a wind-only-weak boss like
Girtablullu has no Excellent team at all. Pinned by mechanics TEST 57 (g)-(i).

An off-element anomaly *sub-DPS* beside an on-element carry needs no rule: an off-element sub-DPS is
never charged unless its element is resisted [ELEM-01].

### [LEN-05] Lenient mode never charges for element

A lenient result is already the least bad available, so being off-element costs nothing there. A
weakness match still lifts the factor; a resisted DPS keeps its `[LEN-03]` cost.
