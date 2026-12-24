# guide-figure

Turns a small JSON spec into a self-contained SVG figure with drawn objects, computed spacing and embedded fonts.

Early development.

```sh
npm install
npm run check
```

Build the example figure:

```sh
npm run build
node dist/cli.js build examples/scale-out-lab.json --out out
```

Or from code:

```js
import { loadSpec, renderSvg } from 'guide-figure';

const svg = await renderSvg(loadSpec('figure.json'), 'light');
```

Spec limits:

- Ids use letters, digits, `-` and `_`.
- Terminal lines, switch ports and app rows: 1 to 3 each.
- One edge per direction between two things.
- Empty grid rows and columns are closed up.

Contributions are signed off under the Developer Certificate of Origin (`git commit -s`).
