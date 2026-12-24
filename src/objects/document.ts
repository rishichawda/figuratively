import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function documentPage(node: Extract<NodeSpec, { kind: 'document' }>, p: Palette): Drawing {
  const { hue, tint, edge } = palette('db', p);
  return {
    shapes: `<path d="M27 2h54l24 24v70a8 8 0 0 1-8 8H35a8 8 0 0 1-8-8z" fill="${p.screen}" ${outline(edge)} stroke-linejoin="round"/>`
      + `<path d="M81 2v18a6 6 0 0 0 6 6h18z" fill="${tint}" ${outline(edge)} stroke-linejoin="round"/><rect x="39" y="18" width="30" height="8" rx="4" fill="${hue}"/>`
      + [36, 48, 60].map(y => `<rect x="39" y="${y}" width="54" height="5" rx="2.5" fill="${tint}"/>`).join('')
      + `<rect class="act" x="39" y="72" width="34" height="5" rx="2.5" fill="${hue}"/>`,
    slots: [{ text: node.detail.type, face: 'mono700', x: 66, y: 94, anchor: 'middle', fill: p.ink, max: 68, ground: p.screen }],
  };
}
