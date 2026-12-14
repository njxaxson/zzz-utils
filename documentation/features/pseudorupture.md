# FEATURE: Pseudorupture

**Status:** accepted, not yet specified. The owner will describe the design in a separate thread;
this file holds the motivation until then. Nothing is built.

## The problem

Wandering Hunter disqualifies non-rupture carries (`shill`: attack, anomaly and armorer all −2).
Some of them are still decent desperate options there, because heavy defense shred or penetration
makes up much of what rupture gets for free:

* **Supports that shred or pen:** Trigger and Nicole (`debuffs.defense`), Rina (`buffs.pen`).
* **Carries that shred or pen on their own:** Sunbringer, Yanagi.

On Hunter this used to matter little: those carries were off-element, and Komano, being close
enough to on-element, was the better fallback. Sunbringer changes that. She is fire, one of Hunter's
weaknesses, and she brings her own shred:

* Sunbringer alone: −20% defense.
* With Nicole (an easy join through Robin): another −40%, so −60% in total.
* With Trigger or Nicole in place of Robin: up to −85% in total.

[CONFIRM: the shred percentages, and how Trigger's and Nicole's shred stack, before any of them is
encoded or quoted]

Shred on that scale closes much of the gap that the anti-non-rupture rating exists to model, so a
flat disqualification undersells these teams.

## Known gaps in today's data

* Sunbringer has no defense-shred annotation in `units.json`; her shred is unmodeled.
* Yanagi's `scaling.pen` is a scaling need, not a shred she provides.

## Open questions (for the owner's design)

* Is a pseudorupture team still disqualified, rated down, or rated on a separate curve?
* What shred/pen threshold qualifies, and does it count carry and support sources the same way?
* Does it apply only to Wandering Hunter, or to every boss with a rupture-only rating?
