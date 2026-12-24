---
title: Use from code
---

The same generator is a Node library.

## Install

```sh title="terminal"
npm install figuratively@alpha
```

## Render

```js title="figure.js"
import { writeFileSync } from 'node:fs';
import { loadSpec, renderSvg } from 'figuratively';

const spec = loadSpec('figure.json');
writeFileSync('figure.svg', await renderSvg(spec, 'light'));
writeFileSync('figure.narrow.svg', await renderSvg(spec, 'light', 'narrow'));
```

`renderSvg` does not run the checks. Use `figuratively check` for that.

## Exports

| Name | What it is |
|---|---|
| `loadSpec(path)` | Reads and validates a spec file |
| `parseSpec(object)` | Validates a spec you already have |
| `renderSvg(spec, theme, variant)` | The SVG text; `variant` is `wide` or `narrow` |
| `SpecError` | The spec is not valid |
| `SpacingError` | The layout cannot keep its distances |
