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
figuratively build <spec.json> [--out <dir>] [--format svg|png|gif|mp4] [--encoder builtin|ffmpeg]
figuratively lint <spec.json>
figuratively check <spec.json>
figuratively --version
```

| Command | What it does |
|---|---|
| `lint` | Static checks of the spec and the layout |
| `check` | The same, then the built figure in Google Chrome |
| `build` | Writes the figures, into `out` unless `--out` says otherwise |

## Options

| Option | Values |
|---|---|
| `--out` | the folder to write into |
| `--format` | `svg` (default), `png`, `gif`, `mp4` |
| `--encoder` | `builtin` (default), `ffmpeg`, which uses the `ffmpeg` on your `PATH` |

A `gif` or `mp4` build writes only the videos, for example `agent-tools.light.gif` and `agent-tools.light.narrow.gif`. A `png` build writes only the pictures, at twice the size of the figure; a moving figure is shown at rest. All three need Google Chrome. Run `build` again without `--format` for the SVGs. `lint` and `check` take no options.

The exit code is `0` on success, `1` for findings or a failed build, and `2` for a wrong command line.
