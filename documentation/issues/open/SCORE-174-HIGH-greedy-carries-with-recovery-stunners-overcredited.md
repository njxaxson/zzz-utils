---
id: SCORE-174
title: Greedy-3 carries beside a recovery-supplying stunner look over-credited (Yixuan, Miyabi, Sunbringer, Evelyn)
priority: high
area: scoring
status: open
opened: 2026-11-26
tags: [SCAL-03]
related: [SCORE-172-HIGH-sigrid-twenty-under-yixuan-on-marionettes.md, SCORE-169-MEDIUM-sunbringer-overcredited-on-revenant.md, SCORE-171-MEDIUM-blasphemer-still-needs-its-shill-intensity-escape-hatch.md]
---

## Symptom

Owner hypothesis from the post-shill-round walk (2026-11-26), "a consistent pattern": the carries that
keep pulling ahead of their peers are the `scaling.greedy: 3` ones, played beside a stunner that
supplies stun recovery. The suspect is the greedy-window credit ([SCAL-03], `canExploitLongWindow`).

Data (2026-11-26):

* **`greedy: 3`:** Yixuan, Miyabi, Sunbringer, Evelyn and Remielle.
* **Recovery suppliers:** Nangong 3, Lighter 3, Norma 2, Roxy 2, Dialyn 2.
* **Every over-credit flag in the walk is a greedy-3 carry, and each one's best line uses a recovery
  stunner:**

| Carry | Walk flag | Best line |
|----|----|----|
| Yixuan | Over-credited across boards (SCORE-172); Excellent on Thrall and Hunter off-element | Dialyn |
| Miyabi | Fiend: Nangong/Miyabi/Yuzuha Excellent, owner expects Great; profiles 8–10 mildly high | Nangong |
| Sunbringer | Over-credited off-element on UCC, Priest, Thrall, Revenant and Pompey (SCORE-169/171) | Norma or Roxy |
| Evelyn | "So relatively high in lists" (owner) | Norma |

## Reproduction

Trace any best line above with `--debug` and read the greedy recovery and window-extension credit.
Then compare the same carry with a non-recovery stunner (e.g. Ju Fufu).

## Diagnosis

Not investigated. If it holds, trimming the greedy-plus-recovery credit should:

* bring Yixuan back toward Sigrid on Marionettes (SCORE-172), and back under Season 3 carries
  generally;
* deflate the over-credited Miyabi lines (Fiend);
* address part of Sunbringer's over-credit (SCORE-169), and so possibly the Blasphemer escape hatch
  (SCORE-171);
* narrow Evelyn's lead over non-greedy peers. **Owner: if Evelyn is Great, Banyue should be too.**
  On Thrall, Evelyn's best is 318.9 Great and Banyue's 313.3 Good. If greedy is not the cause, the
  tier-shift direction on SCORE-171 is.

**Nightmare (walk, 2026-11-26):** Norma/Evelyn/Astra 345.1 Great, about 5 bands over Claret 308.6. Owner: a very
significant red flag, and more Evelyn over-credit. Expected: Great is Severian, Sunbringer and Nekomata only.

**Sweeper (walk, 2026-11-26):** Nangong/Miyabi/Yuzuha 376.5 sits over Kafka/Remielle/Vivian 373.8. Owner: Kafka/Vivian/Remielle
should be ahead. Nangong/Miyabi is still a banger here (super-easy clears), so Excellent is warranted, but it
should come second. More Miyabi over-credit; the owner expects it to fall into place with the greedy fix.

**Horizon (walk, 2026-11-26):** Roxy/Sunbringer/Robin 366.2 and Nangong/Miyabi/Astra 354.1 are both Excellent. Owner: way
too high; neither would be Excellent here. The greedy pattern again.

**Revenant (walk, 2026-11-26):** Norma/Evelyn/Sunna 362.2 Excellent (fire, off-element). Owner: Evelyn is definitely not in the
Excellent class here. Sunbringer 373.1 and Yixuan 358.8 Excellent are the known pattern.

**Carried over from SCORE-169 and SCORE-171 (closed 2026-11-26):**

* Sunbringer's general over-credit off her best bosses.
* On Pompey, Norma/Sunbringer/Robin 411.7 still leads Phoenix/Remielle/Velina 382.7 by about 4 bands; the
  owner wants Phoenix ahead. The tier shift moved Phoenix only +3.4, so the gap is on Sunbringer's side.
* The Blasphemer margin without the escape hatch is thin (Phoenix 434.5 vs Sunbringer 433.0). A greedy fix
  that trims Sunbringer should widen it.

Remielle is also greedy 3, but she hasn't been flagged; check that a fix does not bury her lines.

## Resolution

-
