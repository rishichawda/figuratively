# Security

## Report a problem

[Report it privately](https://github.com/rishichawda/figuratively/security/advisories/new) on GitHub, not in a public issue. Add the spec, the command and the version (`figuratively --version`), and say what an attacker gains.

Fixes go into the next release and older versions get none, so try the newest one before you report.

## What it does on your machine

- It works offline and sends nothing anywhere. There is no telemetry.
- It reads the spec you name and its own files, and writes figures into the `--out` folder only. File names come from `meta.id`, which holds letters, digits, `-` and `_`.
- `check`, PNG, GIF and MP4 start the Google Chrome you have installed. `--encoder ffmpeg` runs the `ffmpeg` on your `PATH`, on a temporary folder that is deleted afterwards.

## Specs from people you do not trust

Text from a spec is escaped in the SVG, the HTML snippet and the `.md` description, so it stays text. Script, markup or an outside address that gets through is a security problem: please report it.

Some Markdown renderers, GitHub's among them, turn a plain web or email address into a link. In a `.md` description, that address came from the spec.
