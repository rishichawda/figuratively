import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { outline, palette, type Drawing } from './shared.ts';

export function timer(node: Extract<NodeSpec, { kind: 'timer' }>, p: Palette): Drawing {
  const { deep, tint, edge } = palette('app', p);
  return {
    shapes: `<rect x="69" y="1" width="22" height="12" rx="4" fill="${deep}"/><circle cx="80" cy="62" r="50" fill="${tint}" ${outline(edge)}/>`
      + `<circle cx="80" cy="62" r="40" fill="${p.screen}" ${outline(edge)}/><path d="M80 27v8M115 62h-8M45 62h8" fill="none" ${outline(edge)} stroke-linecap="round"/>`
      + `<g class="act"><path d="M80 62L94 46" stroke="${p.ink}" stroke-width="4" stroke-linecap="round"/></g><circle cx="80" cy="62" r="5" fill="${p.ink}"/>`,
    slots: [{ text: node.detail.value, face: 'mono700', x: 80, y: 90, anchor: 'middle', fill: p.ink, max: 60, ground: p.screen }],
  };
}
