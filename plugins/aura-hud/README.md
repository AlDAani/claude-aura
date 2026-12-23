# aura-hud

A Claude Code mod: a live panel of the subagents a session runs.

```
/plugin install aura-hud --marketplace AlDAani/claude-aura
```

- **Agents panel**: opens by itself when subagents start working, and once per batch: closed, it stays closed until the next batch, and `/hud` opens it again at any time. It shows the cost and tokens of the agents it lists, the cost of the whole session (the main thread and every subagent, the figure `/cost` shows), and how full the main session's context is, in red from 80%; right after a compaction or `/clear` it shows an estimate of the new size until the next response measures it. Once agents on more than one model have spent something, a bar under the totals splits the agents' cost by model. It lists running and finished subagents with the model in a chip of its own color, effort, task progress, context and estimated cost, and how long a finished one took, and planned ones when a skill reports a plan through the tools below. Agents a workflow starts sit together under the workflow's name, each workflow in a color of its own taken from the tier palette. Its header says how many of its agents are still running and how many failed, and sums their cost; in the desktop app it also counts the finished ones, and in the terminal it gives the number of agents in all. In the desktop app the header also draws one segment per agent in a full-width bar (finished ones first, then failed ones in red, then running ones faded) and a rail joins the workflow's agents; in the terminal it shows a ■ per agent in launch order, colored by status. A workflow that works in phases (its agents labelled `check:…`, `verify:…`, matched to the `phases` its script lists, else named by the label) splits its agents under a heading per phase, in the script's order, with how many of them have finished and a dot per agent; the agents' titles drop the phase label, and in the desktop app the header's bar leaves a gap between phases. A running workflow is open and a finished one folds to its header; clicking the name opens or closes it. The Running, Finished and Planned headers fold their sections the same way (▾ open, ▸ folded), and a folded section still says how many of its agents failed and what they cost. **⊟ Compact**, at the top right, shrinks the panel: in the desktop app to one line, a crab per agent with a small badge at its feet (a live dot while it runs, a check when it is done, a cross when it failed), then the totals, with the context in red once it is hot; in the terminal to the title and totals with a line of status marks, one per agent, under them; **⊞ Expand** brings the list back. In the desktop app a click anywhere on a subagent's row, the one marked **›**, opens its history in the panel, and the row lights up under the pointer; a click anywhere on a workflow's header opens or closes it. In the terminal the title itself opens the history. The history opens with the agent's cost, context, tokens and time, then its brief, its final report, and a timeline of what it wrote and its tool calls (for a workflow's agent, read from the transcript Claude Code saves on this computer): commands under the agent's own description of them with their outcome, edits with the lines they added and removed, reads with their length, repeats folded and errors in red; a running one opens at its latest step and fills in as it works, a finished one opens at the top, and ← Agents goes back to the list. Working crabs hop and walk on a 4.8-second loop in whole-pixel steps, each agent at its own point in the loop, so they never jump back to the start together, and the original six costumes also animate their props: the astronaut floats, the detective sweeps the magnifier, the engineer turns the wrench, the chef tosses the omelette, the racer runs with a fluttering flag. `prefers-reduced-motion` stops them. The panel lists the 40 newest finished runs.

Each Fable, Opus, Sonnet and Haiku agent (a Mythos one dresses as a Fable) gets one of eight costumes when it starts and keeps it for its lifetime. Unknown models use the plain crab. Twelve of them, drawn by Astra, also act while their agent works: the duck lifts its tail, the bulb flickers, the mushroom opens a second pair of eyes. The costumes ship as compact pixel runs in `hooks/lib/generated-costumes.ts` and `hooks/lib/generated-poses.ts`; the importers, the 32×32 sprites, the prompt set and a light/dark contact sheet live in `art/costumes/` at the root of the repository, outside the installed plugin. To rebuild from generated PNGs, run `node art/costumes/import-costumes.mjs <folder>` from the repository root; `node art/costumes/import-poses.mjs [folder with atlas.json]` rebuilds the ones with poses.

## Palettes

`/look` picks the palette the panel draws with:

| `/look` | Palette |
| --- | --- |
| `auto` (default) | Follows the Claude Code theme: ChatGPT Dark or WebStorm Islands Dark while a theme of that name is active, Claude otherwise. |
| `claude` | The original lavender and clay. |
| `chatgpt` | ChatGPT Dark: neutral greys and a white accent. |
| `webstorm` | WebStorm Islands Dark: a blue accent and WebStorm's syntax colors for the tiers. |

Each palette has a light and a dark variant that follow the system appearance. Setting a palette opens the agents panel so you can see it. `/look` recolors only the panel: Claude Code's own colors come from its theme, picked in `/theme` in a terminal, and the Claude desktop app keeps its own colors.

## Tools it adds

Two tools an orchestrating skill and its worker subagents can call; no agent calls them unless a skill tells it to:

- `mcp__aura-hud__progress`: reports the plan, phase and accepted tasks, shown as the panel's title and its Planned section.
- `mcp__aura-hud__step`: a worker reports its own steps (`done`, `total`, `note`). Only a worker that reports steps gets a progress bar; any other running agent shows its live dot and its hopping crab.

An agent's cost is an estimate, not a bill. Where Claude Code keeps a cost for the agent itself, the panel shows that figure, which counts fast mode, long prompts and search fees. A workflow's agents and older versions of Claude Code have none, so there it comes from token counts and a built-in table of Anthropic prices (`hooks/lib/model.ts`, checked against the pricing page on 2026-12-23, Opus 5.6 and Sonnet 5.6 included), which knows neither fast mode nor search fees. The session tile is Claude Code's own running total, the same figure `/cost` shows.

## What it reads and keeps

It reads what Claude Code hands every mod: subagent and workflow launches and their token usage, compactions, and the `theme` setting for `/look auto`. It changes no settings. It keeps the panel's data in the session's state, and the `/look` choice in its own plugin store. It sends nothing anywhere and runs no commands.

## Development

`claude plugin test plugins/aura-hud` runs the tests in `tests/`. The hooks module is `hooks/register.tsx`; drawing, palettes and pricing live in `hooks/lib/`, the panel and bar trees in `hooks/views/`.

Install instructions are in the [repository README](../../README.md).
