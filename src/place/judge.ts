import weights from './weights.json' with { type: 'json' };
import { layout } from '../layout/layout.ts';
import { SpacingError } from '../layout/spacing.ts';
import { route, ways } from '../route/cable.ts';
import type { Point } from '../route/ports.ts';
import type { EdgeSpec, Spec } from '../spec/types.ts';
import { edgeKey, type Graph } from './graph.ts';
import { toGrid, type Cells } from './grid.ts';

/** Which way each corner cable sets off, by the key of its connection. */
export type Turns = Map<string, NonNullable<EdgeSpec['turn']>>;

/** What a grid is worth once its lines are drawn. `blocked` are the connections with no free way, `over` the px past the limit. */
export interface Verdict { cells: Cells; turns: Turns; cost: number; blocked: string[]; over: number; crossings: number }

const W = weights.lines;

/** The spec with these positions and corners, and no others. */
export function withPlaces(spec: Omit<Spec, 'layout'>, cells: Cells, turns: Map<string, EdgeSpec['turn']>): Spec {
  const edges = spec.edges.map((edge): EdgeSpec => {
    const turn = turns.get(edgeKey(edge));
    if (turn) return { ...edge, turn };
    const { turn: _turn, ...straight } = edge;
    return straight;
  });
  return { ...spec, edges, layout: { wide: toGrid(cells) } };
}

const distance = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/** A line as a few straight pieces, with the box around it. */
interface Trace { points: Point[]; length: number; left: number; right: number; top: number; bottom: number }

function trace(samples: Point[]): Trace {
  const points = samples.filter((_, i) => i % 3 === 0 || i === samples.length - 1);
  const [xs, ys] = [points.map(p => p.x), points.map(p => p.y)];
  return {
    points,
    length: points.slice(1).reduce((sum, p, i) => sum + distance(p, points[i]!), 0),
    left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys),
  };
}

const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

function meet(a: Trace, b: Trace): boolean {
  if (a.left > b.right || b.left > a.right || a.top > b.bottom || b.top > a.bottom) return false;
  for (let i = 1; i < a.points.length; i++) {
    const [p, q] = [a.points[i - 1]!, a.points[i]!];
    for (let j = 1; j < b.points.length; j++) {
      const [r, s] = [b.points[j - 1]!, b.points[j]!];
      if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) return true;
    }
  }
  return false;
}

const crossed = (traces: Trace[]): number => traces.reduce((sum, a, i) => sum + traces.slice(i + 1).filter(b => meet(a, b)).length, 0);

/** How many pairs of lines cross. */
export const crossings = (cables: { samples: Point[] }[]): number => crossed(cables.map(c => trace(c.samples)));

interface Costs { crossing: number; sharedEnd: number }
interface Line extends Trace { from: Point; to: Point; own: number }
const lineOf = (way: { samples: Point[]; from: Point; to: Point; turn?: EdgeSpec['turn'] }): Line => {
  const traced = trace(way.samples);
  return { ...traced, from: way.from, to: way.to, own: traced.length / W.perCost + (way.turn ? W.corner : 0) };
};

/** What two lines cost each other: a crossing, and one that ends where the other starts. */
const between = (a: Line, b: Line, costs: Costs): number =>
  (distance(a.to, b.from) < W.near ? costs.sharedEnd : 0) + (distance(b.to, a.from) < W.near ? costs.sharedEnd : 0) + (meet(a, b) ? costs.crossing : 0);

/** One way for each connection, so that together they cost little. Undefined where there is none. */
function choose(options: Line[][]): (number | undefined)[] {
  const known = new Map<number, number>();
  const pair = (i: number, a: number, j: number, b: number): number => {
    if (i > j) return pair(j, b, i, a);
    const key = ((i * 3 + a) * options.length + j) * 3 + b;
    const cost = known.get(key) ?? between(options[i]![a]!, options[j]![b]!, W);
    known.set(key, cost);
    return cost;
  };
  const chosen = options.map((o): number | undefined => (o.length ? 0 : undefined));
  const costOf = (i: number, a: number) => chosen.reduce<number>((sum, b, j) => (j === i || b === undefined ? sum : sum + pair(i, a, j, b)), options[i]![a]!.own);
  for (let round = 0, moved = true; moved && round < 4; round++) {
    moved = false;
    options.forEach((ways, i) => {
      if (ways.length < 2) return;
      let least = costOf(i, chosen[i]!);
      ways.forEach((_, a) => {
        const cost = costOf(i, a);
        if (cost >= least - 1e-9) return;
        [least, chosen[i], moved] = [cost, a, true];
      });
    });
  }
  return chosen;
}

const total = (lines: Line[], costs: Costs = W): number => lines.reduce((sum, a, i) => lines.slice(i + 1).reduce((s, b) => s + between(a, b, costs), sum + a.own), 0);

/** What drawn lines cost: their length, crossings and shared ends. */
export const costOfLines = (cables: { samples: Point[]; from: Point; to: Point }[], costs: Costs): number => total(cables.map(lineOf), costs);

export interface JudgeOptions {
  column?: number;
  limit?: number;
  /** Connections that stay as they are: straight, or with this corner. */
  kept?: Map<string, EdgeSpec['turn']>;
}

/** Draws a grid without labels and counts what is wrong with it. Undefined when it cannot be laid out, or costs `limit` or more. */
export function judge(spec: Omit<Spec, 'layout'>, cells: Cells, estimate: number, { column = Infinity, limit = Infinity, kept = new Map() }: JudgeOptions = {}): Verdict | undefined {
  if (estimate >= limit) return undefined;
  const bare = { ...spec, edges: spec.edges.map(({ show: _show, ...e }) => e) };
  try {
    const start = withPlaces(bare, cells, kept);
    const plain = layout(start);
    const free = ways(start.edges, plain).map((all, i) => {
      const key = edgeKey(start.edges[i]!);
      return kept.has(key) ? all.filter(way => way.turn === kept.get(key)) : all;
    });
    const blocked = spec.edges.filter((_, i) => !free[i]!.length).map(edgeKey);
    const options = free.map(w => w.map(lineOf));
    const chosen = choose(options);
    const turns: Turns = new Map(spec.edges.flatMap((e, i) => {
      const turn = chosen[i] === undefined ? undefined : free[i]![chosen[i]!]!.turn;
      return turn ? [[edgeKey(e), turn] as const] : [];
    }));
    let [width, lines] = [plain.width, options.flatMap((o, i) => (chosen[i] === undefined ? [] : [o[chosen[i]!]!]))];
    // corners let columns move together, which may block a line again
    if (!blocked.length && turns.size) {
      const turned = withPlaces(bare, cells, turns);
      try {
        const placed = layout(turned);
        [width, lines] = [placed.width, route(turned.edges, placed).map((c, i) => lineOf({ ...c, turn: turned.edges[i]!.turn }))];
      } catch (e) {
        if (!(e instanceof SpacingError)) throw e;
        blocked.push(e.edge ? edgeKey(e.edge) : [...turns.keys()][0]!);
      }
    }
    const over = Math.max(0, width - column);
    const cost = estimate + total(lines) + W.blocked * (blocked.length + (over ? 1 : 0)) + over;
    return cost < limit ? { cells, turns, cost, blocked, over, crossings: crossed(lines) } : undefined;
  } catch (e) {
    if (!(e instanceof SpacingError)) throw e;
    return undefined;
  }
}
