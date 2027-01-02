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

The skill needs Node 22.18 or later, and there are no packages to install. To check a figure or make a PNG, GIF or MP4, you also need Google Chrome.

## Ask your agent

<table align="left">
<tr><td width="346" valign="top">“Show what happens when a card is declined: email, wait three days, charge again, until it is paid.”</td></tr>
<tr><td align="center"><a href="gallery/payment-retry.dusk.narrow.svg#gh-dark-mode-only"><img src="gallery/payment-retry.dusk.narrow.svg#gh-dark-mode-only" alt="A renewal charge is approved and paid, or declined: then an email, a three day wait and a dashed arrow back to try again." width="320"></a><a href="gallery/payment-retry.light.narrow.svg#gh-light-mode-only"><img src="gallery/payment-retry.light.narrow.svg#gh-light-mode-only" alt="A renewal charge is approved and paid, or declined: then an email, a three day wait and a dashed arrow back to try again." width="320"></a></td></tr>
</table>

<table align="left">
<tr><td width="346" valign="top">“Show what my agent does with a question: it picks tools, then answers with sources.”</td></tr>
<tr><td align="center"><a href="gallery/agent-tools.dusk.narrow.svg#gh-dark-mode-only"><img src="gallery/agent-tools.dusk.narrow.svg#gh-dark-mode-only" alt="You ask, the agent picks from search, code and your files, and writes an answer with its sources." width="320"></a><a href="gallery/agent-tools.light.narrow.svg#gh-light-mode-only"><img src="gallery/agent-tools.light.narrow.svg#gh-light-mode-only" alt="You ask, the agent picks from search, code and your files, and writes an answer with its sources." width="320"></a></td></tr>
</table>

<br clear="all">

The agent writes a short JSON spec and builds the figure from it. Then it looks at the result, fixes what is wrong and writes the alt text.

## What you get

| Output | For |
|---|---|
| SVG, `light`, `dusk` or `mono`, fonts embedded | articles and docs |
| 320 px SVG and an HTML `<picture>` snippet | phones |
| PNG, GIF, MP4 | posts, slides, chat |
| A still copy of a moving SVG | readers who ask for less motion |
| Alt text and descriptions | screen readers |

<details>
<summary>Command line and code use</summary>

The npm package installs the same generator as a command:

```sh
npm install -g figuratively@alpha
```

```sh
figuratively place my-spec.json                              # finds a position for every object
figuratively lint  my-spec.json                              # static checks
figuratively check my-spec.json                              # the same, then in Chrome
figuratively build my-spec.json --out ../figures
figuratively build my-spec.json --format gif --out ../figures   # or png, mp4
```

A spec lists the objects in the figure and the connections between them:

```json
{
  "meta": { "id": "backup", "title": "Nightly backup", "alt": "The app writes to a database, which is copied to storage every night.", "themes": ["light"] },
  "nodes": [
    { "id": "app", "kind": "browser", "title": "App", "lines": [] },
    { "id": "data", "kind": "database", "title": "Database", "lines": ["one row per order"], "detail": ["orders"] },
    { "id": "copy", "kind": "storage-bucket", "title": "Storage", "lines": ["kept 30 days"], "detail": ["copies"] }
  ],
  "edges": [
    { "from": "app", "to": "data", "label": "saves", "line": "arrow", "show": true },
    { "from": "data", "to": "copy", "label": "every night", "line": "dashed", "show": true }
  ]
}
```

`place` writes the positions into the file, for both the wide figure and the 320 px one. You can change any of them by hand. If you run `place` again later, it only looks for the missing positions and keeps the other objects in order.

Set `meta.column` to the width of your page's column. If the figure can't be made to fit, `meta.fit` decides what the HTML snippet does: `scroll` puts the figure in a box that scrolls sideways, `shrink` makes the whole figure smaller, and `phone` shows the 320 px figure. `build --format png` makes a picture of each, so you can compare them.

`check`, PNG, GIF and MP4 need Google Chrome. Videos are made with a built-in encoder. If you have `ffmpeg` on your `PATH`, `--encoder ffmpeg` usually gives smaller files.

A GIF or MP4 build writes only the videos, `<id>.<theme>.gif` and `<id>.<theme>.narrow.gif`. A PNG build writes only the pictures, and shows a moving figure at rest. For the SVGs, run `build` without `--format`.

`lint` looks for overlaps, tight spacing, small text and low contrast. There is no flag to turn a finding off.

From code:

```js
import { formatFindings, lint, loadSpec, renderSvg } from 'figuratively';

const spec = loadSpec('my-spec.json');
const findings = lint(spec);
if (findings.length) throw new Error(formatFindings(findings));
const svg = await renderSvg(spec, 'light');
```

`renderSvg` doesn't run `lint` for you, so call it first.

[spec.md](skills/figuratively/references/spec.md) describes every field, and [examples](examples/) has specs that work. Your agent reads the [skill](skills/figuratively/SKILL.md), which tells it how to turn a claim into a spec, look at the result and write the alt text.

</details>

## Future scope

figuratively draws parts and the connections between them, such as flows, architectures, loops and lifecycles. It can't do these yet:

- Sequence, class, entity and Gantt diagrams.
- More than three short texts on one object.
- More than one edge in the same direction between two objects.
- Edge labels that are drawn by default. Screen readers read all of them, but a label is only drawn if you set `show`.
- Notes and steps in the same figure.

## Credits and licence

The objects come from [figuratively icons](https://icons.figuratively.dev), and the fonts are Inter and JetBrains Mono. The full list is in [NOTICE](NOTICE).

figuratively is licensed under [Apache-2.0](LICENSE). That doesn't include the logo, which has [its own terms](brand/LICENSE).

To contribute, start with [CONTRIBUTING](CONTRIBUTING.md). Commits need a sign-off under the DCO.
