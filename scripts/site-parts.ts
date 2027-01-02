/** The loose parts the site scatters behind its pages: every object the site uses, drawn without its labels. */
import { detailRuns, drawObject } from '../src/objects/index.ts';
import { outlineOf } from '../src/objects/outline.ts';
import { objectShadow } from '../src/render/filters.ts';
import { fontFaces } from '../src/render/fonts.ts';
import type { NodeSpec } from '../src/spec/types.ts';
import type { Palette } from '../src/theme/theme.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import gallery from './gallery.json' with { type: 'json' };

/** The words inside each part, or none. */
const DETAILS: Record<string, string[] | null> = gallery.parts;

export const PART_NAMES = Object.keys(DETAILS);

/** One part as a whole SVG file. */
export async function partSvg(name: string, p: Palette): Promise<string> {
  const detail = DETAILS[name];
  const node: NodeSpec = { id: name, kind: name as NodeSpec['kind'], title: name, lines: [], ...(detail && { detail }) };
  const [, , w, h] = outlineOf(name).box;
  const swell = `@media (prefers-reduced-motion:no-preference){.body{transform-box:fill-box;transform-origin:50% 50%;animation:swell 2.4s ease-in-out infinite}@keyframes swell{50%{transform:scale(${tokens.motion.swell})}}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 24}" height="${h + 24}" viewBox="-12 -8 ${w + 24} ${h + 24}">`
    + `<style>${await fontFaces(detailRuns(node))}${swell}</style><defs>${objectShadow(p)}</defs><g filter="url(#object-shadow)">${drawObject(node, p)}</g></svg>\n`;
}
