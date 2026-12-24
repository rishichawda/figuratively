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

A figure with `meta.motion` can also be filmed. This needs an installed Chrome:

```sh
node dist/cli.js build figure.json --format gif            # or mp4
node dist/cli.js build figure.json --format mp4 --encoder ffmpeg
```

The built-in encoder needs nothing else; `--encoder ffmpeg` uses the `ffmpeg` on your `PATH`, which usually gives smaller files.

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
