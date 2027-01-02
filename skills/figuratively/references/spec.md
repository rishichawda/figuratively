# Spec format

The schema is in `schema/figure.schema.json`, and there is a working example in `examples/scale-out-lab.json`.

## Top level

| Field | Meaning |
|---|---|
| `meta` | `id`, `title`, `alt`, `themes`, and optionally `column`, `fit`, `motion` |
| `nodes` | The objects in the figure |
| `edges` | Cables or arrows between them |
| `groups` | Containers around objects, optional |
| `layout` | The positions, in `wide` and `narrow`. `figuratively place` fills in the missing ones |
| `notes` | Numbered notes, optional |
| `steps` | The captions of a story, optional. A figure can't have both `steps` and `notes` |

## `meta`

- `id`: the start of every file name. It can contain letters, digits, `-` and `_`.
- `title`: the name of the figure.
- `alt`: a text for readers who can't see the figure.
- `themes`: one or more of `light` (colour on a light page), `dusk` (colour on a dark page) and `mono` (greys on a light page).
- `column`: the width of the article column in px, 320 or more. If the wide figure is too big for it, the HTML snippet leaves it out, unless you set `fit`.
- `fit`: how to show a wide figure that is too big for `column`. `scroll` keeps its size in a box that scrolls sideways, `shrink` makes the whole figure smaller (its text has to stay at 7.5 px or more), and `phone` shows the phone figure. Each of them links to the wide figure. If the figure fits, `fit` does nothing.
- `motion`: `none`, `flow`, `story` (needs `steps`) or `ambient`.

## `nodes`

Each node has an `id`, a `kind`, a `title` and `lines`, which are short details under the title (`[]` if there are none). `detail` and `role` are optional.

- `kind`: the name of an object. `references/objects.txt` lists all of them with what each one stands for, and the [Objects](https://figuratively.dev/reference/objects/) page shows the drawings. The list is too long to read in full, so search it for single words. Choose by what the line says, not by the name alone. You only need the names from it. The sets, options and marks it also describes don't work in a spec.
- `detail`: 1 to 3 short texts that belong to the object itself, such as the name of a table, a command or the rows of a checklist. A few objects have room for words inside the drawing, such as `database`, `folder`, `terminal` and `checklist`. If all your texts fit there, that is where they go. Otherwise all of them go under the drawing, above the title. Leave out the `$` of a command, because `terminal` draws its own prompt.
- `role`: `client`, `lb`, `app`, `cache` or `db`. It draws the object in the colour of that role. In a moving figure, whatever reaches the object along a cable has the same colour. If you leave `role` out, the object keeps its own colours.

## `edges`

- `from` and `to`: the id of a node or a group.
- `label`: what the connection does. Screen readers read it.
- `show`: optional. `true` also draws the label next to the line, and `"wide"` or `"narrow"` draws it in that figure only.
- `turn`: optional, for a line between different rows and columns. `across-down` leaves from the side of the first object and arrives at the top or bottom of the second. `down-across` leaves from the top or bottom and arrives at the side.
- `line`: optional, the kind of connection:

| `line` | What is drawn | What it means |
|---|---|---|
| `cable`, or left out | a cable with a plug | these parts are connected |
| `arrow` | a line with a solid head | a step, or a direction |
| `dashed` | a dashed line with an open head | something that happens sometimes or later, such as a retry, a reminder or the way back to the start of a loop |

You can use more than one kind in a figure. Between two objects there can be one edge in each direction. The wide figure grows if a label needs more room. The narrow one can't, so use `"wide"` for a long label.

## `groups`

A group has an `id`, a `title` and `members`, which are the ids of nodes or other groups. It is drawn in both figures, so its members have to be next to each other in `layout.narrow` too. `role` is optional and takes the same values as on a node. `container` is optional too, and sets how the group looks:

- `well` (the default): a container with things in it.
- `flat`: a light background behind things that belong together.
- `brackets`: a range, such as a phase or a selection.
- `platform`: a base that things stand on.

## `layout`

You can leave out `layout`, or only some of the objects in it. `figuratively place` then writes the missing positions into the file, and sets `turn` on the edges of the objects it places. `check` and `build` need a position for every object.

- `wide`: a `col` and a `row` for every node. Empty rows and columns take no space. A `row` of 0.5 is halfway between rows 0 and 1. This doesn't work for `col`, where a fraction makes a column of its own between the two.
- `narrow`: `at` has the same for the 320 px figure, usually in one column. `stacks` is optional and draws identical nodes as one pile. Each stack has an `id`, `members`, a `title` and `lines`. Its members need the same `kind`, `detail` and `role`, and the same edges with the same `line`. In the narrow figure, a line that would cross an object goes around it.

## `notes` and `steps`

- `notes`: each has a `node` and a `text`. A node can have one note.
- `steps`: each has a `node` and a `caption`. Write them in the order they happen.
