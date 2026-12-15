# Who is a pull

Gap candidates are unowned limited S-ranks, narrowed here before any gap ranks them. Every rule in
this doc has a recommendations test.

## Code notes

### [PULL-09] Never a pull, narrow pulls, and who suggestions are built on

`units.json` `acquisition` lists how a unit can be had without a banner
([unit object](../data-model/unit-object.md)).

* **Never a pull:** `loss-pool` (Caesar, Yanagi, Zhu Yuan), `starter` (SAnby, Jane Doe, Hugo), and
  anything at T2 or below. `shop` changes nothing.
* **Narrow pulls:** T1.5 and `free` holiday units appear only in pairing gaps (synergy,
  mechanical synergy, partner ladder, codependency partner): Orphie beside Trigger + SAnby, Zhao
  for Ye Shunguang without Sunna. A `free` unit at T1 or better also stays in an ordinary gap
  when it is the best legal fit there for an owned carry: Robin for Claret.
* **Never the basis:** an owned unit at T2 or below is never the reason for a suggestion. The
  synergy, support and stunner detectors look past it (falling back to every carry only when
  the roster has no better one).
* **Titles earn no order.** Candidates sort by tier, then fit. Only the Depth gap's titled-T0
  bypass [GAP-08] still reads the tag.
* **Flex 2+ joins.** A unit with `flex` ≥ 2 may be the third of any pair that joins both ways,
  and may join a pair as one of the two ([roster FLEX](../ux/roster-flex.md)).
* **One legality rule.** Every stunner, support and free-unit check uses `serves`
  ([PULL-07](pull-engine.md#pull-07-who-can-play-together-is-decided-by-legal-teams)), against the
  owned carries worth building on. "Can't join" means no legal team with what you own; otherwise
  an owned stunner "isn't enough coverage" (Nangong beside Sunna). A support is kept within 50%
  of the best fit for the carry: Lucia leads for Yixuan, never for attack; no Nangong for Zhu Yuan.
* **A-ranks are never pulls**: a banner's featured A-rank can be chosen at any time.

Rejected: a flat T1.5 ban (drops Orphie beside Trigger + SAnby); banning `free` units outright
(drops Zhao and Robin, the cases the owner wants).
