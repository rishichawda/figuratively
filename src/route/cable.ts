import tokens from '../theme/tokens.json' with { type: 'json' };
import { SpacingError } from '../layout/spacing.ts';
import type { Layout } from '../layout/layout.ts';
import type { Box } from '../objects/index.ts';
import type { EdgeSpec } from '../spec/types.ts';
import { fmt } from '../render/xml.ts';

interface Point { x: number; y: number }
export interface Cable { id: string; label: string; d: string; from: Point; to: Point; plug: Box }

type Side = 'left' | 'right' | 'top' | 'bottom';

const SAMPLES = 50;

const centre = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** The box a cable attaches to: the drawn object of a node, or a group's wall. */
const target = (l: Layout, id: string): Box => l.nodes.get(id)?.art ?? l.groups.get(id)!.box;

function sides(a: Box, b: Box): [Side, Side] {
  if (a.x + a.w <= b.x) return ['right', 'left'];
  if (b.x + b.w <= a.x) return ['left', 'right'];
  return a.y < b.y ? ['bottom', 'top'] : ['top', 'bottom'];
}

/** `fraction` is how far along the side the port sits. */
function port(b: Box, side: Side, fraction: number): Point {
  if (side === 'left' || side === 'right') return { x: side === 'left' ? b.x : b.x + b.w, y: b.y + b.h * fraction };
  return { x: b.x + b.w * fraction, y: side === 'top' ? b.y : b.y + b.h };
}

/** Where each edge end sits on its side: the middle for objects, spread out along a container wall. */
function fractions(edges: EdgeSpec[], l: Layout): Map<string, number> {
  const walls = new Map<string, { key: string; order: number }[]>();
  for (const [i, e] of edges.entries()) {
    const [fromSide, toSide] = sides(target(l, e.from), target(l, e.to));
    for (const [end, other, side, key] of [[e.from, e.to, fromSide, `${i}:from`], [e.to, e.from, toSide, `${i}:to`]] as const) {
      if (!l.groups.has(end)) continue;
      const at = centre(target(l, other));
      const wall = `${end}:${side}`;
      walls.set(wall, [...(walls.get(wall) ?? []), { key, order: side === 'left' || side === 'right' ? at.y : at.x }]);
    }
  }
  const out = new Map<string, number>();
  for (const ends of walls.values())
    ends.sort((a, b) => a.order - b.order).forEach((end, i) => out.set(end.key, (i + 1) / (ends.length + 1)));
  return out;
}

/** Ids of a node or group and everything inside it. */
const within = (l: Layout, id: string): string[] => [id, ...(l.groups.get(id)?.members.flatMap(m => within(l, m)) ?? [])];

const bezier = (p: number[], t: number): number => {
  const u = 1 - t;
  return u * u * u * p[0]! + 3 * u * u * t * p[1]! + 3 * u * t * t * p[2]! + t * t * t * p[3]!;
};

export function route(edges: EdgeSpec[], l: Layout): Cable[] {
  const spread = fractions(edges, l);
  const half = tokens.stroke.cable / 2;
  const { length, width } = tokens.plug;

  return edges.map((edge, i) => {
    const name = `edge ${edge.from}->${edge.to}`;
    const [a, b] = [target(l, edge.from), target(l, edge.to)];
    const [fromSide, toSide] = sides(a, b);
    const from = port(a, fromSide, spread.get(`${i}:from`) ?? 0.5);
    const to = port(b, toSide, spread.get(`${i}:to`) ?? 0.5);
    const level = fromSide === 'left' || fromSide === 'right';
    const forward = fromSide === 'right' || fromSide === 'bottom';
    const run = (level ? to.x - from.x : to.y - from.y) * (forward ? 1 : -1);
    if (run < tokens.space.minCableRun) throw new SpacingError(`${name}: no room for a cable between them`);

    const mid = level ? (from.x + to.x) / 2 : (from.y + to.y) / 2;
    const c1 = level ? { x: mid, y: from.y } : { x: from.x, y: mid };
    const c2 = level ? { x: mid, y: to.y } : { x: to.x, y: mid };

    const ends = new Set([...within(l, edge.from), ...within(l, edge.to)]);
    for (const node of l.nodes.values()) {
      if (ends.has(node.id)) continue;
      const n = node.box;
      for (let step = 0; step <= SAMPLES; step++) {
        const t = step / SAMPLES;
        const x = bezier([from.x, c1.x, c2.x, to.x], t);
        const y = bezier([from.y, c1.y, c2.y, to.y], t);
        if (x > n.x - half && x < n.x + n.w + half && y > n.y - half && y < n.y + n.h + half)
          throw new SpacingError(`${name} would run through "${node.id}"; move one of them in the layout`);
      }
    }

    const point = (p: Point) => `${fmt(p.x)} ${fmt(p.y)}`;
    const plug: Box = level
      ? { x: forward ? to.x - length : to.x, y: to.y - width / 2, w: length, h: width }
      : { x: to.x - width / 2, y: forward ? to.y - length : to.y, w: width, h: length };
    return {
      id: `edge-${edge.from}-${edge.to}`,
      label: edge.label,
      d: `M${point(from)}C${point(c1)} ${point(c2)} ${point(to)}`,
      from, to, plug,
    };
  });
}
