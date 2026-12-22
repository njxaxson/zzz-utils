# FEATURE: Name the tools by what the player wants

**Status:** brainstorm (owner). Labels and navigation only: no engine, data or page-logic change.
Nothing is decided.

## The problem

The nav names tools by what they compute, not by the question a player brings. Team
Recommendations is the site's answer to Shiyu Defense and other one-off fights, but nothing in its
name says so, and it sits under **More**. Nearly all traffic goes to the five headline links, so a
tool under More is close to invisible.

| Today | What it answers | Where |
|----|----|----|
| Gacha Simulator | "What are my odds of getting X?" | Main |
| Deadly Assault Matchups | "What teams for this DA rotation?" | Main |
| Pull Recommendations | "Who should I pull next?" | Main |
| Agent Teams | "What do I run with X?" / "What would X add?" | Main |
| Tier List | "How good is X, and why?" | Main |
| Team Recommendations | "What beats this particular fight?" (Shiyu, a custom boss) | More |
| Team Builder | "What teams can my roster make, by element?" | More |
| Character Summary | "What does X do?" | More |
| Favorites | "My saved teams" | More |
| Disc Calculator | "How many discs to get this roll?" | More |

## Constraints

* **URLs never change.** Reddit posts, share links, the sitemap and canonicals point at today's
  filenames. Only labels, `<title>`, the `<h1>` and meta descriptions may change.
* The header is one component (`components/header.html`), so a label change happens in one place,
  plus each page's `<title>`.
* The mobile menu has to stay one short list. No mega-menu.
* Players already know "Gacha Simulator" and "Tier List" by name. Don't rename those.

## Ideas to pick from

1. **Rename Team Recommendations to a goal label** and promote it to the main nav: "Custom Fight",
   "Shiyu & Custom Fights" or "Any Boss". The page intro says to use it for Shiyu Defense and
   other weekly fights.
2. **Pair it with Deadly Assault** as an endgame pair, e.g. "Deadly Assault · Shiyu / Custom".
3. **Goal subtitles** under each page title: one muted line, "Use this when…". Cheapest; no
   nav change.
4. **Clearer labels for the rest:** "Pull Recommendations" → "What to Pull"; "Character Summary"
   → "Agent Guide"; "Team Builder" → "Teams by Element".
5. **A cross-link when it's needed:** a single line on Deadly Assault pointing to the custom-fight
   page for Shiyu.

## Questions for the owner

* Does Team Builder still earn its slot now that Agent Teams exists, or should it stay quietly
  under More?
* Should the main nav stay at five links? Promoting one may mean demoting another.
* Which word do players actually use for the Shiyu-style fight: "Shiyu", "custom", or something else?
