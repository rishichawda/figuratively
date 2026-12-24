import tokens from '../theme/tokens.json' with { type: 'json' };
import { SpacingError } from '../layout/spacing.ts';
import type { Layout } from '../layout/layout.ts';
import { textBox, type Box } from '../objects/index.ts';
import { attach, target, type Side } from './ports.ts';
import type { EdgeSpec } from '../spec/types.ts';
import { fmt } from '../render/xml.ts';

interface Point { x: number; y: number }
export interface Cable { id: string; label: string; d: string; from: Point; to: Point; fromSide: Side; toSide: Side; plug: Box }

const SAMPLES = 50;

const centre = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** `fraction` is how far along the side the port sits. */
function port(b: Box, side: Side, fraction: number): Point {
  if (side === 'left' || side === 'right') return { x: side === 'left' ? b.x : b.x + b.w, y: b.y + b.h * fraction };
  return { x: b.x + b.w * fraction, y: side === 'top' ? b.y : b.y + b.h };
}

/** Where each edge end sits on its side: the middle for objects (thirds for opposite pairs), spread out along a container wall. */
function fractions(edges: EdgeSpec[], l: Layout): Map<string, number> {
  const walls = new Map<string, { key: string; order: number }[]>();
  for (const [i, e] of edges.entries()) {
    const { fromSide, toSide } = attach(l, e.from, e.to);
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
  // a cable and its return would otherwise draw one path
  for (const [i, e] of edges.entries()) {
    if (!edges.some(o => o.from === e.to && o.to === e.from)) continue;
    for (const [end, key] of [[e.from, `${i}:from`], [e.to, `${i}:to`]] as const)
      if (!l.groups.has(end)) out.set(key, e.from < e.to ? 1 / 3 : 2 / 3);
  }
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
    const { fromSide, toSide, a, b } = attach(l, edge.from, edge.to);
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
    const curve = Array.from({ length: SAMPLES + 1 }, (_, step) => ({
      x: bezier([from.x, c1.x, c2.x, to.x], step / SAMPLES),
      y: bezier([from.y, c1.y, c2.y, to.y], step / SAMPLES),
    }));
    const crosses = (n: Box) => curve.some(p => p.x > n.x - half && p.x < n.x + n.w + half && p.y > n.y - half && p.y < n.y + n.h + half);

    for (const node of l.nodes.values()) {
      if (!ends.has(node.id)) {
        if (crosses(node.box)) throw new SpacingError(`${name} would run through "${node.id}"; move one of them in the layout`);
      } else if (node.labels.some(label => crosses(textBox(label)))) {
        throw new SpacingError(`${name} would cross the label of "${node.id}"; shorten it or move one of them in the layout`);
      }
    }
    for (const group of l.groups.values())
      if (crosses(group.titleBox))
        throw new SpacingError(`${name} would cross the title of "${group.id}"; shorten it or move one of them in the layout`);
    for (const group of l.groups.values())
      if (!ends.has(group.id) && !within(l, group.id).some(id => id === edge.from || id === edge.to) && crosses(group.box))
        throw new SpacingError(`${name} would cross the container "${group.id}"; move one of them in the layout`);

    const point = (p: Point) => `${fmt(p.x)} ${fmt(p.y)}`;
    const plug: Box = level
      ? { x: forward ? to.x - length : to.x, y: to.y - width / 2, w: length, h: width }
      : { x: to.x - width / 2, y: forward ? to.y - length : to.y, w: width, h: length };
    return {
      id: `edge-${edge.from}.${edge.to}`,
      label: edge.label,
      d: `M${point(from)}C${point(c1)} ${point(c2)} ${point(to)}`,
      from, to, fromSide, toSide, plug,
    };
  });
}
