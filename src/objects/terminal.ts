import tokens from '../theme/tokens.json' with { type: 'json' };
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { dots, palette, type Drawing } from './shared.ts';

export function terminal(node: Extract<NodeSpec, { kind: 'terminal' }>, p: Palette): Drawing {
  const { body, bar, ok } = p.terminal;
  const { hue } = palette('client', p);
  return {
    shapes: `<rect width="132" height="100" rx="10" fill="${body}"/><path d="M0 10A10 10 0 0 1 10 0h112a10 10 0 0 1 10 10v12H0z" fill="${bar}"/>`
      + dots(14, 11, ['#FF9C9C', '#FFD584', '#86DDAE'], 3, 10)
      + `<rect class="act" x="12" y="91" width="24" height="3" rx="1.5" fill="${ok}"/>`,
    slots: node.detail.lines.map((text, i) => ({ text, face: i ? 'mono500' : 'mono700', x: 12, y: 44 + i * 20, fill: i ? ok : hue, max: 112, ground: body })),
  };
}
