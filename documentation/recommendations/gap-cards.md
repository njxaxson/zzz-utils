# Gap cards

What a card is, how cards rank against each other, and the gaps that read most like advice.
Part of the [pull engine](pull-engine.md); priority and verdicts are in
[cards and priority](cards-and-priority.md).

## Code notes

### [PULL-13] Cards are gaps, and a unit is listed on every gap it fills

Each gap is a card listing its own candidates: Claret sits under Armorer DPS and Electric DPS. A
gap whose units all sit on a broader gap of the same category folds into it (Attack Depth into
Attack DPS, never Wind into Attack) unless that card would not show them in its first five.
Stunner gaps are by archetype, never element. Pairing gaps are reasons, and cards only for units
no other card lists.

A card's bullets are its own category's: folded gaps and pairings, plus element lines on an
archetype you already play with a real carry ("no Electric DPS" beside Miyabi says why Kafka).
One Top-Tier Banner Agent card lists every banner T0 in banner order, never folds, and keeps every
reason. With no premium support owned, a banner-T0 support joins the support card.

A unit with a verdict anywhere stays listed on every gap card, Low at worst; a dropped unit
takes no card slot. A unit's verdict is its best entry.

In the [priority budget](cards-and-priority.md#priority-budget) a card ranks by the units no
earlier pick placed, so a repeat listing shows the gap without winning a second slot. A banner T0
ranks on the banner card, not on the coverage cards that also list her. A stunner or support slot nobody filled is fresh coverage, like
an archetype. Pinned by recommendations TEST 70 (scenario table) and TEST 51 (d).

### [CODEP-07] A pull that completes an owned codependent's team comes first

Any owned codependent carry worth building on. A case spec whose top case no owned pair meets
opens `team-completion` for a pull that meets it beside one owned unit: "Completes your Phoenix +
Remielle team" (Velina). A plain spec with an unmet need opens it for that need's providers:
"Sunna or Zhao completes your Ye Shunguang team". Candidates must `serve` the carry and be below
T1.5; a `free` one may (Zhao). Scored 90 for a lift of two or more, else 70; it never folds and
ranks first. A declared spec's met ceiling is
not capped by the deduced dependency providers ([CODEP-04](codependency-gating.md#codep-04-a-codependent-value-is-a-priority-ceiling)),
so Remielle reads High beside an owned Phoenix and Velina. Pinned by TEST 70.

### [GAP-10] Weak-coverage words match the tier of the unit you own

"Borderline" means a best owned carry at T2–T2.5 and names it: "Your Ether DPS is borderline
(Zhu Yuan, T2.5)". Between T2.5 and T3 is "far below the meta", with unit and tier. T3 and below (the
starter A-ranks every player owns) are never named: a gap they alone cover says "only A-rank
attack DPS". A stunner reason names the best owned stunner by rank and tier. A gap an unowned
`story` unit closes opens "Until you acquire Pyrois through the story, …" on its own card only;
other cards repeat the plain reason. Pinned by TEST 70.

### [GAP-11] No carry worth building on: the stunner card sits below the DPS cards

An account with no carry worth building on still lacks a stunner, so the Premium Stunner card
stays, but at raw 35 (Low), below every DPS card: "You have no premium stunner yet — the DPS
you pull next will want one, but pull the DPS first".
