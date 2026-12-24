import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { outline, palette, type Drawing } from './shared.ts';

export function question(node: Extract<NodeSpec, { kind: 'question' }>, p: Palette): Drawing {
  const { tint, edge } = palette('client', p);
  return {
    shapes: `<path d="M24 8H136A16 16 0 0 1 152 24V72A16 16 0 0 1 136 88H66L38 108V88H24A16 16 0 0 1 8 72V24A16 16 0 0 1 24 8Z" fill="${tint}" ${outline(edge)} stroke-linejoin="round"/>`
      + `<g class="act"><text x="40" y="62" text-anchor="middle" font-family="GFMono" font-size="44" font-weight="700" fill="${p.ink}">?</text></g>`
      + `<path d="M72 34H134M72 48H118" fill="none" stroke="${edge}" stroke-width="6" stroke-linecap="round"/>`,
    slots: [{ text: node.detail.text, face: 'mono700', x: 106, y: 74, anchor: 'middle', fill: p.ink, max: 80, ground: tint }],
  };
}
