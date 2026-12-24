import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { outline, palette, type Drawing } from './shared.ts';

export function checklist(node: Extract<NodeSpec, { kind: 'checklist' }>, p: Palette): Drawing {
  const { deep, tint, edge } = palette('lb', p);
  const rows = node.detail.rows.map((text, i) => ({ text, y: 44 + i * 24 }));
  return {
    shapes: `<rect x="16" y="12" width="128" height="100" rx="10" fill="${tint}" ${outline(edge)}/><rect x="56" y="3" width="48" height="18" rx="6" fill="${deep}"/>`
      + rows.map(r => `<rect x="26" y="${r.y - 11}" width="14" height="14" rx="3" fill="${p.screen}" ${outline(edge)}/>`).join('')
      + `<path class="act" d="M29 39l4 4l8-11" fill="none" stroke="${edge}" stroke-width="3" stroke-linecap="round" pathLength="10" stroke-dasharray="10"/>`,
    slots: rows.map(r => ({ text: r.text, face: 'mono500', x: 46, y: r.y, fill: p.ink, max: 94, ground: tint })),
  };
}
