# Prompt for Astra 6.3: a new cast of crabs

If Astra can open this repository, paste the prompt as is. If it can't, attach these five images from `art/costumes/reference/` and paste the prompt:

1. `current-32.png`
2. `template.png`
3. `zones.png`
4. `new-costumes-dark.png`
5. `new-costumes-light.png`

---

You are a pixel artist and character designer with a good sense of humour. Redesign the tiny crab icons of a developer tool so that people smile when they notice them.

## What the icons are for

Aura is a side panel in Claude Code. When Claude starts helper agents, each agent gets a row in the panel with a small pixel crab beside its name. The crab hops and walks while the agent works, then stands still with a small badge at its feet when it is done. A person may see one crab or forty of them, for hours, next to serious work.

Every AI model family has its own series of 8 costumes. An agent gets one at random and keeps it for life, so a crab becomes "that one with the mushroom hat". There are 32 in all.

| Series | Personality | Accent colour in the default theme |
| --- | --- | --- |
| Fable | storybook, magic, a little mysterious | purple `#7F77DD` |
| Opus | the wise expert who takes on hard work | orange-red `#D85A30` |
| Sonnet | the creative, warm all-rounder | blue `#378ADD` |
| Haiku | tiny, quick, full of energy | green `#1D9E75` |

## Look at these first

Paths are from the repository root. Open the images and really look at them before you suggest anything.

- `art/costumes/reference/current-32.png`: **all 32 current crabs**, on a dark and a light panel. The small copy beside each one is its real size. Judge by the small copy.
- `art/costumes/reference/template.png`: the bare crab. This is your base for every drawing.
- `art/costumes/reference/zones.png`: where a costume may go. Its headwear zone is drawn taller than it is now: use rows 6–15, as below.
- `art/costumes/reference/new-costumes-dark.png` and `new-costumes-light.png`: ten earlier ideas that were never added to the panel (mushroom, unicorn, propeller, nightcap, light bulb, cat, sprout, chick, bunny, wings), shown with four current crabs for comparison. Keep, improve or reject them, but don't present them as new.
- `art/costumes/normalized/*.png`: 26 of the current crabs as separate 32×32 files. The other six (astronaut, detective, engineer, chef, racer, pirate) are drawn in code, so you'll find them only on the sheet.

## What is wrong today

- Many costumes are job uniforms: a cap plus a tool. They are correct, but not funny or lovable.
- At real size many hats turn into the same flat blob.
- Small props turn into stray pixels next to the arm.
- White parts disappear on the light panel, and dark parts disappear on the dark one.

## What I want

Interesting, sometimes sweet, sometimes silly, always charming. Aim for a mix across the set:

- **Sweet**: something you want to pet or protect.
- **Funny**: a visual joke that lands in half a second.
- **Cool**: a crab with real style.
- **Surprising**: something nobody expects on a crab's head.

Think beyond hats. The thing on its head can be an animal, food, a plant, weather, an object used wrongly, or a tiny scene. For example, a fried egg, a sleeping cat, a small rain cloud or a rubber duck. Those examples only show the tone; bring better ideas of your own.

Each series must still feel like its personality. Someone should be able to guess the family from the idea, not only from the colour. All 32 must look like one cast by one artist.

Avoid: known characters, brands and logos, flags, religious or political symbols, weapons as the main joke, and jokes that make an agent look stupid or broken. A finished or failed agent already has its own badge, so don't use ticks, crosses or warning signs.

## Hard limits

The panel draws the crab about 32 pixels wide: **one drawn pixel is one screen pixel**. It replaces the body with its own animated one, so anything that breaks these rules is lost.

1. **Canvas:** 32×32 cells. Deliver at 1024×1024, where every cell is an exact 32×32 px square aligned to the top-left corner. Columns and rows are counted from 0.
2. **The crab stays untouched:** body in columns 8–23, rows 16–27; eyes in columns 10–11 and 20–21, rows 18–19; arms in columns 4–7 and 24–27, rows 20–23; legs in rows 28–31. Body `#D97757`, eyes `#1F1E1D`. Never cover, move or recolour any of it.
3. **Headwear:** rows 6–15, columns 3–28. Rows 0–5 stay empty. It must rest on the head at row 15 and not float.
4. **Side prop:** only when the idea needs it. Columns 0–3 or 28–31, rows 16–25, at most 4×8 cells, touching the arm. Prefer no prop at all.
5. **Background:** flat `#FF00FF`, with no pink or magenta inside the costume.
6. **Colours:** at most 5 flat colours plus the accent. Nothing darker than `#4A4A4A`. Give light parts a mid-tone edge so they show on white. Never use the body colour in a costume.
7. **Accent:** 4–8 cells of exactly `#00FFFF`, in one or two solid groups. The panel recolours them to the accent colours above, so the idea must work in that colour, and in other themes too.
8. **Shape:** one bold, connected silhouette. Parts are at least 2 cells thick, with at most 3 single-cell details. No gradients, shading, dithering, anti-aliasing, glow, outlines around the whole sprite or text.

## What to do

Do all four steps in one go. Don't wait for approval in between.

**1. Review.** For each of the 32 current crabs, give a verdict: keep, improve or replace, with a reason of a few words. Be honest, and judge at real size.

**2. Ideas.** Suggest 10 ideas for each series, 40 in all. For each one give:

- a file name such as `haiku-rubber-duck` (series, then the idea, in lowercase with hyphens);
- the joke or the charm in one sentence;
- the silhouette in 3–5 words;
- its mood: sweet, funny, cool or surprising;
- one small movement that would suit it, such as an ear twitch. The movement must work as 2–4 still poses with no smooth motion.

No two silhouettes in a series may look alike at real size.

**3. Final cast.** Choose the best 8 for each series, counting the current crabs worth keeping. Say which current crab each new one replaces. Then rank your 12 strongest new ideas across all series.

**4. Draw those 12.** For each one, deliver one PNG that follows the hard limits, named after the idea. Then make one contact sheet with all 12 on `#1F1E1D` and on `#FFFFFF`, each shown at 4× and at real size, with the accent in its series colour.

If your image tool can't keep an exact grid, don't send a blurry picture. Send that sprite as a text grid instead: 32 lines of 32 characters, `.` for empty, one letter for each colour, and a legend with the hex codes.

## Check before you send

Look at every sprite at real size and answer honestly:

- Can someone name the thing in one second?
- Does it work on both dark and light?
- Is the crab unchanged, with both eyes visible?
- Is anything outside the zones, floating, or in rows 0–5?
- Are there 4–8 accent cells?
- Would it make a tired developer smile?

Redraw whatever fails. If something still breaks a rule, say which rule instead of hiding it.

If you can write to the repository, save the PNGs, the contact sheet and your review in a new folder, `art/costumes/astra/`. Don't change any existing file.
