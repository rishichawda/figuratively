---
name: figuratively
description: Use when an article, document, README or slide needs a figure, diagram or illustration of a flow, system architecture, loop, lifecycle or process, on any topic, or when an existing figure spec needs changing.
---

# Figuratively

You write a JSON spec; the generator draws the SVG. It owns every distance, so never edit the SVG by hand: change the spec and build again.

Not for diagrams with a notation of their own (sequence, class, entity-relationship, Gantt), charts of data, or graphs of dozens of nodes: use a tool made for those.

## Setup

Nothing to install. The generator is `scripts/bin/figuratively.mjs` beside this file, run with Node 22.18 or later; `check`, PNG, GIF and MP4 also need an installed Google Chrome. If your tool shows `${CLAUDE_SKILL_DIR}` below unfilled, put the folder holding this file in its place.

Work from the user's project, not from this skill's folder. Keep the spec and the output next to the article they belong to; the commands below use `figures/`.

## Steps

1. **Name the claim.** One sentence the reader should believe after looking. A part that does not support it is left out.
2. **Pick objects and motion.** Each thing gets the object closest to what it is. Search `references/objects.txt` for two or three words that say what the thing is, and choose by the meaning on the line, not by the name alone. Motion: `flow` for requests or data moving through parts, `story` for an order of events with a caption each, `ambient` for life without order, none when stillness says it all.
3. **Pick a line for each connection.** `line` on an edge: `cable` (the default) for parts that are wired together, `arrow` for a step or a direction, `dashed` for what happens sometimes or later, such as a retry, a reminder or going round again. Steps, loops and stories want arrows; one figure can mix all three.
4. **Write the spec.** Every field is in [references/spec.md](references/spec.md). Leave out `layout`: the next step finds the positions. Set `meta.column` if you know the width of the article column. Give a one-line draft `meta.alt`: the check refuses an empty one, and step 10 replaces it.
5. **Place the objects.**
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" place figures/figure.json
   ```
   It writes a position for every object into the spec, for the wide figure and for the 320 px one. An object that already has a position keeps its place beside the others, so run it again after adding one. When it finds nothing, it names what is in the way.
6. **Check it.**
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" check figures/figure.json
   ```
   It prints nothing when the figure passes. Every finding names what to change; there is no way to silence one.
7. **Build.**
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" build figures/figure.json --out figures
   ```
   If it says that the figure is wider than the column, choose what to do about it: see [When it is too wide](#when-it-is-too-wide).
8. **Look at it.** Make a picture of each variant and open them. This needs Google Chrome.
   ```sh
   node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" build figures/figure.json --format png --out figures
   ```
   It writes `<id>.<theme>.png` and `<id>.<theme>.narrow.png`, a moving figure at rest. They are for looking: delete them unless the user wants pictures.
9. **Fix the spec** for what the picture shows: a crossing, a lopsided layout, a word that says nothing. Change a position in `layout` by hand only for something you saw. Check, build and look again.
10. **Write `meta.alt` from the image you saw**, not from the spec, then build once more.
11. **Hand over** the SVG files, the `.html` snippet (for a moving figure also its `.still.svg` files, which it serves to readers who ask for less motion) and the `.md` descriptions.

For a video of a moving figure:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/bin/figuratively.mjs" build figures/figure.json --format gif --out figures
```

`--format mp4` also works, and `--encoder ffmpeg` uses an installed `ffmpeg` for smaller files.

## When it is too wide

With `meta.column` set, `place` first looks for a figure that fits. When there is none, `place` and `build` say so and list the choices with their numbers. `build --format png` makes a picture of each: `<id>.<theme>.scroll.png`, `.shrink.png` and `.phone.png`. Open them, then set `meta.fit` and build again.

What the user said wins. Otherwise answer two questions, in this order:

1. **What does the place keep?** HTML with its styles: all three work. HTML without styles: `shrink` or `phone`. Only an image, as in many editors, chat tools and documents: `shrink`, which is the wide file itself, or `phone`. Paper, PDF and slides do not scroll: `shrink` or `phone`.
2. **Which of those pictures shows the claim best?** Can every label be read? Does the first view of a `scroll` box show where to start? Is the `phone` figure too long to follow?

If none is good, make the figure smaller: fewer objects, or two figures.

A figure can also fit its column and be too tall to follow. Then take `meta.column` and `layout` out, run `place`, put `meta.column` back and build: the figure is wider, and you get the choices above.

## Quick reference

| Finding | Change |
|---|---|
| `there is no object "a"` | Take a name it suggests if its meaning fits, or search `references/objects.txt` again |
| `no position for "a"` | Run `place` |
| `cannot keep 24 px between "a" and "b"` | Remove the position of one, then run `place` |
| `would cross` or `would run through` | Remove the position of a node it names, then run `place`; or shorten the label |
| `no free place for "a"` | Remove `layout`, then run `place` |
| `the positions there are do not work` | Move an object it names, or remove its position, then run `place` |
| `the positions in "layout.narrow" cannot be drawn` | Remove `layout.narrow.at`, then run `place`; for `layout.wide`, remove `layout.wide` |
| `these connections stay blocked` | Draw fewer connections or objects, or split the figure |
| `no room to show the label` | Shorten it, or `"show": "wide"` |
| a column where you wanted a half step | `col` fractions make a column; only `row` has half steps |
| `narrow figure` | Remove `layout.narrow.at`, then run `place`; or a stack in `layout.narrow` |
| the `.html` snippet shows only the narrow figure | The wide one is wider than `meta.column`: set `meta.fit` |
| `contrast` | Give the group another `role`, or none |

## Common mistakes

- Cables between the steps of a process. A step is an `arrow`.
- A title that is a sentence. Titles are names; put one detail in `lines`.
- Working out positions yourself. Run `place`, look, then move what looks wrong.
- Drawing identical copies in the narrow layout. Use `layout.narrow.stacks`; `place` keeps them.
- Motion that carries a fact the still figure lacks.
- Keeping the draft alt text.
