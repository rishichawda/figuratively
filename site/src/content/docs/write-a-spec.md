---
title: Write a spec
---

Your agent writes the spec. Read this page if you want to edit one, or write one yourself.

## Start with the claim

Write one sentence the reader should believe after looking. Leave out any part that does not support it.

## Name the parts

Each thing gets the object closest to what it is. `kind` is the name of one of the [899 objects](/reference/objects/). A title is a name; put one detail under it in `lines`. Words that are on the thing itself, such as the name of a folder, go in `detail`.

```json title="agent-tools.json"
{ "id": "files", "kind": "storage-bucket", "title": "Your files", "lines": ["only if allowed"],
  "detail": ["notes"] }
```

## Connect them

An edge joins two things. Its `label` is read by screen readers. Add `"show": true` to draw it beside the cable too, or `"show": "wide"` to leave it out of the 320 px figure.

```json title="agent-tools.json"
{ "from": "tools", "to": "ans", "label": "findings", "line": "arrow" }
```

`line` says what kind of connection it is. One figure can mix them.

| `line` | Draws | Says |
|---|---|---|
| `cable`, or left out | a cable with a plug | these parts are wired together |
| `arrow` | a line with a solid head | a step, or a direction |
| `dashed` | a dashed line with an open head | this happens sometimes, or later: a retry, a reminder, going round again |

## Place them

A spec needs no positions. One command finds them and writes them into the file:

```sh title="terminal"
figuratively place figure.json
```

`layout.wide` puts each node on a grid. `layout.narrow` is a second layout for the 320 px figure, usually one column.

```json title="agent-tools.json"
"layout": {
  "wide":   { "ag": { "col": 0, "row": 1 }, "web": { "col": 1, "row": 0 } },
  "narrow": { "at": { "ag": { "col": 0, "row": 1 }, "web": { "col": 0, "row": 2 } } }
}
```

Change any position by hand. When you add an object, run `place` again: it finds a spot for the new one, and the others keep their order. Remove `layout` to place everything anew.

## Fit the column

Set `meta.column` to the width of your article column in px, and `place` looks for a figure that fits. Some figures need more room. Then `meta.fit` says what the HTML snippet does:

| `fit` | The reader sees | Good where |
|---|---|---|
| `scroll` | the figure at full size, in a box that scrolls sideways | the page is your own HTML |
| `shrink` | all of it, smaller; its text may not go below 7.5 px | styles are removed, or only an image is allowed |
| `phone` | the 320 px figure | the text would get too small |

`figuratively build figure.json --format png` makes a picture of each, so you can choose by looking. Without `meta.fit` the snippet shows the 320 px figure. Where the figure fits, `meta.fit` changes nothing.

## Check and build

```sh title="terminal"
figuratively check figure.json
figuratively build figure.json --out ../figures
```

`check` prints nothing when the figure passes. See [check findings](/check-findings/) for what each message asks for, and [spec fields](/reference/spec/) for every field.
