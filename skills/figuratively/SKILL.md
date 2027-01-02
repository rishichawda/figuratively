---
name: figuratively
description: Use when an article, document, README or slide needs a figure, diagram or illustration of a flow, system architecture, loop, lifecycle or process, on any topic, or when an existing figure spec needs changing.
---

# Figuratively

You write a JSON spec, and the generator draws the SVG from it. The generator works out all the distances, so never edit the SVG by hand. Change the spec and build again.

Don't use it for diagrams with a notation of their own (sequence, class, entity-relationship, Gantt), for charts of data, or for graphs with dozens of nodes. There are better tools for those.

## Setup

There is nothing to install. The generator is `scripts/bin/figuratively.mjs` beside this file, and it runs with Node 22.18 or later. `check`, PNG, GIF and MP4 also need Google Chrome. If your tool doesn't fill in `${CLAUDE_SKILL_DIR}` in the commands below, replace it with the folder that this file is in.

Work from the user's project, not from this skill's folder. Keep the spec and the output next to the article they belong to. The commands below use the folder `figures/`.

## Steps

1. **Write down the claim.** In one sentence, what should the reader believe after looking at the figure? Leave out every part that doesn't support it.
2. **Pick the objects.** For each part, find the object that is closest to what it is. Search `references/objects.txt` for single words, because a phrase such as "power grid" finds nothing:
   ```sh
   grep -iE "grid|electricity" "${CLAUDE_SKILL_DIR}/references/objects.txt"
   ```
   Each line says what the object stands for. Choose by that, not by the name alone. If nothing fits, use a plain object whose meaning is still true, such as `gear` for an automatic step, and let the title say what it is.
3. **Pick the motion.** Use `flow` for requests or data moving through parts, and `story` for events in order, with a caption for each. `ambient` is a little movement that doesn't show a flow or an order. Leave `motion` out if the figure doesn't need to move.
4. **Pick a line for each connection.** Set `line` on the edge. `cable` is the default, for parts that are connected to each other. Use `arrow` for a step, or when the reader has to see the direction. Use `dashed` for something that happens sometimes or later, such as a retry, a reminder or the way back to the start of a loop. Steps, loops and stories need arrows. You can use all three in one figure.
5. **Write the spec.** Every field is in [references/spec.md](references/spec.md). Leave out `layout`, because the next step finds the positions. Set `meta.column` if you know the width of the article column. Write a one-line draft `meta.alt`, because the check fails if it is empty. You replace it in step 11.
6. **Place the objects.**
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" place figures/figure.json
   ```
   It writes a position for every object into the spec, for the wide figure and for the 320 px one. When you add an object, run it again. Objects that already have a position stay in order. If it can't find a placement, it says what is in the way.
7. **Check it.**
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" check figures/figure.json
   ```
   It prints nothing when the figure passes. Every finding says what to change, and you can't turn one off.
8. **Build.**
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" build figures/figure.json --out figures
   ```
   If it says that the figure is wider than the column, [When it is too wide](#when-it-is-too-wide) tells you how to choose what to do.
9. **Look at it.** Make a picture of each variant and open them. This needs Google Chrome.
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" build figures/figure.json --format png --out figures
   ```
   It writes `<id>.<theme>.png` and `<id>.<theme>.narrow.png`, and shows a moving figure at rest. You only need them for looking, so delete them unless the user wants pictures.
10. **Fix what you see.** Only change a position in `layout` by hand to fix something you saw in the picture. Then check, build and look again. Look for:
    - lines that cross
    - a lopsided layout, such as one long row with a single object below it. Put half of the objects in a second row that runs back the other way
    - two lines that end at the same point, so that one arrowhead covers the other. Set `turn` on one of them
    - an object whose drawing doesn't match your part
    - words that don't tell the reader anything
11. **Write `meta.alt`** from the picture you saw, not from the spec. Then build once more.
12. **Hand over** the SVG files, the `.html` snippet and the `.md` descriptions. For a moving figure, include the `.still.svg` files too. The snippet shows them to readers who have asked for less motion.

For a video of a moving figure:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" build figures/figure.json --format gif --out figures
```

`--format mp4` works too. If `ffmpeg` is installed, `--encoder ffmpeg` usually gives smaller files.

## When it is too wide

If `meta.column` is set, `place` first looks for a figure that fits. If there is none, `place` and `build` say so and list your choices, with the sizes for each. `build --format png` makes a picture of each: `<id>.<theme>.scroll.png`, `.shrink.png` and `.phone.png`. Open them, then set `meta.fit` and build again.

If the user has said what they want, do that. Otherwise, answer two questions in this order:

1. **What does the page allow?** If it keeps HTML and its styles, all three work. If it removes the styles, use `shrink` or `phone`. Many editors, chat tools and documents only take an image. There you can use `shrink`, which is the wide file itself, or `phone`. Paper, PDF and slides can't scroll, so use `shrink` or `phone` there too.
2. **Which of those pictures shows the claim best?** Can every label be read? Does the first view of a `scroll` box show where to start? Is the `phone` figure too long to follow?

If none of them is good, make the figure smaller. Use fewer objects, or split it into two figures.

A figure can also fit its column but be too tall to follow. In that case, remove `meta.column` and `layout`, run `place`, put `meta.column` back and build. The figure is now wider, and you get the choices above.

## Quick reference

| Finding | Change |
|---|---|
| `there is no object "a"` | Use one of the suggested names if its meaning fits, or search `references/objects.txt` again |
| `no position for "a"` | Run `place` |
| `cannot keep 24 px between "a" and "b"` | Remove the position of one, then run `place` |
| `would cross` or `would run through` | Remove the position of a node it names, then run `place`. Or shorten the label |
| `no free place for "a"` | Remove `layout`, then run `place` |
| `the positions in the spec do not work` | Move an object it names, or remove its position, then run `place` |
| `the positions in "layout.narrow" cannot be drawn` | Remove `layout.narrow.at`, then run `place`. If the message names `layout.wide`, remove that instead |
| `there is no clear path for` | Draw fewer connections or objects, or split the figure |
| `no room to show the label` | Shorten it, or `"show": "wide"` |
| an extra column where you wanted a half step | Only `row` has half steps. A fraction in `col` makes a column of its own |
| `narrow figure` | Remove `layout.narrow.at`, then run `place`. Or put identical objects in a stack in `layout.narrow` |
| the `.html` snippet shows only the narrow figure | The wide figure is wider than `meta.column`, so set `meta.fit` |
| `contrast` | Give the group another `role`, or none |

## Common mistakes

- Using cables between the steps of a process. Use `arrow` for a step.
- Writing a sentence as the title. Use a name, and put one detail in `lines`.
- Working out the positions yourself. Run `place`, look at the picture, then move what looks wrong.
- Drawing identical copies one by one in the narrow layout. Use `layout.narrow.stacks`, which `place` keeps.
- Showing a fact only in the motion. Readers of the still figure would miss it.
- Forgetting to replace the draft alt text.
