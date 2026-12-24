import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { outline, palette, type Drawing } from './shared.ts';

const BARS = [{ x: 40, h: 20 }, { x: 68, h: 30 }, { x: 96, h: 50 }];

export function chart(node: Extract<NodeSpec, { kind: 'chart' }>, p: Palette): Drawing {
  const { hue, deep, edge } = palette('db', p);
  return {
    shapes: `<path d="M80 96V108M56 112H104" fill="none" ${outline(edge)} stroke-linecap="round"/><rect x="14" y="8" width="132" height="88" rx="10" fill="${p.screen}" ${outline(edge)}/>`
      + `<path d="M28 82H132" fill="none" ${outline(edge)}/>`
      + BARS.map((b, i) => `<rect class="act" x="${b.x}" y="${82 - b.h}" width="18" height="${b.h}" rx="3" fill="${i === 2 ? deep : hue}"/>`).join(''),
    slots: [{ text: node.detail.label, face: 'mono700', x: 24, y: 30, fill: p.ink, max: 64, ground: p.screen }],
  };
}
