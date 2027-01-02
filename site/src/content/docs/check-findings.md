---
title: Check findings
---

Each finding starts with the name of the check that raised it, and tells you what to change. If the message starts with `narrow figure,`, it is about the 320 px layout.

## Before the checks

These messages mean that the spec itself is wrong. The other checks only run once it is fixed.

| Message | Change |
|---|---|
| `there is no object "a"` | Use one of the suggested names if its meaning fits, or look through the [objects](/reference/objects/) |
| `"detail" is a list of 1 to 3 texts` | Write `detail` the way the message shows. It also says what the object stands for, so check that it is the one you want |

## cues

| Message | Change |
|---|---|
| `meta.alt is empty` | Write the alt text. Other empty `meta` fields give the same message |
| `node "a" has no title` | Give the node a title. Groups need one too |
| `line 1 under the title of "a" is empty` | Write the line or remove it |
| `detail text 1 of "a" is empty` | Write the text or remove it |
| `edge a->b has no label` | Say what the connection does |
| `a step on "a" has no caption` | Write the caption |
| `the note on "a" is empty` | Write the note or remove it |

## layout

| Message | Change |
|---|---|
| `no position for "a"` | Run `figuratively place` |
| `no free place for "a" beside the others` | Move one of the others, or remove `layout` and run `place` again |
| `the positions in the spec do not work` | Move an object it names, or remove its position and run `place` again |
| `the positions in "layout.narrow" cannot be drawn` | Remove `layout.narrow.at` and run `place` again. If the message names `layout.wide`, remove that instead |
| `there is no clear path for` | Draw fewer connections or objects, or split the figure |
| `"a" does not fit in the phone figure` | Shorten its text, or remove a group around it |

## geometry and spacing

| Message | Change |
|---|---|
| `"a" and "b" overlap` | Move one in `layout` |
| `"a" and "b" are 12 px apart; 24 px is the minimum` | Move them further apart |
| `"a" reaches outside the canvas` | Move it inward |
| `a label of "a" collides or leaves its box` | Shorten the label or make room |
| `would cross the title of "g"` | Shorten the group's title, or move an object it names |
| `would cross` or `would run through` | Remove the position of an object it names and run `place` again, or shorten the label |
| `end at the same point with different heads` | Move one of the objects in `layout`, or set `turn` on one of the two connections |

## type

| Message | Change |
|---|---|
| `shows at 11.0 px at 320 px wide; 13 px is the minimum` | Use fewer columns |
| `with "fit": "shrink" the smallest text shows at 6.9 px` | Set `meta.fit` to `scroll` or `phone`, or draw fewer objects |

## contrast

| Message | Change |
|---|---|
| `dusk theme, … is 2.90:1; 3:1 is the minimum` | Give the group another `role`, or none |

## narrow

| Message | Change |
|---|---|
| `there is no narrow layout (layout.narrow)` | Run `figuratively place` |
