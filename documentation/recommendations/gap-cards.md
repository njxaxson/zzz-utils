# Gap cards

What a card is and the gaps that read most like advice. Priority and verdicts are in
[cards and priority](cards-and-priority.md).

## Code notes

### [PULL-13] Cards are gaps, and a unit is listed on every gap it fills

Each gap is a card of its own candidates (Claret under Armorer DPS and Electric DPS), at Low at
worst; a unit's verdict is its best entry. A gap whose units all sit on a broader same-category
card folds into it (Attack Depth into Attack DPS, never Wind into Attack) if that card shows
them. Stunner gaps are by archetype, never element. Mechanical synergy is only a reason line:
never a card, never part of the many-gaps lift (Claret's synergies don't lift Armorer Depth).
Bullets are the card's own category, plus element lines on an archetype you play. One Top-Tier
Banner Agent card lists every banner T0 and never folds. In the budget a card ranks by units no
earlier pick placed; an unfilled stunner or support slot counts. Pinned by TESTs 70 and 51 (d).

### [CODEP-07] A pull that completes an owned codependent's team comes first

A case spec no owned pair tops opens one `team-completion` card per team for a pull that tops it
beside one owned unit (Velina for Phoenix + Remielle); a plain spec opens it for its unmet need's
providers (Cecilia, Sunna or Zhao for Ye Shunguang). Candidates `serve` the carry below T1.5, or are
`free` (Zhao). Scored 90 for a lift of two or more, else 70; never folds, ranks first. A met
declared ceiling isn't capped by deduced providers ([CODEP-04](codependency-gating.md#codep-04-a-codependent-value-is-a-priority-ceiling)). Pinned by TEST 70.

### [GAP-10] Weak-coverage words match the tier of the unit you own

"Borderline" is a best owned carry at T2–T2.5, named; T2.5–T3 is "far below the meta". T3 and
below (starter A-ranks) are never named: "only A-rank attack DPS". A gap a `story` unit closes
says "Until you acquire Pyrois through the story, …" on its own card only. Pinned by TEST 70.

### [GAP-11] No carry worth building on: the stunner card sits below the DPS cards

Premium Stunner stays at raw 35 (Low): "…but pull the DPS first".

### [GAP-12] Stunner depth is per team type

Stunner Depth opens for each played team type with at most one premium stunner (limited, T0.5+)
that a candidate could deepen: "Dialyn is your only premium stunner for your attack and rupture
teams". Pinned by TEST 70.

### [CODEP-08] Trigger, SAnby and Orphie: the one hand-written team

`detectTriggerSAnbyOrphieGap` is a deliberate hard-code: no rule derives a team of a starter and
a T1.5. Two of the three offer the third (SAnby too), capped at Medium, never first, with "This
team isn't essential, …". Pinned by TEST 70.
