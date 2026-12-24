import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function phone(_node: Extract<NodeSpec, { kind: 'phone' }>, p: Palette): Drawing {
  const { hue, tint, edge } = palette('cache', p);
  const cards = [0, 1, 2].map(i => `<rect x="45" y="${16 + i * 25}" width="42" height="19" rx="5" fill="${tint}" ${outline(edge)}/>`
    + `<circle cx="54" cy="${25.5 + i * 25}" r="3.5" fill="${hue}"/><rect x="62" y="${24 + i * 25}" width="19" height="3" rx="1.5" fill="${edge}"/>`).join('');
  return {
    shapes: `<rect x="34" width="64" height="106" rx="14" fill="${p.terminal.body}"/><rect x="39" y="8" width="54" height="90" rx="8" fill="${p.screen}"/>`
      + `<rect x="55" y="3" width="22" height="3" rx="1.5" fill="#8D99B5"/><g class="act">${cards}</g><rect x="55" y="100.5" width="22" height="3" rx="1.5" fill="#8D99B5"/>`,
    slots: [],
  };
}
