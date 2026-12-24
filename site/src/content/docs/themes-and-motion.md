---
title: Themes and motion
---

`meta.themes` picks the colours and `meta.motion` picks how the figure moves.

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
| `ambient` | life without order |
| `none` | when stillness says it all |

Motion is shown only to readers who have not asked for less of it. A figure should say the same thing when it stands still.

## GIF and MP4

```sh title="terminal"
figuratively build figure.json --format gif --out ../figures
figuratively build figure.json --format mp4 --out ../figures
```

Each moving figure gives one file per theme and width. Both formats need Google Chrome.
