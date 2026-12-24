import { dots, palette, type Drawing } from './shared.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

export function functionCall(node: Extract<NodeSpec, { kind: 'function' }>, p: Palette): Drawing {
  const { body, bar, ok } = p.terminal;
  const { hue } = palette('client', p);
  const [handler, ...cost] = node.detail.lines;
  return {
    shapes: `<rect width="132" height="100" rx="10" fill="${body}"/><path d="M0 10A10 10 0 0 1 10 0h112a10 10 0 0 1 10 10v12H0z" fill="${bar}"/>`
      + dots(14, 11, ['#FF9C9C', '#FFD584', '#86DDAE'], 3, 10) + `<rect class="act" x="110" y="74" width="8" height="12" rx="1" fill="${ok}"/>`,
    slots: [`λ ${handler}`, ...cost].map((text, i) => ({ text, face: i ? 'mono500' : 'mono700', x: 12, y: 44 + i * 20, fill: i ? ok : hue, max: i ? 94 : 112, ground: body })),
  };
}
