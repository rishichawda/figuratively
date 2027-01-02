---
title: Write a spec
---

Your agent writes the spec for you. This page is for when you want to change one, or write one yourself.

## Start with the claim

In one sentence, write down what the reader should believe after looking at the figure. Leave out any part that doesn't support it.

## Name the parts

For each part, look through the [899 objects](/reference/objects/) for the one that is closest to what it is, and write its name as the `kind`. Use a name for the `title`, and put one detail under it in `lines`. If the thing itself has words on it, such as the name on a folder, put them in `detail`.

```json title="agent-tools.json"
{ "id": "files", "kind": "storage-bucket", "title": "Your files", "lines": ["only if allowed"],
  "detail": ["notes"] }
```

## Connect them

An edge connects two objects. Screen readers read its `label`. Add `"show": true` if you also want the label drawn next to the line, or `"show": "wide"` to draw it in the wide figure only.

```json title="agent-tools.json"
{ "from": "tools", "to": "ans", "label": "findings", "line": "arrow" }
```

`line` sets the kind of connection. You can use more than one kind in a figure.

| `line` | What is drawn | What it means |
|---|---|---|
| `cable`, or left out | a cable with a plug | these parts are connected |
| `arrow` | a line with a solid head | a step, or a direction |
| `dashed` | a dashed line with an open head | something that happens sometimes or later, such as a retry, a reminder or the way back to the start of a loop |

## Place them

You don't have to write any positions. This command finds them and writes them into the file:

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

You can change any position by hand. When you add an object, run `place` again. It finds a spot for the new one and keeps the others in order. To start over, remove `layout` and run `place`.

## Fit the column

Set `meta.column` to the width of your article column in px, and `place` looks for a figure that fits. Some figures need more room than that. For those, `meta.fit` decides what the HTML snippet does:

| `fit` | What the reader sees | When to use it |
|---|---|---|
| `scroll` | the figure at full size, in a box that scrolls sideways | the page is your own HTML |
| `shrink` | the whole figure, made smaller. Its text has to stay at 7.5 px or more | the page removes styles, or only allows an image |
| `phone` | the 320 px figure | the text would get too small |

`figuratively build figure.json --format png` makes a picture of each, so you can compare them. If you leave `meta.fit` out, the snippet shows the 320 px figure. If the figure fits anyway, `meta.fit` does nothing.

## Check and build

```sh title="terminal"
figuratively check figure.json
figuratively build figure.json --out ../figures
```

`check` prints nothing when the figure passes. [Check findings](/check-findings/) explains what to do about each message, and [Spec fields](/reference/spec/) describes every field.
