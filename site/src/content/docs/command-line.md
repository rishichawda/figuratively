---
title: Command line
---

The npm package gives the generator as a command, `figuratively`. It needs Node 22.18 or later.

## Install

```sh title="terminal"
npm install -g figuratively@alpha
```

## Commands

```text title="usage" wrap
figuratively place <spec.json>
figuratively build <spec.json> [--out <dir>] [--format svg|png|gif|mp4] [--encoder builtin|ffmpeg]
figuratively lint <spec.json>
figuratively check <spec.json>
figuratively --help
figuratively --version
```

| Command | What it does |
|---|---|
| `place` | Finds a position for every object without one and writes it into the spec |
| `lint` | Static checks of the spec and the layout |
| `check` | The same, then the built figure in Google Chrome |
| `build` | Writes the figures, into `out` unless `--out` says otherwise |

## Options

| Option | Values |
|---|---|
| `--out` | the folder to write into |
| `--format` | `svg` (default), `png`, `gif`, `mp4` |
| `--encoder` | `builtin` (default), `ffmpeg`, which uses the `ffmpeg` on your `PATH` |

A `gif` or `mp4` build writes only the videos, for example `agent-tools.light.gif` and `agent-tools.light.narrow.gif`. A `png` build writes only the pictures, at twice the size of the figure; a moving figure is shown at rest. All three need Google Chrome. Run `build` again without `--format` for the SVGs. `place`, `lint` and `check` take no options.

A figure wider than `meta.column` is built all the same. `place` and `build` then list the ways to show it, and a `png` build adds a picture of each, for example `agent-tools.light.scroll.png`. See [fit the column](/write-a-spec/#fit-the-column).

The exit code is `0` on success, `1` for findings, a failed build or no placement that passes, and `2` for a wrong command line.
