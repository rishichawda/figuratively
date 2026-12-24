import tokens from '../theme/tokens.json' with { type: 'json' };
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { dots, outline, palette, type Drawing } from './shared.ts';

const BAR_WIDTHS = [66, 38, 74];

export function app(node: Extract<NodeSpec, { kind: 'app' }>, p: Palette): Drawing {
  const { hue, edge } = palette('app', p);
  const rows = node.detail.rows.map((text, i) => ({ text, y: 48 + i * 19, width: BAR_WIDTHS[i]! }));
  return {
    shapes: `<rect x="1" y="1" width="130" height="98" rx="10" fill="${p.screen}" ${outline(edge)}/>`
      + `<path d="M1 11A10 10 0 0 1 11 1h110a10 10 0 0 1 10 10v14H1z" fill="${hue}"/>`
      + dots(14, 13, ['#FFFFFF', '#FFFFFF', '#FFFFFF'], 3, 10)
      + rows.map(r => `<rect class="act" x="52" y="${r.y - 9}" width="${r.width}" height="8" rx="4" fill="${hue}"/>`).join(''),
    slots: rows.map(r => ({ text: r.text, face: 'mono500', x: 12, y: r.y, fill: p.sub, max: 38, ground: p.screen })),
  };
}
