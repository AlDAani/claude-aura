# Ten new costumes: prompt pack for ChatGPT

This pack adds ten new costumes: cute and minimal, headwear only, with no floating props. Each one replaces a sprite that doesn't read at real size. The base rules are in `BRIEF.md`. This pack is stricter: one bold silhouette, at most 5 colours, and nothing floating.

`new-costumes-dark.png` and `new-costumes-light.png` show pixel mocks of all ten, drawn through the panel's real `crab()`, at 8× and at real size. `targets/<file>.png` holds the same layouts at 1024×1024 on magenta, in the template's coordinates.

## Review of today's 32 costumes at real size

13 keep, 9 fix, 10 replace. The problems that repeat:

- The importer squashed headwear from 16 rows to 10, which turned visors, laurels and caps into dither.
- Props float 1–2 px away from the arm (gavel, scalpel, baton, guitar, skateboard).
- `#202020` hats and headphones vanish on the dark panel, and white wigs vanish on the light one.
- Pixels in the old Sonnet blue `#2f7de1` leak into other series.
- A lighter skin row appears under several hats.

| Costume | Verdict | Why |
| --- | --- | --- |
| fable-wizard, fable-astronaut, fable-royal | keep | Strong silhouettes. The wizard's `#400080` is dark on the dark panel. |
| fable-knight, fable-oracle, fable-dragon | fix | Noisy visor; the hood reads as a flat cap and the orb floats; the helm is busy and the horns vanish on light. |
| fable-alchemist, fable-stargazer | replace | 10 colours and neon `#20ff00`; a second navy hat with a telescope that floats. |
| opus-detective, opus-engineer | keep | The detective is the best of the set. The wrench floats about 2 px. |
| opus-surgeon, opus-captain, opus-scientist | fix | The scalpel is a loose stick; the spyglass is a striped "battery"; the test tube is a grey slab. |
| opus-professor, opus-judge, opus-conductor | replace | The board is invisible on dark; the wig reads as a cloud; the top hat is invisible and the baton floats. |
| sonnet-chef, sonnet-painter, sonnet-gardener, sonnet-photographer, sonnet-dj | keep | The chef hat needs a grey edge; rejoin the brush; drop the 3-pixel record. |
| sonnet-poet, sonnet-barista | fix | The laurel reads as a bush; the cup reads as a thumb. |
| sonnet-musician | replace | The headphones are invisible, skin shows between the cups, and the guitar floats. |
| haiku-racer, haiku-pirate, haiku-courier | keep | They read well. Remove one pink pixel from the courier. |
| haiku-surfer | fix | 48 px are in the old Sonnet blue; map them to the accent. |
| haiku-skater, haiku-ninja, haiku-sprinter, haiku-pilot | replace | Dithered cap and a broken board; the band is invisible; a flat bar; striped noise and a floating scarf. |

## The ten

| File | Replaces | Silhouette |
| --- | --- | --- |
| `fable-mushroom.png` | fable-alchemist | wide dome |
| `fable-unicorn.png` | fable-stargazer | single spike |
| `opus-lightbulb.png` | opus-professor | small bulb on a stem |
| `opus-nightcap.png` | opus-judge | cap flopping to one side |
| `opus-propeller.png` | opus-conductor | dome with a T on top |
| `sonnet-cat.png` | sonnet-musician | beanie with two ears |
| `haiku-sprout.png` | haiku-skater | two leaves on a stem |
| `haiku-chick.png` | haiku-ninja | round critter |
| `haiku-bunny.png` | haiku-sprinter | two tall ears |
| `haiku-winged.png` | haiku-pilot | wings sweeping out to the sides |

## First message

Attach `template.png` as Image 1 and `examples.png` as Image 2. You can also attach `targets/<file>.png` as Image 3. Paste the text below with `{COSTUME}` replaced by a line from the next section.

```text
Pixel-art game sprite on a 32×32 grid, rendered at 1024×1024: every sprite pixel is an exact 32×32 px square aligned to the grid from the top-left corner. Count grid cells, not image pixels.

Image 1 is the exact base. Image 2 shows the style only. If there is an Image 3, it is a rough layout target for this costume: keep its size and placement, and make it cleaner and cuter.

Keep the base crab pixel for pixel: body #D97757 in columns 8–23, rows 16–27; eyes #1F1E1D in columns 10–11 and 20–21, rows 18–19; arms in columns 4–7 and 24–27, rows 20–23; four legs in rows 28–31. Do not redraw, move, resize, recolour, shade or cover any of it. Both eyes stay fully visible.

Add this costume: {COSTUME}

Placement (hard rules):
- Headwear only in rows 6–15 and columns 3–28. Rows 0–5 stay pure magenta. The headwear's bottom row is row 15 and rests directly on the head. That row is the headwear's own colour, never orange, skin or body colour. Do not raise, extend or redraw the head.
- No held prop unless the costume line names one. Nothing floats: no sparkles, stars, bubbles, notes or loose pixels anywhere. Every costume pixel connects to the rest of the costume.
- Nothing overlaps the body, eyes, arms or legs.

Colour (hard rules):
- Background: one flat pure magenta #FF00FF everywhere outside the character. No pink, rose, magenta or pink-purple anywhere in the sprite, not even on edges.
- Use only the hex colours named in the costume line: at most 5 costume colours plus the accent.
- Accent: exactly 4 to 8 pixels of pure #00FFFF, in one or two small solid groups, exactly where the line says. No other cyan, teal or light-blue pixels.
- No black or near-black (nothing darker than #4A4A4A) and never #1F1E1D in the costume. Light colours always sit next to a mid-tone edge so they read on a white panel.
- Flat colour only: no anti-aliasing, gradients, shading, dithering, texture, glow, shadow, outline around the whole sprite, text, border, frame or ground.

Readability at 1:1 (about 33×29 screen pixels):
- One bold, simple, front-facing silhouette that reads as the named thing at a glance. Cute and soft, minimal detail; fewer pixels is better (about 30–70 costume pixels).
- Every part is at least 2 pixels thick, except at most 3 single pixels for tiny eyes or highlights.

Output exactly one 1024×1024 PNG with one crab and nothing else.
```

## Next messages in the same chat

Start a new chat after every 4 images, because the style drifts.

```text
Same template, same rules, same style. New costume: {COSTUME}
```

## Costume lines

1. `fable-mushroom.png`: a round red toadstool cap (#C8323C) sitting on the head like a hat, 20 columns wide (columns 6–25) and 5 rows tall (rows 10–14), with two 2×2 cream spots (#F2E6C8) on its sides, one 2×2 #00FFFF spot at the top centre, and a 1-row cream underside (#F2E6C8) on row 15 resting on the head
2. `fable-unicorn.png`: a single upright unicorn horn standing in the centre of the head, cream (#F2E6C8) with two 1-row gold stripes (#E8B83A), 2 columns wide at the tip (row 7) and 6 columns wide at the base (row 15), plus a small 3×2 forelock tuft in #00FFFF touching the right side of its base on rows 14–15
3. `opus-lightbulb.png`: a small upright light bulb standing on the centre of the head: round pale-yellow glass (#FFF1B0) with a 1-pixel gold edge (#E8B83A), 6 columns wide and 5 rows tall (rows 8–12), a 2×2 #00FFFF filament in its middle, on a 4-column screw base in rows 13–15 (grey #8C8C94 with one dark-grey #5A5A64 ring) that rests on the head
4. `opus-nightcap.png`: a floppy red-and-cream sleeping cap: a 2-row cream cuff (#F2E6C8) across the whole head on rows 14–15, a red (#C8323C) cap above it with one cream stripe, its long tip flopping over to the right and hanging down beside the head, ending in a 3×2 #00FFFF pom-pom at about rows 13–14, columns 25–27
5. `opus-propeller.png`: a propeller beanie: a 4-row dome (rows 12–15) of alternating 4-column red (#C8323C) and mustard (#E8B83A) panels, a 2-column grey stem (#8C8C94) on top (rows 10–11), and two flat 4-pixel propeller blades in #00FFFF on row 9, either side of a 2-pixel dark-grey hub (#5A5A64)
6. `sonnet-cat.png`: a soft grey knit beanie (#8C8C94) with a 2-row dark-grey cuff (#5A5A64) on rows 14–15 and two small pointed cat ears on top, one at each side, each ear 4 columns wide and 3 rows tall (rows 8–10), with a dark-grey outer edge and a 3-pixel #00FFFF inner ear
7. `haiku-sprout.png`: a tiny two-leaf sprout growing from the top centre of the head: a 2-column dark-green stem (#4E7A2A) from row 11 to row 15 (2 columns wider at row 15 where it meets the head), and two flat leaf-green leaves (#7DB043), each 4×2, angling up to the left and right on rows 8–10, with a 2×2 #00FFFF bud between them
8. `haiku-chick.png`: a round baby chick sitting on top of the head: yellow (#F5C842), 8 columns wide and 6 rows tall (rows 10–15), two 1-pixel dark-brown eyes (#3A3430), a 2×1 orange beak (#E89A2A), a tiny 1×2 tan wing (#B8925A) on its right side, and a 3-pixel #00FFFF tuft on its head (rows 8–9)
9. `haiku-bunny.png`: a dark-grey headband (#5A5A64) 2 rows tall on rows 14–15 with two upright bunny ears standing straight up and apart, each 3 columns wide and 7 rows tall (rows 7–13), light-tan outer ear (#D8CBB5) with a 1-column #00FFFF inner stripe 4 rows long
10. `haiku-winged.png`: a dark-grey headband (#5A5A64) 2 rows tall on rows 14–15 with a 2×2 #00FFFF gem at the front centre, and two small cream feathered wings (#F2E6C8 with a tan #B8925A lower edge) sweeping up and out from the band's ends, each wing 6 columns wide and 4 rows tall (rows 10–13), the left one reaching column 3 and the right one column 28

## Redo the image if

- any costume pixel is in rows 0–5, or the headwear's bottom row isn't row 15;
- a pixel floats, or a prop doesn't touch the arm;
- the cyan count isn't 4–8, or there is any pink or extra cyan;
- the crab changed, or an eye is covered.

Deliver the files the way `BRIEF.md` describes: `--partial` imports only the new PNGs and keeps every other costume. Headwear drawn in rows 6–15 goes in 1:1, and the import warns when it has to squash headwear that starts higher or finds more than 8 accent pixels. Then swap each name into its slot in `COSTUMES_BY_MODEL`.
