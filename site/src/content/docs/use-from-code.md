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
import { formatFindings, lint, loadSpec, renderSvg } from 'figuratively';

const spec = loadSpec('figure.json');
const findings = lint(spec);
if (findings.length) throw new Error(formatFindings(findings));
writeFileSync('figure.svg', await renderSvg(spec, 'light'));
writeFileSync('figure.narrow.svg', await renderSvg(spec, 'light', 'narrow'));
```

`renderSvg` does not run the checks itself, so call `lint` first. `figuratively check` also looks at the figure in Chrome.

## Exports

| Name | What it is |
|---|---|
| `loadSpec(path)` | Reads and validates a spec file |
| `parseSpec(object)` | Validates a spec you already have |
| `lint(spec)` | The findings, as a list; empty when the figure passes |
| `formatFindings(findings)` | The findings as text, one on each line |
| `renderSvg(spec, theme, variant)` | The SVG text; `variant` is `wide` or `narrow` |
| `SpecError` | The spec is not valid |
| `SpacingError` | The layout cannot keep its distances |
