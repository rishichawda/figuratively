import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { outline, palette, type Drawing } from './shared.ts';

export function question(node: Extract<NodeSpec, { kind: 'question' }>, p: Palette): Drawing {
  const { tint, edge } = palette('client', p);
  return {
    shapes: `<path d="M24 8H136A16 16 0 0 1 152 24V72A16 16 0 0 1 136 88H66L38 108V88H24A16 16 0 0 1 8 72V24A16 16 0 0 1 24 8Z" fill="${tint}" ${outline(edge)} stroke-linejoin="round"/>`
      // a path, not a letter: a letter would depend on what the other text put into the font
      + `<g class="act"><path d="M31 37c0-6 5-9 10-9s10 3 10 8c0 8-10 8-10 16" fill="none" stroke="${p.ink}" stroke-width="7" stroke-linecap="round"/><circle cx="41" cy="63" r="4.5" fill="${p.ink}"/></g>`
      + `<path d="M72 34H134M72 48H118" fill="none" stroke="${edge}" stroke-width="6" stroke-linecap="round"/>`,
    slots: [{ text: node.detail.text, face: 'mono700', x: 106, y: 74, anchor: 'middle', fill: p.ink, max: 80, ground: tint }],
  };
}
