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
import { PART_NAMES, partSvg } from './site-parts.ts';

/** The site follows the reader's theme, so every example is drawn in both. */
const SITE_THEMES = ['light', 'dusk'] as const;
/** The videos the site plays; every other figure stays a still. */
const FILMED: Record<string, ('gif' | 'mp4')[]> = { 'request-path': ['gif', 'mp4'], 'study-loop': ['gif'], 'parcel-journey': ['mp4'] };
/** The site shows this one in the one-colour theme too. */
const ONE_COLOUR = 'scale-out-lab';
const FPS = 20;

const root = new URL('../', import.meta.url);
const gallery = new URL('gallery/', root);
rmSync(gallery, { recursive: true, force: true });
mkdirSync(gallery);
for (const name of readdirSync(new URL('examples/', root)).filter(n => n.endsWith('.json'))) {
  const spec = loadSpec(new URL(`examples/${name}`, root).pathname);
  for (const theme of new Set([...SITE_THEMES, ...spec.meta.themes, ...(spec.meta.id === ONE_COLOUR ? ['mono' as const] : [])])) {
    writeFileSync(new URL(`${spec.meta.id}.${theme}.svg`, gallery), await renderSvg(spec, theme, 'wide'));
    writeFileSync(new URL(`${spec.meta.id}.${theme}.narrow.svg`, gallery), await renderSvg(spec, theme, 'narrow'));
  }
  const films = FILMED[spec.meta.id];
  if (!films) continue;
  for (const theme of SITE_THEMES) {
    const { seconds } = timeline(place(spec, themePalette(theme), 'wide').spec);
    const shot = await frames(await renderSvg(spec, theme, 'wide'), seconds, FPS);
    for (const film of films) writeFileSync(new URL(`${spec.meta.id}.${theme}.${film}`, gallery), film === 'gif' ? encodeGif(shot, FPS) : await encodeMp4(shot, FPS));
  }
}
for (const name of PART_NAMES)
  for (const theme of SITE_THEMES) writeFileSync(new URL(`part-${name}.${theme}.svg`, gallery), await partSvg(name, themePalette(theme)));
