# Spec format

The schema is `schema/figure.schema.json`. A working example is `examples/scale-out-lab.json`.

## Top level

| Field | Meaning |
|---|---|
| `meta` | `id`, `title`, `alt`, `themes`, and optionally `column`, `fit`, `motion` |
| `nodes` | The things drawn |
| `edges` | Cables or arrows between them |
| `groups` | Containers, optional |
| `layout` | Positions: `wide`, and `narrow`. `figuratively place` fills in what is missing |
| `notes` | Numbered remarks, optional |
| `steps` | Captions of a story, optional; not together with `notes` |

## `meta`

- `id`: file name stem; letters, digits, `-`, `_`.
- `title`: the name of the figure. `alt`: what a reader who cannot see it needs.
- `themes`: any of `light` (colour on a light page), `dusk` (colour on a dark page), `mono` (greys on a light page), each once.
- `column`: width of the article column in px, 320 or more. A wide figure too big for it is left out of the snippet, unless `fit` says otherwise.
- `fit`: how to show a wide figure that is too big for `column`. `scroll` keeps its size in a box that scrolls sideways, `shrink` makes all of it fit (its text may not go below 7.5 px), `phone` shows the phone figure. Each links to the wide figure. It does nothing where the figure fits.
- `motion`: `none`, `flow`, `story` (needs `steps`) or `ambient`.

## `nodes`

Each has `id`, `kind`, `title` and `lines` (short detail under the title; `[]` for none), and optionally `detail` and `role`.

- `kind`: the name of an object. `references/objects.txt` lists all of them, each with what it stands for, and [Objects](https://figuratively.dev/reference/objects/) shows them. Search the list for two or three words that say what the thing is; it is too long to read whole. Choose by the meaning on the line, not by the name alone. Only the names count here: the sets, options and marks it describes are for other uses of the drawings.
- `detail`: 1 to 3 short texts of the object's own, such as the name of a table, a command or the rows of a checklist. They stand inside the drawing when it has a place for each of them and every one fits; otherwise all of them stand under it, in one line or one below the other. Leave out the `$` of a command: the terminal draws its own prompt.
- `role`: `client`, `lb`, `app`, `cache` or `db`. Draws the object in the hue of that role; in a moving figure, what arrives at it along a cable has that hue too. Leave it out and the object keeps its own colours.

## `edges`

`from` and `to` (a node or group id), `label` (read by screen readers), and optionally `show`: `true` also draws the label beside the cable, `"wide"` or `"narrow"` only in that figure, and `turn`: `across-down` or `down-across` for a corner between different rows and columns. `line` says what kind of connection it is:

| `line` | Draws | Says |
|---|---|---|
| `cable`, or left out | a cable with a plug | these parts are wired together |
| `arrow` | a line with a solid head | a step, or a direction |
| `dashed` | a dashed line with an open head | this happens sometimes, or later: a retry, a reminder, going round again |

One figure can mix them. One edge per direction between two things. The wide figure grows for a label that has no room; the narrow one cannot, so a long label there needs `"wide"`.

## `groups`

Drawn in both figures, so the members have to be neighbours in `layout.narrow` too.

`id`, `title`, `members` (node or group ids), optionally `role` (`client`, `lb`, `app`, `cache`, `db`) and `container`:

- `well` (default): a place that holds things.
- `flat`: a quiet grouping.
- `brackets`: an extent, such as a phase or a selection.
- `platform`: things stand on it.

## `layout`

Leave it out, or leave out single objects, and `figuratively place` writes the missing positions into the file. It also sets `turn` on the connections of the objects it places. `check` and `build` need every position.

- `wide`: for every node, `col` and `row`. Empty rows and columns close up. `row` 0.5 sits halfway between rows 0 and 1. A fraction in `col` is not half a step: it makes a column of its own between the two.
- `narrow`: `at` (the same, for the 320 px figure, usually one column) and optionally `stacks`: identical nodes drawn as one deep object, each with `id`, `members`, `title`, `lines`. Members need the same `kind`, `detail` and `role`, and the same cables with the same `line`. A cable that would cross something goes around it.

## `notes` and `steps`

- `notes`: `node` and `text`; one note per node.
- `steps`: `node` and `caption`, in order.
