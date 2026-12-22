# Rejected features

Ideas the owner has considered and turned down. **Read this before proposing anything.** An idea
here is settled; re-pitch it only if the reason given no longer holds, and say which part changed.

## Standing reasons

Most rejections come down to one of these:

* **Upkeep:** this is a one-maintainer hobby site. Anything that needs updating more often than
  once per patch (rotations, schedules, dates) won't be maintained.
* **Traffic:** a few hundred visits a month. Features that only pay off at scale (virality,
  fine-grained analytics, A/B anything) are premature.
* **Spam:** anything that lets strangers send data to the owner from the site attracts bots.
* **Screen space:** result layouts are tightly tuned. New chrome on every card is clutter.
* **Scoring cost:** the full corpus is expensive. Open-ended what-if scoring doesn't scale.

## The list

| Idea | Why not |
|----|----|
| In-site bug reports, feedback forms, or "report this result" links that prefill an issue | Bot magnet. Players already report on Reddit and HoYoLAB with a roster share link, which reproduces the issue exactly |
| More or finer analytics | Google Analytics already tracks the site, and traffic is too low for finer data to change any decision |
| Current Deadly Assault rotation preset, banner dates, or any schedule data | Rotations change every two weeks; the site ships once per patch |
| A dedicated Shiyu Defense tool | Shiyu reflavors bosses and locks its buffs week to week. The generic custom fight on Team Recommendations is the practical answer |
| Connecting the Gacha Simulator to units, banners or Pull Recommendations | It is the most used tool because it is generic and objective. It needs nothing from the rest of the site |
| A data-version stamp on results pages | The version is implicit (newest agents, preview agents, available bosses), and every patch gets a Reddit/HoYoLAB post |
| Showing boss mechanics (`weak`, `control`, `chainParry`, `assists`, `favored`, boss debuffs) | The game shows most of this already, and players don't need it to trust a ranking |
| Showing every kit field on Character Summary | Only Counter Assist earns a place. The rest (`luminize`, `stunless`, `scaling` keys…) is engine vocabulary, not player vocabulary |
| "How to read this" justification on results pages | Results match common wisdom, so they don't need defending. Justification belongs on the Tier List, which is deliberately contrarian |
| "Beta kit" disclaimers on preview agents | Preview content shows only behind `?preview=true`, which players don't know about |
| Merging `displayText` with tier notes | Different voices on purpose: `displayText` is whimsical colour, tier notes are reasoned placement |
| An `available: false` gating workflow for upcoming bosses | `spec-boss.mjs` already previews a boss before it ships |
| Wind and lumen element ladders; sub-DPS on element ladders | Too few primary DPS agents to make a ladder. Element ladders rank primary DPS only |
| Per-unit investment inputs (mindscapes, W-Engines, levels) feeding the scorer | Open-ended what-if scoring; the engine assumes one fixed investment level. (The [W-Engine priorities](deferred/w-engines.md) page is separate: no engine input) |
| Share images and other virality features | Traffic doesn't justify them |
| Badges on every result card (archetype and similar) | Clutter |
| Search boxes and other typing-centric UI | Doesn't fit a tap-and-pick site |
| Tooling that just wraps existing tooling (a `test-all` script, and so on) | The verification loop is already one command line |
