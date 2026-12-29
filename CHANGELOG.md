# Changelog

Changes that users of the skill, the command or the npm package notice. Dates are UTC.

## [0.1.0-alpha.2] - 2026-12-25

### Added

- Arrows: `"line": "arrow"` for a step or a direction, `"dashed"` for what happens sometimes or later. A connection without `line` is still a cable.
- `"show": "wide"` or `"narrow"` draws an edge label in one figure only.
- `--format png` makes a picture of each figure, a moving one at rest.
- A `.still.svg` copy of each moving SVG, which the HTML snippet serves to readers who ask for less motion. Keep both files beside the page.
- `lint` and `formatFindings` can be imported from code.
- Four examples: an agent and its tools, a failed payment, a sleep study and a news tip.

### Changed

- Figures look slightly different when you build them again: thinner cables, clearer moving colours and tidier paths on phones.
- The wide figure grows to fit its edge labels.
- `lint` refuses blank lines, blank text inside objects and unevenly spaced groups.
- `meta.column` must be 320 or more.
- Options that would do nothing, such as `lint --out`, are errors.
- The skill looks at its work with `--format png` and downloads nothing for it.

### Fixed

- Text under a switch, cloud or queue is readable in the object's shadow.
- A video that cannot be made fails before filming starts and leaves no files behind.

## [0.1.0-alpha.1] - 2026-12-24

### Changed

- The `scale-out-lab` example moves.
- README examples stack on a phone.
- npm releases are staged from GitHub with trusted publishing.

### Fixed

- Building the skill no longer drops files under paths with non-ASCII letters on Windows.

## [0.1.0-alpha.0] - 2026-12-24

First release: a small JSON spec in, a self-contained SVG figure out.

### Added

- SVG in `light`, `dusk` and `mono` with fonts embedded, a 320 px layout and a `<picture>` snippet for phones.
- GIF and MP4 export.
- Drawn objects for systems and processes, and Lucide icons.
- Alt text, and a lint gate for overlaps, text size and contrast.

[0.1.0-alpha.2]: https://github.com/rishichawda/figuratively/compare/v0.1.0-alpha.1...v0.1.0-alpha.2
[0.1.0-alpha.1]: https://github.com/rishichawda/figuratively/compare/v0.1.0-alpha.0...v0.1.0-alpha.1
[0.1.0-alpha.0]: https://github.com/rishichawda/figuratively/releases/tag/v0.1.0-alpha.0
