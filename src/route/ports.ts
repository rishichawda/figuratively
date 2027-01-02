import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Layout, PlacedNode } from '../layout/layout.ts';
import type { Box } from '../objects/index.ts';
import { outlineOf, PLACES } from '../objects/outline.ts';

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

/** A group's wall, or the full box of a node's drawing. */
export const target = (l: Layout, id: string): Box => l.nodes.get(id)?.art ?? l.groups.get(id)!.box;

/** The place measured nearest to this one; the outermost count up to the corners. */
const placeAt = (fraction: number): number => Math.min(PLACES.count - 1, Math.max(0, Math.round((fraction - PLACES.first) / PLACES.step)));

/** How far inside the box of a node its drawing begins, `half` px to both sides of this place. Nothing for the wall of a group, or under the labels. */
function inward(l: Layout, id: string, side: Side, fraction: number, half: number): number {
  const node = l.nodes.get(id);
  if (!node || side === 'bottom') return 0;
  const { box: [, , w, h], [side]: places } = outlineOf(node.kind);
  const [full, own] = isLevel(side) ? [node.art.h, h] : [node.art.w, w];
  const { stackStep } = tokens.space;
  const last = Math.round((node.art.w - w) / stackStep);
  // in a stack, the copy that reaches furthest out at this place; copies step down and to the right
  return Math.min(...Array.from({ length: last + 1 }, (_, copy) => {
    const [first, end] = [-half, half].map(by => (fraction * full - copy * stackStep + by) / own) as [number, number];
    if (end < -1e-9 || first > 1 + 1e-9) return Infinity;
    return Math.min(...places.slice(placeAt(first), placeAt(end) + 1)) + (side === 'right' ? last - copy : copy) * stackStep;
  }));
}

/** Where a cable ends on a side: on the wall of a group, at the drawing of a node, or clear of its labels. The end that arrives has a head or a plug, which is wider than the line. */
export function endOf(l: Layout, id: string, side: Side, fraction = 0.5, into = false): Point {
  const node = l.nodes.get(id);
  const { x, y } = port(node && side === 'bottom' ? standing(node) : target(l, id), side, fraction);
  const by = inward(l, id, side, fraction, into ? tokens.plug.width / 2 : 0);
  return { x: x + (side === 'left' ? by : side === 'right' ? -by : 0), y: y + (side === 'top' ? by : 0) };
}

/** From where to where along the side of a node its cables may end. */
export const ENDS = [0.2, 0.8] as const;

/** The box that free cable is measured from: cut on this side to where the drawing comes out furthest beside any end, or its plug. */
function facing(l: Layout, id: string, side: Side): Box {
  const node = l.nodes.get(id);
  const { x, y, w, h } = node && !isLevel(side) ? standing(node) : target(l, id);
  let by = 0;
  if (node && side !== 'bottom') {
    const { box: [, , wide, high], [side]: places } = outlineOf(node.kind);
    const beside = tokens.plug.width / 2 / (isLevel(side) ? high : wide);
    by = Math.min(...places.slice(placeAt(ENDS[0] - beside), placeAt(ENDS[1] + beside) + 1));
  }
  return { x: x + (side === 'left' ? by : 0), y: y + (side === 'top' ? by : 0), w: w - (isLevel(side) ? by : 0), h: h - (isLevel(side) ? 0 : by) };
}

/** The ends of a corner cable and the boxes they attach to; `across` sets off sideways and arrives from above or below. */
export function turnEnds(l: Layout, from: string, to: string, turn: 'across-down' | 'down-across') {
  const [a, b] = [target(l, from), target(l, to)];
  const across = turn === 'across-down';
  const right = b.x + b.w / 2 > a.x + a.w / 2;
  const below = b.y + b.h / 2 > a.y + a.h / 2;
  const fromSide: Side = across ? (right ? 'right' : 'left') : (below ? 'bottom' : 'top');
  const toSide: Side = across ? (below ? 'top' : 'bottom') : (right ? 'left' : 'right');
  const boxes = { a: facing(l, from, fromSide), b: facing(l, to, toSide) };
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

/** The sides an edge uses and the boxes its ends attach to; top to bottom a node ends below its labels. */
export function attach(l: Layout, from: string, to: string) {
  const [fromSide, toSide] = sides(target(l, from), target(l, to));
  return { fromSide, toSide, a: facing(l, from, fromSide), b: facing(l, to, toSide) };
}
