import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function bucket(node: Extract<NodeSpec, { kind: 'bucket' }>, p: Palette): Drawing {
  const { hue, tint, edge } = palette('db', p);
  const lid = (fill: string, more = '') => `<ellipse cx="66" cy="18" rx="52" ry="12" fill="${fill}"${more} ${outline(edge)}/>`;
  return {
    shapes: `<path d="M14 18l13 76c3 13 75 13 78 0l13-76" fill="${tint}" ${outline(edge)}/>` + lid(tint) + lid('#FFFFFF', ` fill-opacity="${p.gloss}"`)
      + `<g class="act"><rect x="42" y="40" width="20" height="20" rx="4" fill="${hue}" ${outline(edge)}/><rect x="70" y="40" width="20" height="20" rx="4" fill="${p.screen}" ${outline(edge)}/></g>`,
    slots: [{ text: node.detail.name, face: 'mono700', x: 66, y: 84, anchor: 'middle', fill: p.ink, max: 76, ground: tint }],
  };
}
