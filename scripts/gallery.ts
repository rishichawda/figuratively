/** Draws every example into gallery/, which the README shows. Run after a change in how figures look. */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { renderSvg } from '../src/render/svg.ts';
import { loadSpec } from '../src/spec/load.ts';

const root = new URL('../', import.meta.url);
const gallery = new URL('gallery/', root);
rmSync(gallery, { recursive: true, force: true });
mkdirSync(gallery);
for (const name of readdirSync(new URL('examples/', root)).filter(n => n.endsWith('.json'))) {
  const spec = loadSpec(new URL(`examples/${name}`, root).pathname);
  for (const theme of spec.meta.themes) {
    writeFileSync(new URL(`${spec.meta.id}.${theme}.svg`, gallery), await renderSvg(spec, theme, 'wide'));
    writeFileSync(new URL(`${spec.meta.id}.${theme}.narrow.svg`, gallery), await renderSvg(spec, theme, 'narrow'));
  }
}
