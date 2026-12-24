# figuratively

**Alpha.** The spec format and the commands may change between versions.

A skill that lets your AI agent draw figures: parts joined by cables, spacing computed, a second layout for phones, and motion or notes when they help. Any topic.

Ask your agent:

> Draw the loop I learn by: ask a question, cut its scope, run a test, explain the numbers, and go round again.

The agent writes a short JSON spec, builds the SVG, looks at the result, fixes what is wrong and writes the alt text.

## Install

The repository is not public yet; these commands work from the first release.

Claude Code:

```text
/plugin marketplace add rishichawda/figuratively
/plugin install figuratively@figuratively
```

Other agents that read `SKILL.md`:

```sh
npx skills add rishichawda/figuratively --skill figuratively
```

The skill needs Node 22.18 or later and nothing installed beside it. Checking a figure and making GIF or MP4 also need an installed Google Chrome.

## What it draws

<img src="gallery/study-loop.light.svg" alt="Four steps in a loop: ask a question, cut its scope, run a test, explain the numbers.">

<img src="gallery/parcel-journey.light.svg" alt="A parcel's journey in four captioned steps: order, pack, sort, deliver.">

Every spec also gives a 320 px figure. This one is a load balancer in front of three app replicas ([wide version](gallery/scale-out-lab.light.svg)):

<img src="gallery/scale-out-lab.light.narrow.svg" width="320" alt="A load generator, a load balancer, three app replicas drawn as a stack, a cache and a database, in one column.">

## What you get

- One `.svg` per theme (`light`, `dusk`, `mono`) and width, with fonts embedded.
- An `.html` snippet (`<picture>`) and a `.md` file with alt text and descriptions.
- Optional motion (request flow, step story, ambient), shown only to readers who have not asked for less of it.
- GIF or MP4 of a moving figure.
- A lint gate for overlaps, spacing, text size and contrast. There is no flag to silence it.

## Without an agent

The npm package gives the same generator as a command, `figuratively`, from the first release (`npm install -g figuratively@alpha`). From source, with Node 22.18 or later:

```sh
npm install
npm run build
```

```sh
node dist/cli.js lint  examples/scale-out-lab.json                    # static checks
node dist/cli.js check examples/scale-out-lab.json                    # the same, then in Chrome
node dist/cli.js build examples/scale-out-lab.json --out ../figures
node dist/cli.js build examples/study-loop.json --format gif --out ../figures
```

`check` and video export need an installed Google Chrome. `--format mp4` also works. The built-in encoder needs nothing else; `--encoder ffmpeg` uses the `ffmpeg` on your `PATH`, which usually gives smaller files.

From code:

```js
import { loadSpec, renderSvg } from 'figuratively';

const svg = await renderSvg(loadSpec('figure.json'), 'light');
```

`renderSvg` does not run the lint gate; use the command for that.

## The spec

[Every field](skills/figuratively/references/spec.md), and three working [examples](examples/). The [skill](skills/figuratively/SKILL.md) tells the agent how to write a spec from a claim, look at the result and write its alt text.

## Limits

- Figures of parts and connections: flows, architectures, loops, lifecycles. No sequence, class, entity or Gantt diagrams.
- You place things on a grid; there is no automatic placement.
- Terminal lines, switch ports, app and checklist rows: 1 to 3 each. Text inside an object is short.
- One edge per direction between two things. Edge labels are read by screen readers; one is drawn only with `show: true`.
- A figure has notes or steps, not both.
- Rendering is checked in Chrome. Firefox and Safari are not yet verified.

## Credits and licence

Icons are [Lucide](https://lucide.dev); type is Inter and JetBrains Mono. Full list in [NOTICE](NOTICE).

[Apache-2.0](LICENSE). See [CONTRIBUTING](CONTRIBUTING.md); commits are signed off under the DCO.
