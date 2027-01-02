# Changelog

Changes that users of the skill, the command or the npm package notice. Dates are UTC.

## [0.1.0-alpha.4] - 2027-01-02

Specs from earlier alphas need a few changes. They are listed under "Changed".

### Added

- 899 objects to draw with. Every drawing of [figuratively icons](https://icons.figuratively.dev) is a `kind`, and the [Objects](https://figuratively.dev/reference/objects/) page shows them all. Before, there were 21, and Lucide icons for everything else.
- The message about a `kind` that doesn't exist suggests names that do.
- The skill has a list of all objects and what each one stands for, so that an agent can choose by meaning. It works without a network.
- Every object can take a `role`, which draws it in the colour of that role.

### Changed

- `"kind": "icon"` is gone. Use the name of an object as the `kind`. Some names differ from Lucide's: `package` is `parcel`, `bike` is `bicycle`, and `shopping-cart` is `cart`.
- `detail` is a list of 1 to 3 texts, such as `["orders"]`. Before, it was an object, such as `{ "table": "orders" }`.
- Four names now draw something else, and no message tells you which name to use instead. Use `load-balancer` for what `switch` was, `service` for `app`, `cache` for `chip`, and `storage-bucket` for `bucket`.
- Cables and arrows end at the drawing itself, not at a box around it.
- Words that don't fit inside an object are written under it. Before, `check` refused them. It still refuses text that is too wide for the phone figure.
- In a moving figure, the whole object grows a little at its step.
- The docs, the skill and the messages are written in plainer words.

### Fixed

- When lines with different heads come into the same side of an object, one head no longer hides the other. `check` reports it where they can't be drawn apart.
- A label on a line keeps its distance from the title of another object, so the two don't read as one phrase.
- The copies in a stack no longer run into each other on the phone figure.

## [0.1.0-alpha.3] - 2026-12-30

### Added

- `figuratively place` finds a position for every object that has none and writes it into the spec, for the wide figure and the 320 px one. A spec needs no `layout` any more.
- `meta.fit` says how to show a figure that is wider than its column: `scroll`, `shrink` or `phone`. `build --format png` makes a picture of each.
- `placeDraft`, `loadDraft`, `parseDraft` and `formatSpec` can be imported from code.

### Changed

- Figures can look slightly different when you build them again: arrows that start and end at the same side of an object keep apart, two opposite arrows run straight, and lines meet the cloud at its outline.
- `check` and `lint` refuse an arrow head on a group's title.
- The message for text that is too wide says how many characters fit.
- Labels beside connections are placed more than four times as fast.

### Fixed

- Arrows into a group keep clear of its title, and two opposite arrows into a group with a long title are drawn instead of refused.
- On phones, a line that goes around no longer starts under the arrow head of another.
- The `.md` description keeps HTML and Markdown from a spec as text.
- `figuratively --help` ends with code 0.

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

[0.1.0-alpha.4]: https://github.com/rishichawda/figuratively/compare/v0.1.0-alpha.3...v0.1.0-alpha.4
[0.1.0-alpha.3]: https://github.com/rishichawda/figuratively/compare/v0.1.0-alpha.2...v0.1.0-alpha.3
[0.1.0-alpha.2]: https://github.com/rishichawda/figuratively/compare/v0.1.0-alpha.1...v0.1.0-alpha.2
[0.1.0-alpha.1]: https://github.com/rishichawda/figuratively/compare/v0.1.0-alpha.0...v0.1.0-alpha.1
[0.1.0-alpha.0]: https://github.com/rishichawda/figuratively/releases/tag/v0.1.0-alpha.0
