import { dots, outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function browser(_node: Extract<NodeSpec, { kind: 'browser' }>, p: Palette): Drawing {
  const { hue, tint, edge } = palette('client', p);
  return {
    shapes: `<rect x="1" y="1" width="130" height="98" rx="10" fill="${p.screen}" ${outline(edge)}/><path d="M1 11A10 10 0 0 1 11 1h110a10 10 0 0 1 10 10v14H1z" fill="${hue}"/>`
      + dots(14, 13, ['#FFFFFF', '#FFFFFF', '#FFFFFF'], 3, 10) + '<rect x="46" y="7" width="74" height="12" rx="6" fill="#FFFFFF"/>'
      + `<rect x="12" y="34" width="46" height="30" rx="5" fill="${tint}" ${outline(edge)}/><rect class="act" x="66" y="36" width="54" height="8" rx="4" fill="${hue}"/>`
      + `<rect x="66" y="50" width="40" height="8" rx="4" fill="${tint}"/><rect x="12" y="74" width="108" height="8" rx="4" fill="${tint}"/><rect x="12" y="87" width="70" height="6" rx="3" fill="${hue}"/>`,
    slots: [],
  };
}
