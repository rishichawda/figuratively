import { softEdge } from '../theme/color.ts';
import { hardestGround, outline, palette, underObject, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function queue(node: Extract<NodeSpec, { kind: 'queue' }>, p: Palette): Drawing {
  const { hue, deep, tint, edge } = palette('lb', p);
  const item = (i: number, fill: string) => `<rect x="${12 + i * 29}" y="28" width="22" height="30" rx="4" fill="${fill}" ${outline(edge)}/>`
    + `<rect x="${16 + i * 29}" y="35" width="14" height="3" rx="1.5" fill="${hue}"/><rect x="${16 + i * 29}" y="42" width="9" height="3" rx="1.5" fill="${hue}"/>`
    + `<circle cx="${23 + i * 29}" cy="66" r="2.5" fill="#8A5A10"/>`;
  return {
    // the last one is next to be taken
    shapes: `<rect x="1" y="18" width="130" height="58" rx="12" fill="${tint}" ${outline(edge)}/>`
      + [0, 1, 2].map(i => item(i, p.socket)).join('') + `<g class="act">${item(3, '#FFFFFF')}</g>`,
    slots: [{ text: node.detail.label, face: 'mono500', x: 66, y: 95, anchor: 'middle', fill: softEdge(deep, underObject(hardestGround(p), p), 4.5), under: true, max: 120 }],
  };
}
