/** Draws every example into gallery/, which the README and the site show. Run after a change in how figures look. */
import { fileURLToPath } from 'node:url';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { frames } from '../src/export/frames.ts';
import { encodeGif } from '../src/export/gif.ts';
import { encodeMp4 } from '../src/export/mp4.ts';
import { place } from '../src/layout/variant.ts';
import { timeline } from '../src/motion/timeline.ts';
import { unmoving } from '../src/render/still.ts';
import { renderSvg } from '../src/render/svg.ts';
import { loadSpec } from '../src/spec/load.ts';
import { themePalette } from '../src/theme/theme.ts';
import { PART_NAMES, partSvg } from './site-parts.ts';
import data from './gallery.json' with { type: 'json' };

/** The site follows the reader's theme, so every example is drawn in both. */
const SITE_THEMES = ['light', 'dusk'] as const;
/** The videos the site plays; every other figure stays a still. */
const FILMED = data.filmed as Record<string, ('gif' | 'mp4')[]>;
/** The site shows this one in the one-colour theme too. */
const ONE_COLOUR = data.oneColour;
const FPS = 20;

const root = new URL('../', import.meta.url);
const gallery = new URL('gallery/', root);
/** Written together at the end, so that a run that fails leaves the gallery as it was. */
const made = new Map<string, string | Buffer>();
/** Keeps a drawing and, if it moves, its still copy, for the page's pause button. */
function draw(file: string, svg: string) {
  made.set(file, svg);
  const still = unmoving(svg);
  if (still) made.set(`still-${file}`, still);
}
for (const name of readdirSync(new URL('examples/', root)).filter(n => n.endsWith('.json'))) {
  const spec = loadSpec(fileURLToPath(new URL(`examples/${name}`, root)));
  for (const theme of new Set([...SITE_THEMES, ...spec.meta.themes, ...(spec.meta.id === ONE_COLOUR ? ['mono' as const] : [])])) {
    draw(`${spec.meta.id}.${theme}.svg`, await renderSvg(spec, theme, 'wide'));
    draw(`${spec.meta.id}.${theme}.narrow.svg`, await renderSvg(spec, theme, 'narrow'));
  }
  const films = FILMED[spec.meta.id];
  if (!films) continue;
  for (const theme of SITE_THEMES)
    for (const film of films)
      // a phone gets the narrow drawing, so an animation is filmed in both
      for (const variant of film === 'gif' ? (['wide', 'narrow'] as const) : (['wide'] as const)) {
        const { seconds } = timeline(place(spec, themePalette(theme), variant).spec);
        const shot = await frames(await renderSvg(spec, theme, variant), seconds, FPS);
        const file = `${spec.meta.id}.${theme}${variant === 'narrow' ? '.narrow' : ''}.${film}`;
        made.set(file, film === 'gif' ? encodeGif(shot, FPS) : await encodeMp4(shot, FPS));
      }
}
for (const name of PART_NAMES)
  for (const theme of SITE_THEMES) draw(`part-${name}.${theme}.svg`, await partSvg(name, themePalette(theme)));
rmSync(gallery, { recursive: true, force: true });
mkdirSync(gallery);
for (const [file, content] of made) writeFileSync(new URL(file, gallery), content);
