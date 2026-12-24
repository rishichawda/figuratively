import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function person(node: Extract<NodeSpec, { kind: 'person' }>, p: Palette): Drawing {
  const { hue, deep, tint, edge } = palette('client', p);
  return {
    shapes: `<rect x="22" y="2" width="88" height="102" rx="14" fill="${tint}" ${outline(edge)}/><rect x="56" y="8" width="20" height="6" rx="3" fill="${deep}"/>`
      + `<circle cx="66" cy="38" r="17" fill="${p.screen}" ${outline(edge)}/><path d="M36 76c0-18 13-24 30-24s30 6 30 24z" fill="${p.screen}" ${outline(edge)} stroke-linejoin="round"/>`
      + `<rect x="30" y="82" width="72" height="18" rx="6" fill="${p.screen}" ${outline(edge)}/><circle class="act" cx="92" cy="14" r="3.5" fill="${hue}"/>`,
    slots: [{ text: node.detail.badge, face: 'mono700', x: 66, y: 96, anchor: 'middle', fill: p.ink, max: 68, ground: p.screen }],
  };
}
