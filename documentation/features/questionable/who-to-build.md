# PROPOSAL: Who to build

**Status:** questionable (owner). Nothing is built. It also depends on
[precomputed ratings](../proposed/precomputed-ratings.md), which is itself undecided.

## The idea in one example

A player owns 22 agents: Evelyn, Lighter, Phoenix, Remielle, Roxy, Yanagi, Yidhari, Zhao, four
standard S-ranks and ten A-ranks (*Mid 1* in the sample rosters). They can't raise all 22. The
site would tell them:

> **Build these three teams first.** They give you about 90% of what this roster can do.
>
> 1. Roxy / Pyrois / Zhao
> 2. Lighter / Evelyn / Nicole
> 3. Phoenix / Remielle / Yanagi
>
> **Then:** Piper, Yidhari, Grace.
> **Leave for later:** everyone else.

That is the whole feature: a short, ordered answer to "I own these agents; which ones deserve my
materials?" It asks for nothing beyond the roster the site already stores.

## Why it might be worth having

* **It's the everyday question.** Pulls happen a few times a patch. Materials are spent every day.
* **No page answers it.** Pull Recommendations looks only at agents you don't own. The Tier List
  ranks agents in isolation. Agent Teams needs you to have picked the agent already. Deadly
  Assault needs three bosses, and its answer changes with them.
* **Tier alone gives the wrong answer.** What matters is the team an agent completes and who else
  you own. On Mid 1, Yanagi (T1.5) makes the first three teams and Yidhari (T0.5) doesn't.

## How it would work

1. Take every legal team from the roster with its result on every released boss. These must be
   computed at release time, never in the browser: see
   [precomputed ratings](../proposed/precomputed-ratings.md).
2. Pick the team that raises the roster's overall result the most **per agent built**. The overall
   result is the average best three-team total, no agent shared, over every possible boss trio.
3. Repeat, counting agents already picked as free, until further building adds almost nothing.

So the output is an order of **teams**, not of agents.

### Rejected: ranking agents by what you lose without them

The obvious method removes one agent at a time and measures the drop. It misleads: two agents who
can stand in for each other both look worthless, though you need one of them, and half of a
strong pair looks as valuable as the whole. Building team by team avoids both.

## What a trial on the sample rosters showed

| Roster | Agents owned | Share of full strength from the first three teams |
|----|----|----|
| Mid 1 | 22 | 89% |
| Mid 2 | 21 | 91% |
| Deep 1 | 33 | 82% |
| Deep 2 | 31 | 92% |
| Loaded 1 | 45 | 89% |
| Loaded 2 | 48 | 88% |

**Encouraging:** nine agents carry most of any roster, even one of 48. "You can stop at nine" is
useful, calming advice that no tier list gives.

**Discouraging:** Deep 1's third team is Koleda / Komano / Lucia, ahead of Miyabi and Ye
Shunguang. There is a logic to it: it shares nobody with the first two teams. But few players would
accept "raise Komano (T2.5) before Miyabi", and it may simply be wrong.

**Not useful:** thin rosters (8 to 13 agents). They need nearly everyone, so the list is a
roundabout copy of the roster.

## Reasons not to do it

1. **The site doesn't know who is already built.** Most players asking this have raised six agents
   and want the seventh. Without that input the answer partly repeats what they've done. With it,
   players must maintain a second roster state, close to the per-unit investment input already
   [rejected](../rejected.md).
2. **It assumes the investment it is advising on.** Scores take P6, M6W5 A-ranks and M0W1 carries as
   given. "Build Nekomata" really means "take Nekomata to P6", at a cost the engine can't see.
3. **Cost is invisible.** A support who works at low investment and a carry who needs everything
   count the same.
4. **Bad advice costs more here.** A wrong team suggestion wastes one run. A wrong build suggestion
   wastes weeks of materials.
5. **Every boss counts equally,** including ones that rarely return.
6. **It ignores affection.** Many players build who they like, and this tells them not to.

Reasons 1 and 4 are the serious ones.

## Three sizes

| Size | What the player sees | Weakness |
|----|----|----|
| **A. Core teams** | Only "the three teams that carry this roster" | Doesn't answer "who's next?" |
| **B. Build order** | Core teams, then the next few agents, as in the example | Reason 1 bites hardest |
| **C. Build order with "already built" marks** | B, skipping agents the player ticks | A second roster state to maintain |

## Recommendation

Don't build a page yet. **Size A is the only one worth pursuing now:** it describes the roster
rather than telling the player how to spend, so reasons 1 and 4 mostly fall away. It could be one
line under Roster Health in [pull or save](../pull-or-save.md) instead of a page of its own. The
precomputed file would hold ratings, not scores, and whether ratings are enough to pick core teams
is untested.

Trial it first, like a boss walk: print the three core teams for the sample rosters and have the
owner judge each. If results like Deep 1's look wrong and can't be explained, reject the idea.

## Questions for the owner

1. Is "how to spend materials" something the site should advise on at all? If not, only size A
   survives.
2. Is Koleda / Komano / Lucia a defensible third team for Deep 1, or a sign the method is wrong?
