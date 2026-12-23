# Aura · Encore

[Watch the cast](cast.gif) or [compare the 1× and 4× drawings on dark and light](contact-sheet.png).

The four columns follow the same order in both previews.

| Fable · magic | Opus · machines | Sonnet · little gifts | Haiku · spring |
|---|---|---|---|
| A wizard’s hat answers the wand. | A toy train travels two pixels. | A heart beats twice. | One folded ear hears the carrot. |
| A mushroom opens a second pair of eyes. | A bulb warms back up. | Two notes take turns leading. | A sprout dips and springs back. |
| The moon rocks in its cradle. | A robot checks both sides. | The sail catches the wind. | A duck lifts its tail. |

Wizard is a redraw of the current costume. Mushroom, light bulb, bunny and sprout revisit earlier concept sheets. The heart, sailboat, notes, moon and duck use familiar motifs from the brief or recent pitches. The twelve masters are new drawings.

## Files

- **icons/** contains transparent 32 × 32 PNGs with the default family accents applied. Use these for static previews.
- **masters/** contains 1024 × 1024 PNGs at 32 pixels per cell. The background is #FF00FF and the accent slot is #00FFFF.
- **motion/atlas.png** has 12 columns and three rows of 32 × 32 cells with the same key colours. Row zero holds the idle costumes. Use the other rows for the alternate poses.
- **motion/atlas.json** maps each character to a zero-based column, accent and 24 row selections. Hold each for 200 ms and repeat after 4.8 seconds. For reduced motion, stay on row zero.
- **cast.gif** previews the costume changes with staggered hops. The hops move each sprite as a unit and stay out of the atlas. Aura supplies body motion at runtime.

For the panel, read just the costume zones so the panel can keep drawing its own crab. This pack does not modify the importer or register the new poses in the plugin.
