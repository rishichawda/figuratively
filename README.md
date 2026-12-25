<p align="center">
  <a href="brand/lockup-dark.png#gh-dark-mode-only"><img src="brand/lockup-dark.png#gh-dark-mode-only" alt="figuratively" width="254"></a><a href="brand/lockup-light.png#gh-light-mode-only"><img src="brand/lockup-light.png#gh-light-mode-only" alt="figuratively" width="254"></a>
</p>

<h1 align="center">Describe it. Your agent draws it.</h1>

<p align="center">Turn a sentence about a system, a loop or a process into a diagram that stays readable on phones and desktops. Animated ones also export as GIF or MP4, ready to post.</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-alpha-8250df" alt="status: alpha">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="license: Apache-2.0"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2022.18-339933" alt="node 22.18 or later">
</p>

<p align="center"><a href="#install">Install</a> · <a href="#ask-your-agent">Ask your agent</a> · <a href="#what-you-get">What you get</a> · <a href="https://figuratively.dev/">Docs</a></p>

---

<p align="center"><a href="gallery/scale-out-lab.dusk.svg#gh-dark-mode-only"><picture><source media="(max-width: 700px)" srcset="gallery/scale-out-lab.dusk.narrow.svg" width="320"><img src="gallery/scale-out-lab.dusk.svg#gh-dark-mode-only" alt="A load generator, a load balancer, three app replicas, a cache and a database, joined by cables." width="776"></picture></a><a href="gallery/scale-out-lab.light.svg#gh-light-mode-only"><picture><source media="(max-width: 700px)" srcset="gallery/scale-out-lab.light.narrow.svg" width="320"><img src="gallery/scale-out-lab.light.svg#gh-light-mode-only" alt="A load generator, a load balancer, three app replicas, a cache and a database, joined by cables." width="776"></picture></a></p>

## Install

```text
# Claude Code
/plugin marketplace add rishichawda/figuratively
/plugin install figuratively@figuratively

# other agents that read SKILL.md
npx skills add rishichawda/figuratively --skill figuratively
```

The skill needs Node 22.18 or later and nothing installed beside it. Checking a figure and making GIF or MP4 also need an installed Google Chrome.

## Ask your agent

<table align="left">
<tr><td width="346" valign="top">“Draw the loop I learn by: ask a question, cut its scope, run a test, explain the numbers, and go round again.”</td></tr>
<tr><td align="center"><a href="gallery/study-loop.dusk.narrow.svg#gh-dark-mode-only"><img src="gallery/study-loop.dusk.narrow.svg#gh-dark-mode-only" alt="Four steps in a loop: ask a question, cut its scope, run a test, explain the numbers." width="320"></a><a href="gallery/study-loop.light.narrow.svg#gh-light-mode-only"><img src="gallery/study-loop.light.narrow.svg#gh-light-mode-only" alt="Four steps in a loop: ask a question, cut its scope, run a test, explain the numbers." width="320"></a></td></tr>
</table>

<table align="left">
<tr><td width="346" valign="top">“Show where a parcel waits between payment and delivery, as a story.”</td></tr>
<tr><td align="center"><a href="gallery/parcel-journey.dusk.narrow.svg#gh-dark-mode-only"><img src="gallery/parcel-journey.dusk.narrow.svg#gh-dark-mode-only" alt="A parcel's journey in four captioned steps: order, pack, sort, deliver." width="320"></a><a href="gallery/parcel-journey.light.narrow.svg#gh-light-mode-only"><img src="gallery/parcel-journey.light.narrow.svg#gh-light-mode-only" alt="A parcel's journey in four captioned steps: order, pack, sort, deliver." width="320"></a></td></tr>
</table>

<br clear="all">

The agent writes a short JSON spec, builds the figure, looks at the result, fixes what is wrong and writes the alt text.

## What you get

| Output | For |
|---|---|
| SVG, `light`, `dusk` or `mono`, fonts embedded | articles and docs |
| 320 px SVG and an HTML `<picture>` snippet | phones |
| GIF, MP4 | posts, slides, chat |
| A still copy of a moving SVG | readers who ask for less motion |
| Alt text and descriptions | screen readers |

<details>
<summary>Command line and code use</summary>

The npm package gives the same generator as a command:

```sh
npm install -g figuratively@alpha
```

```sh
figuratively lint  my-spec.json                              # static checks
figuratively check my-spec.json                              # the same, then in Chrome
figuratively build my-spec.json --out ../figures
figuratively build my-spec.json --format gif --out ../figures   # or --format mp4
```

`check` and video export need an installed Google Chrome. The built-in encoder needs nothing else; `--encoder ffmpeg` uses the `ffmpeg` on your `PATH`, which usually gives smaller files. A GIF or MP4 build writes the videos only, `<id>.<theme>.gif` and `<id>.<theme>.narrow.gif`; run `build` without `--format` for the SVGs. A lint gate checks overlaps, spacing, text size and contrast, and no flag silences it.

From code:

```js
import { formatFindings, lint, loadSpec, renderSvg } from 'figuratively';

const spec = loadSpec('my-spec.json');
const findings = lint(spec);
if (findings.length) throw new Error(formatFindings(findings));
const svg = await renderSvg(spec, 'light');
```

`renderSvg` does not run the lint gate itself, so call `lint` first.

[Every field of the spec](skills/figuratively/references/spec.md), and working [examples](examples/). The [skill](skills/figuratively/SKILL.md) tells the agent how to write a spec from a claim, look at the result and write its alt text.

</details>

## Future scope

- **More diagram types.** Today it draws parts and connections: flows, architectures, loops, lifecycles. Sequence, class, entity and Gantt diagrams are not covered.
- **Automatic placement.** Today things are placed on a grid in the spec.
- **More room inside objects.** Terminal lines, switch ports, app and checklist rows are 1 to 3 each, with short text.
- **More connections and labels.** Today there is one edge per direction between two things. Edge labels are read by screen readers, and one is drawn only with `show: true`.
- **Notes and steps together.** Today a figure has one or the other.
- **More browsers.** Rendering is checked in Chrome. Firefox and Safari are not verified.

## Credits and licence

Icons are [Lucide](https://lucide.dev); type is Inter and JetBrains Mono. Full list in [NOTICE](NOTICE).

[Apache-2.0](LICENSE). The logo is not covered: see [brand/LICENSE](brand/LICENSE). See [CONTRIBUTING](CONTRIBUTING.md); commits are signed off under the DCO.
