---
title: Write a spec
---

Your agent writes the spec. Read this page if you want to edit one, or write one yourself.

## Start with the claim

Write one sentence the reader should believe after looking. Leave out any part that does not support it.

## Name the parts

Each thing gets the drawn object closest to what it is, and `icon` with a Lucide icon name when none fits. A title is a name; put one detail under it in `lines`.

```json title="agent-tools.json"
{ "id": "files", "kind": "bucket", "title": "Your files", "lines": ["only if allowed"],
  "detail": { "name": "notes" } }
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

## Place them twice

`layout.wide` puts each node on a grid. `layout.narrow` is a second layout for the 320 px figure, usually one column.

```json title="agent-tools.json"
"layout": {
  "wide":   { "ag": { "col": 0, "row": 1 }, "web": { "col": 1, "row": 0 } },
  "narrow": { "at": { "ag": { "col": 0, "row": 1 }, "web": { "col": 0, "row": 2 } } }
}
```

## Check and build

```sh title="terminal"
figuratively check figure.json
figuratively build figure.json --out ../figures
```

`check` prints nothing when the figure passes. See [check findings](/check-findings/) for what each message asks for, and [spec fields](/reference/spec/) for every field.
