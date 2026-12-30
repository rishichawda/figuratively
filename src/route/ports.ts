import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Layout, PlacedNode } from '../layout/layout.ts';
import type { Box } from '../objects/index.ts';

export type Side = 'left' | 'right' | 'top' | 'bottom';

export interface Point { x: number; y: number }

export const isLevel = (side: Side): boolean => side === 'left' || side === 'right';

/** `fraction` is how far along the side the port sits. */
export const port = (b: Box, side: Side, fraction = 0.5): Point =>
  isLevel(side)
    ? { x: side === 'left' ? b.x : b.x + b.w, y: b.y + b.h * fraction }
    : { x: b.x + b.w * fraction, y: side === 'top' ? b.y : b.y + b.h };

/** A node as a cable from above or below meets it: from the top of the object to clear of its labels. */
const standing = ({ art, box }: PlacedNode): Box => ({ x: art.x, y: art.y, w: art.w, h: box.y + box.h + tokens.space.labelGap - art.y });

/** The ends of a corner cable and the boxes they attach to; `across` sets off sideways and arrives from above or below. */
export function turnEnds(l: Layout, from: string, to: string, turn: 'across-down' | 'down-across') {
  const [a, b] = [target(l, from), target(l, to)];
  const across = turn === 'across-down';
  const right = b.x + b.w / 2 > a.x + a.w / 2;
  const below = b.y + b.h / 2 > a.y + a.h / 2;
  const fromSide: Side = across ? (right ? 'right' : 'left') : (below ? 'bottom' : 'top');
  const toSide: Side = across ? (below ? 'top' : 'bottom') : (right ? 'left' : 'right');
  // below a node, cables clear its labels
  const boxOf = (id: string, side: Side): Box => {
    const node = l.nodes.get(id);
    return node && side === 'bottom' ? standing(node) : target(l, id);
  };
  const boxes = { a: boxOf(from, fromSide), b: boxOf(to, toSide) };
  const [start, end] = [port(boxes.a, fromSide), port(boxes.b, toSide)];
  // how far each leg runs the right way; negative when the nodes share a row or column
  const x = (end.x - start.x) * (right ? 1 : -1);
  const y = (end.y - start.y) * (below ? 1 : -1);
  return { ...boxes, fromSide, toSide, x, y, right, below };
}

export function sides(a: Box, b: Box): [Side, Side] {
  if (a.x + a.w <= b.x) return ['right', 'left'];
  if (b.x + b.w <= a.x) return ['left', 'right'];
  return a.y < b.y ? ['bottom', 'top'] : ['top', 'bottom'];
}

/** A group's wall, or a node's drawn object. */
export const target = (l: Layout, id: string): Box => l.nodes.get(id)?.shape ?? l.groups.get(id)!.box;

/** The sides an edge uses and the boxes its ends attach to; top to bottom a node ends below its labels. */
export function attach(l: Layout, from: string, to: string) {
  const [fromSide, toSide] = sides(target(l, from), target(l, to));
  const vertical = fromSide === 'top' || fromSide === 'bottom';
  const boxOf = (id: string): Box => {
    const node = l.nodes.get(id);
    return node && vertical ? standing(node) : target(l, id);
  };
  return { fromSide, toSide, a: boxOf(from), b: boxOf(to) };
}
