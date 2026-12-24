import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function agent(_node: Extract<NodeSpec, { kind: 'agent' }>, p: Palette): Drawing {
  const { hue, deep, tint, edge } = palette('client', p);
  const far = palette('lb', p);
  return {
    shapes: `<path d="M22 4h90a16 16 0 0 1 16 16v50a16 16 0 0 1-16 16H62l-28 20V86H22A16 16 0 0 1 6 70V20A16 16 0 0 1 22 4z" fill="${tint}" ${outline(edge)} stroke-linejoin="round"/>`
      + `<rect x="20" y="18" width="94" height="54" rx="8" fill="${p.screen}" ${outline(edge)}/><path d="M32 56c28 0 26-24 56-24" fill="none" stroke="${p.cable}" stroke-width="6" stroke-linecap="round"/>`
      + `<circle cx="32" cy="56" r="7" fill="${hue}" ${outline(edge)}/><rect class="act" x="86" y="24" width="18" height="16" rx="4" fill="${far.hue}" ${outline(far.edge)}/>`
      + `<rect x="96" y="56" width="10" height="4" rx="2" fill="${deep}"/>`,
    slots: [],
  };
}
