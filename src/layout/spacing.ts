import { leg } from '../route/arrow.ts';
import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Box } from '../objects/index.ts';
import type { Layout } from './layout.ts';
import { attach, turnEnds } from '../route/ports.ts';
import type { EdgeSpec } from '../spec/types.ts';

export class SpacingError extends Error {
  override name = 'SpacingError';
  /** The connection that cannot be drawn, when it is one. */
  readonly edge: EdgeSpec | undefined;
  constructor(message: string, edge?: EdgeSpec) {
    super(message);
    this.edge = edge;
  }
}

/** A drawn edge label that fits nowhere along its cable. */
export class LabelError extends SpacingError {
  declare readonly edge: EdgeSpec;
  /** How much further the canvas would have to reach on each side; undefined when that would not help. */
  readonly outside: number | undefined;
  /** The group around the cable whose side walls are in the way, and how much further out each would have to stand. */
  readonly walls: { group: string; by: number } | undefined;
  constructor(edge: EdgeSpec, outside: number | undefined, walls: LabelError['walls']) {
    super(`no room to show the label of edge ${edge.from}->${edge.to}; shorten it, move its ends apart or drop "show"`, edge);
    this.outside = outside;
    this.walls = walls;
  }
}

/** The least length of a cable, by edge, where it is more than usual. */
export type Runs = Map<EdgeSpec, number>;

/** `a` is left of or above `b` for axis x or y. */
export interface Violation {
  a: string; b: string; required: number; actual: number; axis: 'x' | 'y';
  /** The same shortfall measured along the other axis. */
  alternative?: Violation;
}

export const EPSILON = 1e-6;

/** Ids that share a container (or share having none), by container id ('' for the canvas). */
function siblings(l: Layout): Map<string, string[]> {
  const parent = new Map<string, string>();
  for (const g of l.groups.values()) for (const member of g.members) parent.set(member, g.id);
  const families = new Map<string, string[]>();
  for (const id of [...l.nodes.keys(), ...l.groups.keys()]) {
    const key = parent.get(id) ?? '';
    families.set(key, [...(families.get(key) ?? []), id]);
  }
  return families;
}

export function violations(l: Layout, edges: EdgeSpec[] = [], runs: Runs = new Map()): Violation[] {
  const found: Violation[] = [];
  const box = (id: string): Box => (l.nodes.get(id) ?? l.groups.get(id))!.box;
  const { sibling, wallToChild } = tokens.space;
  for (const [parentId, ids] of siblings(l)) {
    for (const [i, first] of ids.entries()) {
      for (const second of ids.slice(i + 1)) {
        const [p, q] = [box(first), box(second)];
        const dx = Math.max(q.x - (p.x + p.w), p.x - (q.x + q.w));
        const dy = Math.max(q.y - (p.y + p.h), p.y - (q.y + q.h));
        const required = l.groups.has(first) || l.groups.has(second) ? wallToChild : sibling;
        const actual = Math.max(dx, dy);
        if (actual >= required - EPSILON) continue;
        const along = (axis: 'x' | 'y'): Violation => {
          const ordered = p[axis] + (axis === 'x' ? p.w : p.h) / 2 <= q[axis] + (axis === 'x' ? q.w : q.h) / 2;
          const [a, b] = ordered ? [first, second] : [second, first];
          return { a, b, required, actual: axis === 'x' ? dx : dy, axis };
        };
        const [axis, other] = dx >= dy ? ['x', 'y'] as const : ['y', 'x'] as const;
        found.push({ ...along(axis), alternative: along(other) });
      }
    }
    if (!parentId) continue;
    const wall = box(parentId);
    for (const id of ids) {
      const c = box(id);
      const insets = [
        ['x', c.x - wall.x], ['x', wall.x + wall.w - c.x - c.w], ['y', c.y - wall.y], ['y', wall.y + wall.h - c.y - c.h],
      ] as const;
      for (const [axis, actual] of insets)
        if (actual < wallToChild - EPSILON) found.push({ a: parentId, b: id, required: wallToChild, actual, axis });
    }
  }
  for (const edge of edges) {
    const { from, to, turn } = edge;
    const minCableRun = runs.get(edge) ?? tokens.space.minCableRun;
    const minLeg = leg(edge, minCableRun);
    if (turn) {
      const ends = turnEnds(l, from, to, turn);
      for (const axis of ['x', 'y'] as const) {
        const actual = ends[axis];
        if (actual < 0 || actual >= minLeg - EPSILON) continue;
        const forward = axis === 'x' ? ends.right : ends.below;
        found.push({ a: forward ? from : to, b: forward ? to : from, required: minLeg, actual, axis });
      }
      continue;
    }
    const { fromSide, a, b } = attach(l, from, to);
    const forward = fromSide === 'right' || fromSide === 'bottom';
    const axis = fromSide === 'left' || fromSide === 'right' ? 'x' : 'y';
    const [first, second] = forward ? [a, b] : [b, a];
    const actual = second[axis] - first[axis] - first[axis === 'x' ? 'w' : 'h'];
    // overlapping ends cannot be moved apart; the router reports those
    if (actual >= 0 && actual < minCableRun - EPSILON)
      found.push({ a: forward ? from : to, b: forward ? to : from, required: minCableRun, actual, axis });
  }
  return found;
}
