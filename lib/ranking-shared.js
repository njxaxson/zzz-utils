// The boss lists the Miyabi ladders run on, used by more than one ranking suite.

import { assert, withBosses } from './scoring-test-utils.js';

export function makeLadderBosses(bosses) {
    // TESTS 98-101: Miyabi's composition ordering — PARTIALLY RED BY DESIGN
    // Encodes owner-stated, game-grounded expectations; some are committed red on purpose as a
    // pinned specification, not a bug — a green suite here would mean the expectations had been
    // quietly weakened.
    //
    // Scores are only comparable within one boss (see ../engine/reading-scores.md), so the
    // ladder is evaluated per boss, in a silo, against four matchups chosen so the two axes that
    // matter here vary independently:
    //
    //   Butcher      anomaly-shill  +  ether/ice weakness
    //   Marionettes  no shill       +  ether/ice weakness
    //   Girtablullu  anomaly-shill  +  effectively neutral to every unit involved
    //   Neutral      the synthetic true-neutral control
    //
    // An ordering that holds on all four is not an artifact of either axis.
    const LADDER_BOSSES = ['Butcher', 'Marionettes', 'Girtablullu', 'Neutral']
        .flatMap(f => withBosses(bosses, f));
    assert(LADDER_BOSSES.length === 4,
        `ladder fixture broken: expected 4 bosses, resolved ${LADDER_BOSSES.length} (${LADDER_BOSSES.map(b => b.name).join(', ')})`);
    // The bosses whose element favours the Miyabi/Nangong lines, and the only ones where the FULL
    // ladder order is asserted. Below the top two the order is boss-conditional by owner ruling —
    // see RP27 part 2.
    const STRICT_LADDER_BOSSES = ['Butcher', 'Marionettes'].flatMap(f => withBosses(bosses, f));
    assert(STRICT_LADDER_BOSSES.length === 2,
        `strict ladder fixture broken: expected 2 bosses, resolved ${STRICT_LADDER_BOSSES.length}`);

    return { LADDER_BOSSES, STRICT_LADDER_BOSSES };
}
