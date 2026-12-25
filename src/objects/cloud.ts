import { softEdge } from '../theme/color.ts';
import { hardestGround, outline, palette, underObject, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function cloud(node: Extract<NodeSpec, { kind: 'cloud' }>, p: Palette): Drawing {
  const { hue, deep, tint, edge } = palette('db', p);
  const server = (y: number) => `<rect x="36" y="${y}" width="60" height="15" rx="4" fill="${p.screen}" ${outline(edge)}/><rect x="54" y="${y + 6}" width="32" height="3" rx="1.5" fill="${edge}"/>`;
  return {
    shapes: `<path d="M32 82C14 82 4 70 4 58c0-13 10-22 23-22 3-19 19-31 38-31 20 0 35 12 39 29 15 0 25 10 25 24s-11 24-27 24z" fill="${tint}" ${outline(edge)}/>`
      + server(40) + server(59) + `<g class="act"><circle cx="45" cy="47.5" r="2.8" fill="${hue}"/><circle cx="45" cy="66.5" r="2.8" fill="${hue}"/></g>`,
    slots: [{ text: node.detail.region, face: 'mono700', x: 66, y: 101, anchor: 'middle', fill: softEdge(deep, underObject(hardestGround(p), p), 4.5), under: true, max: 120 }],
  };
}
