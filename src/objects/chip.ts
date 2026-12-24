import tokens from '../theme/tokens.json' with { type: 'json' };
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { outline, palette, type Drawing } from './shared.ts';

export function chip(node: Extract<NodeSpec, { kind: 'chip' }>, p: Palette): Drawing {
  const { deep, tint, edge } = palette('cache', p);
  const four = [0, 1, 2, 3];
  const pins = four.flatMap(i => [0, 90].map(y => `<rect x="${22 + i * 20}" y="${y}" width="6" height="10" rx="2" fill="${deep}"/>`)).join('')
    + four.flatMap(i => [0, 90].map(x => `<rect x="${x}" y="${22 + i * 20}" width="10" height="6" rx="2" fill="${deep}"/>`)).join('');
  const ink = p.ink;
  return {
    shapes: `<g class="act">${pins}</g>` + `<rect x="11" y="11" width="78" height="78" rx="14" fill="${tint}" ${outline(edge)}/>`,
    slots: [
      { text: node.detail.label, face: 'mono500', x: 50, y: 44, anchor: 'middle', fill: ink, max: 70, ground: tint },
      { text: node.detail.value, face: 'mono700', x: 50, y: 66, anchor: 'middle', fill: ink, max: 70, size: 16, ground: tint },
    ],
  };
}
