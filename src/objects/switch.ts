import tokens from '../theme/tokens.json' with { type: 'json' };
import { softEdge } from '../theme/color.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { hardestGround, outline, palette, underObject, type Drawing } from './shared.ts';

export function networkSwitch(node: Extract<NodeSpec, { kind: 'switch' }>, p: Palette): Drawing {
  const { deep, tint, edge } = palette('lb', p);
  const six = [0, 1, 2, 3, 4, 5];
  const cables = [32, 66, 100]
    .map(x => `<path d="M${x} 24V10" ${outline(edge)} stroke-linecap="round"/><circle cx="${x}" cy="8" r="4" fill="${tint}" ${outline(edge)}/>`)
    .join('');
  const ports = six.map(i => `<rect x="${12 + i * 20}" y="46" width="14" height="20" rx="3" fill="${p.socket}"/>`).join('');
  const leds = six.map(i => `<circle cx="${19 + i * 20}" cy="36" r="2.5" fill="#8A5A10"/>`).join('');
  // the first port is the one in use
  const lit = '<g class="act"><rect x="12" y="46" width="14" height="20" rx="3" fill="#FFFFFF"/><circle cx="19" cy="36" r="2.5" fill="#FFFFFF"/></g>';
  return {
    shapes: cables + `<rect x="1" y="24" width="130" height="54" rx="10" fill="${tint}" ${outline(edge)}/>` + ports + leds + lit,
    slots: [{ text: node.detail.ports.join(' '), face: 'mono500', x: 66, y: 95, anchor: 'middle', fill: softEdge(deep, underObject(hardestGround(p), p), 4.5), under: true, max: 130 }],
  };
}
