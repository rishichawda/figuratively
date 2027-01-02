---
title: Use from code
---

You can also use the generator as a Node library.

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

`renderSvg` doesn't run the checks for you, so call `lint` first. The command `figuratively check` also checks the figure in Chrome.

## Place

`placeDraft` finds the positions a spec leaves out. It returns `undefined` when none is missing, and throws a `PlacingError` when no placement passes. It only looks at positions, so run `lint` on the result, as `figuratively check` does.

```js title="place.js"
import { writeFileSync } from 'node:fs';
import { formatSpec, loadDraft, placeDraft } from 'figuratively';

const placed = placeDraft(loadDraft('figure.json'));
if (placed) writeFileSync('figure.json', formatSpec(placed.spec));
```

## Exports

| Name | What it is |
|---|---|
| `loadSpec(path)` | Reads and validates a spec file |
| `parseSpec(object)` | Validates a spec you already have |
| `loadDraft(path)` | Reads a spec that may leave out positions |
| `parseDraft(object)` | Validates a draft you already have |
| `placeDraft(draft)` | The `spec` with its positions, the `count` of objects it placed, and the number of `crossings` |
| `formatSpec(spec)` | The spec as text, with one object or connection on each line |
| `lint(spec)` | A list of the findings, which is empty when the figure passes |
| `formatFindings(findings)` | The findings as text, one on each line |
| `renderSvg(spec, theme, variant)` | The SVG as text. `variant` is `wide` or `narrow` |
| `SpecError` | The spec is not valid |
| `PlacingError` | No placement passes, or the positions in the spec don't work |
| `SpacingError` | The layout cannot keep its distances |
