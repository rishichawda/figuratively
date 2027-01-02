# Security

## Report a problem

[Report it privately](https://github.com/rishichawda/figuratively/security/advisories/new) on GitHub, not in a public issue. Include the spec, the command you ran and the version (`figuratively --version`), and explain what an attacker could do with it.

Fixes go into the next release and not into older versions, so please check first that the newest one still has the problem.

## What it does on your machine

- It works offline and doesn't send any data. There is no telemetry.
- It reads your spec and its own files. Figures are only written to the `--out` folder, and `place` writes positions into your spec. File names come from `meta.id`, which can only contain letters, digits, `-` and `_`.
- `check`, PNG, GIF and MP4 start your installed Google Chrome. `--encoder ffmpeg` runs the `ffmpeg` on your `PATH` in a temporary folder, which is deleted afterwards.

## Specs from people you do not trust

Text from a spec is escaped in the SVG, the HTML snippet and the `.md` description, so it should always stay plain text. If you find a way to get a script, markup or an outside address through, please report it as a security problem.

Some Markdown renderers, including GitHub's, turn a plain web or email address into a link. If you see one in a `.md` description, the address came from the spec.
