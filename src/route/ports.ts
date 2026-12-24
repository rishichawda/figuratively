import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Layout } from '../layout/layout.ts';
import type { Box } from '../objects/index.ts';

export type Side = 'left' | 'right' | 'top' | 'bottom';

export function sides(a: Box, b: Box): [Side, Side] {
  if (a.x + a.w <= b.x) return ['right', 'left'];
  if (b.x + b.w <= a.x) return ['left', 'right'];
  return a.y < b.y ? ['bottom', 'top'] : ['top', 'bottom'];
}

/** A group's wall, or a node's drawn object. */
export const target = (l: Layout, id: string): Box => l.nodes.get(id)?.art ?? l.groups.get(id)!.box;

/** The sides an edge uses and the boxes its ends attach to; top to bottom a node ends below its labels. */
export function attach(l: Layout, from: string, to: string) {
  const [fromSide, toSide] = sides(target(l, from), target(l, to));
  const vertical = fromSide === 'top' || fromSide === 'bottom';
  const boxOf = (id: string): Box => {
    const node = l.nodes.get(id);
    return node && vertical ? { x: node.art.x, y: node.box.y, w: node.art.w, h: node.box.h + tokens.space.labelGap } : target(l, id);
  };
  return { fromSide, toSide, a: boxOf(from), b: boxOf(to) };
}
