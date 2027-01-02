---
title: Themes and motion
---

`meta.themes` sets the colours, and `meta.motion` sets how the figure moves.

## Themes

| Theme | Use it for |
|---|---|
| `light` | light pages |
| `dusk` | dark pages |
| `mono` | pages that use one colour |

```json title="figure.json"
"meta": { "themes": ["light", "dusk"] }
```

The build writes one set of files per theme.

## Motion

| Motion | Use it for |
|---|---|
| `flow` | requests or data moving through parts |
| `story` | an order of events, with one caption each in `steps` |
| `ambient` | a little movement that doesn't show a flow or an order |
| `none` | figures that don't need to move |

Readers who have asked their system for less motion see a still figure. Make sure it tells them the same thing as the moving one.

## GIF and MP4

```sh title="terminal"
figuratively build figure.json --format gif --out ../figures
figuratively build figure.json --format mp4 --out ../figures
```

You get one file per theme and width for each moving figure. Both formats need Google Chrome.
