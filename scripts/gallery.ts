/** Draws every example into gallery/, which the README and the site show. Run after a change in how figures look. */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { frames } from '../src/export/frames.ts';
import { encodeGif } from '../src/export/gif.ts';
import { encodeMp4 } from '../src/export/mp4.ts';
import { place } from '../src/layout/variant.ts';
import { timeline } from '../src/motion/timeline.ts';
import { renderSvg } from '../src/render/svg.ts';
import { loadSpec } from '../src/spec/load.ts';
import { themePalette } from '../src/theme/theme.ts';

/** The site follows the reader's theme, so every example is drawn in both. */
const SITE_THEMES = ['light', 'dusk'] as const;
/** The site's GIF and MP4 tabs show this one; the others stay stills. */
const FILMED = 'request-path';
const FPS = 20;

const root = new URL('../', import.meta.url);
const gallery = new URL('gallery/', root);
rmSync(gallery, { recursive: true, force: true });
mkdirSync(gallery);
for (const name of readdirSync(new URL('examples/', root)).filter(n => n.endsWith('.json'))) {
  const spec = loadSpec(new URL(`examples/${name}`, root).pathname);
  for (const theme of new Set([...SITE_THEMES, ...spec.meta.themes])) {
    writeFileSync(new URL(`${spec.meta.id}.${theme}.svg`, gallery), await renderSvg(spec, theme, 'wide'));
    writeFileSync(new URL(`${spec.meta.id}.${theme}.narrow.svg`, gallery), await renderSvg(spec, theme, 'narrow'));
  }
  if (spec.meta.id !== FILMED) continue;
  for (const theme of SITE_THEMES) {
    const { seconds } = timeline(place(spec, themePalette(theme), 'wide').spec);
    const shot = await frames(await renderSvg(spec, theme, 'wide'), seconds, FPS);
    writeFileSync(new URL(`${spec.meta.id}.${theme}.gif`, gallery), encodeGif(shot, FPS));
    writeFileSync(new URL(`${spec.meta.id}.${theme}.mp4`, gallery), await encodeMp4(shot, FPS));
  }
}
