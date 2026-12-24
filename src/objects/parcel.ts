import { outline, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function parcel(node: Extract<NodeSpec, { kind: 'parcel' }>, p: Palette): Drawing {
  const { hue, tint, edge } = palette('lb', p);
  const face = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}"${more} ${outline(edge)} stroke-linejoin="round"/>`;
  return {
    shapes: face('M66 4l56 24-56 24-56-24z', tint) + face('M10 28l56 24v54L10 82z', tint) + face('M122 28L66 52v54l56-24z', tint)
      + '<path d="M10 28l56 24v54L10 82z" fill="#000000" fill-opacity=".07"/>' + face('M38 16l56 24v20l-9 4V44L29 20z', hue)
      + `<rect class="act" x="18" y="60" width="42" height="20" rx="3" fill="${p.screen}" ${outline(edge)}/>`,
    slots: [{ text: node.detail.label, face: 'mono700', x: 39, y: 75, anchor: 'middle', fill: p.ink, max: 38, ground: p.screen }],
  };
}
