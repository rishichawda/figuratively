---
title: Command line
---

The npm package installs the generator as a command, `figuratively`. It needs Node 22.18 or later.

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
| `place` | Finds the missing positions and writes them into the spec |
| `lint` | Checks the spec and the layout without a browser |
| `check` | Does what `lint` does, then checks the built figure in Google Chrome |
| `build` | Writes the figures to the folder `out`, or to the one you name with `--out` |

## Options

| Option | Values |
|---|---|
| `--out` | the folder to write into |
| `--format` | `svg` (default), `png`, `gif`, `mp4` |
| `--encoder` | `builtin` (default), `ffmpeg`, which uses the `ffmpeg` on your `PATH` |

A `gif` or `mp4` build writes only the videos, for example `agent-tools.light.gif` and `agent-tools.light.narrow.gif`. A `png` build writes only the pictures, at twice the size of the figure, and shows a moving figure at rest. All three need Google Chrome. For the SVGs, run `build` again without `--format`. `place`, `lint` and `check` have no options.

If a figure is wider than `meta.column`, it is still built. `place` and `build` then list the ways to show it, and a `png` build adds a picture of each one, for example `agent-tools.light.scroll.png`. See [fit the column](/write-a-spec/#fit-the-column).

The exit code is `0` if everything worked, and `2` if the command was typed wrong. It is `1` if there are findings, the build fails, or `place` finds no placement that passes.
