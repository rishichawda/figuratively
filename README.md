# guide-figure

Turns a short JSON spec into a self-contained SVG figure for a guide or an article: drawn objects joined by cables, spacing computed for you, a second layout for phones, and optional motion and notes.

<img src="gallery/scale-out-lab.light.svg" alt="A load generator sends requests to a load balancer, which shares them between three app replicas using one cache and one database.">

<img src="gallery/study-loop.light.svg" width="480" alt="Four steps in a loop: ask a question, cut its scope, run a test, explain the numbers.">

<img src="gallery/parcel-journey.light.svg" width="480" alt="A parcel's journey in four captioned steps: order, pack, sort, deliver.">

The same spec also gives a 360 px figure:

<img src="gallery/scale-out-lab.light.narrow.svg" width="360" alt="The load balancer figure as one column, with the three app replicas drawn as a stack.">

## What you get

- One `.svg` per theme (`light`, `dusk`, `mono`) and width, with fonts embedded.
- An `.html` snippet (`<picture>`) and a `.md` file with alt text and descriptions.
- Optional motion (request flow, step story, ambient), shown only to readers who have not asked for less of it.
- GIF or MP4 of a moving figure.
- A lint gate for overlaps, spacing, text size and contrast. There is no flag to silence it.

## Install

From source, with Node 22.18 or later:

```sh
npm install
npm run build
```

## Use

```sh
node dist/cli.js lint  examples/scale-out-lab.json                    # static checks
node dist/cli.js check examples/scale-out-lab.json                    # the same, then in Chrome
node dist/cli.js build examples/scale-out-lab.json --out figures
node dist/cli.js build examples/study-loop.json --format gif --out figures
```

`check` and video export need an installed Google Chrome. `--format mp4` also works. The built-in encoder needs nothing else; `--encoder ffmpeg` uses the `ffmpeg` on your `PATH`, which usually gives smaller files.

From code:

```js
import { loadSpec, renderSvg } from 'guide-figure';

const svg = await renderSvg(loadSpec('figure.json'), 'light');
```

`renderSvg` does not run the lint gate; use the command for that.

## The spec

[Every field](skills/guide-figure/references/spec.md), and three working [examples](examples/). The [skill](skills/guide-figure/SKILL.md) tells Claude how to write a spec from a claim, look at the result and write its alt text.

## Limits

- Figures of parts and connections: flows, architectures, loops, lifecycles. No sequence, class, entity or Gantt diagrams.
- You place things on a grid; there is no automatic placement.
- Terminal lines, switch ports, app and checklist rows: 1 to 3 each. Text inside an object is short.
- One edge per direction between two things. Edge labels are read by screen readers and not drawn.
- A figure has notes or steps, not both.
- Rendering is checked in Chrome. Firefox and Safari are not yet verified.

## Credits and licence

Icons are [Lucide](https://lucide.dev); type is Inter and JetBrains Mono. Full list in [NOTICE](NOTICE).

[Apache-2.0](LICENSE). See [CONTRIBUTING](CONTRIBUTING.md); commits are signed off under the DCO.
