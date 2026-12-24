import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function mail(node: Extract<NodeSpec, { kind: 'mail' }>, p: Palette): Drawing {
  const { hue, deep, tint, edge } = palette('cache', p);
  return {
    shapes: `<rect x="30" y="6" width="72" height="56" rx="6" fill="${p.screen}" ${outline(edge)}/><rect x="40" y="16" width="40" height="5" rx="2.5" fill="${hue}"/>`
      + `<rect x="40" y="27" width="52" height="4" rx="2" fill="${tint}"/><rect x="40" y="36" width="46" height="4" rx="2" fill="${tint}"/>`
      + `<path d="M8 36l58 38 58-38v54a10 10 0 0 1-10 10H18A10 10 0 0 1 8 90z" fill="${tint}" ${outline(edge)} stroke-linejoin="round"/>`
      + `<path d="M10 96l42-32M122 96L80 64" fill="none" ${outline(edge)}/><circle class="act" cx="112" cy="22" r="16" fill="${p.screen}" stroke="${deep}" stroke-width="3"/>`,
    slots: [{ text: node.detail.count, face: 'mono700', x: 112, y: 27, anchor: 'middle', fill: p.ink, max: 24, ground: p.screen }],
  };
}
