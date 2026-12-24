import { dots, outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function lock(node: Extract<NodeSpec, { kind: 'lock' }>, p: Palette): Drawing {
  const { hue, deep, tint, edge } = palette('lb', p);
  return {
    shapes: `<path d="M42 48V32a24 24 0 0 1 48 0v16" fill="none" stroke="${deep}" stroke-width="9"/><rect x="24" y="44" width="84" height="62" rx="12" fill="${tint}" ${outline(edge)}/>`
      + `<g class="act"><circle cx="66" cy="63" r="8" fill="${p.socket}"/><rect x="63" y="65" width="6" height="14" rx="2" fill="${p.socket}"/></g>`
      + dots(36, 96, [hue, hue, hue], 2.5, 9),
    slots: [{ text: node.detail.label, face: 'mono700', x: 82, y: 100, anchor: 'middle', fill: p.ink, max: 40, ground: tint }],
  };
}
