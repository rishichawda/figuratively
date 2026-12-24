import { iconSvg } from '../assets.ts';
import type { NodeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { SpecError } from '../spec/load.ts';
import { outline, palette, type Drawing } from './shared.ts';

/** The shapes of a Lucide icon, without its own <svg> wrapper. */
function lucide(nodeId: string, name: string): string {
  const unknown = new SpecError(`node "${nodeId}": there is no Lucide icon "${name}"`);
  const file = /^[a-z0-9-]+$/.test(name) ? iconSvg(name) : undefined;
  if (file === undefined) throw unknown;
  return file.slice(file.indexOf('>', file.indexOf('<svg')) + 1, file.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '');
}

export function icon(node: Extract<NodeSpec, { kind: 'icon' }>, p: Palette): Drawing {
  const { tint, edge } = palette(node.detail.role ?? 'client', p);
  return {
    shapes: `<rect x="1" y="1" width="98" height="98" rx="22" fill="${tint}" ${outline(edge)}/>`
      + `<svg x="22" y="22" width="56" height="56" viewBox="0 0 24 24"><g class="act" fill="none" stroke="${p.ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${lucide(node.id, node.detail.name)}</g></svg>`,
    slots: [],
  };
}
