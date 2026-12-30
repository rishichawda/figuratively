import weights from './weights.json' with { type: 'json' };
import type { Spec } from '../spec/types.ts';
import { graphOf } from './graph.ts';
import type { Cell, Cells } from './grid.ts';

/** The spec with only these objects, and what joins or holds them. */
export function only(spec: Omit<Spec, 'layout'>, ids: Set<string>): Omit<Spec, 'layout'> {
  const held = new Set(ids);
  // a group stays while something in it does
  for (let size = -1; size < held.size;) {
    size = held.size;
    for (const g of spec.groups ?? []) if (g.members.some(m => held.has(m))) held.add(g.id);
  }
  return {
    ...spec,
    nodes: spec.nodes.filter(n => held.has(n.id)),
    edges: spec.edges.filter(e => held.has(e.from) && held.has(e.to)),
    groups: (spec.groups ?? []).filter(g => held.has(g.id)).map(g => ({ ...g, members: g.members.filter(m => held.has(m)) })),
    notes: spec.notes?.filter(n => held.has(n.node)) ?? [],
    steps: spec.steps?.filter(n => held.has(n.node)) ?? [],
  };
}

/** A line to stand on: one that is there, or a new one that moves those from `from` on by one. */
interface Line { at: number; from?: number }

/** Every row or column there is, and a new one before, between and after them. */
function lines(taken: number[]): Line[] {
  const known = [...new Set(taken)].sort((a, b) => a - b);
  if (!known.length) return [{ at: 0 }];
  return [
    { at: known[0]!, from: known[0]! },
    ...known.flatMap((at, i): Line[] => {
      const next = known[i + 1];
      return [{ at }, next === undefined || next - at >= 2 ? { at: at + 1 } : { at: at + 1, from: next }];
    }),
  ];
}

/** Every way to add one object: a free cell, or a new row or column. Without `columns` it only gets a new row. */
function spots(cells: Cells, id: string, columns: boolean): Cells[] {
  const all = [...cells.values()];
  const across = lines(all.map(c => c.col)).filter(line => columns || line.from === undefined && all.some(c => c.col === line.at));
  const moved = (value: number, line: Line) => (line.from !== undefined && value >= line.from ? value + 1 : value);
  return across.flatMap(col => lines(all.map(c => c.row)).flatMap(row => {
    const others = [...cells].map(([other, c]): [string, Cell] => [other, { col: moved(c.col, col), row: moved(c.row, row) }]);
    if (others.some(([, c]) => c.col === col.at && c.row === row.at)) return [];
    return [new Map([...others, [id, { col: col.at, row: row.at }]])];
  }));
}

export interface Filling<V> {
  /** The cost of a grid for the objects of `spec`; none when it cannot be drawn. */
  judge: (spec: Omit<Spec, 'layout'>) => (cells: Cells) => V | undefined;
  accepts: (verdict: V) => boolean;
  /** What a grid costs before it is drawn; the cheapest ones are drawn. */
  estimate: (spec: Omit<Spec, 'layout'>) => (cells: Cells) => number;
  columns: boolean;
}

/** Gives each object without a position the best place beside the others, which keep their order. */
export function fill<V extends { cells: Cells; cost: number }>(spec: Omit<Spec, 'layout'>, given: Cells, { judge, accepts, estimate, columns }: Filling<V>): V | undefined {
  const { layer } = graphOf(spec);
  const missing = spec.nodes.map(n => n.id).filter(id => !given.has(id)).sort((a, b) => layer.get(a)! - layer.get(b)!);
  const placed = new Set(given.keys());
  let carried: Cells[] = [given];
  let found: V[] = [];
  for (const id of missing) {
    placed.add(id);
    const there = only(spec, placed);
    const [verdict, guess] = [judge(there), estimate(there)];
    let ways = carried.flatMap(cells => spots(cells, id, columns));
    if (ways.length > weights.fill.drawn)
      ways = ways.map(cells => ({ cells, cost: guess(cells) })).sort((a, b) => a.cost - b.cost).slice(0, weights.fill.drawn).map(w => w.cells);
    found = ways.flatMap(cells => verdict(cells) ?? []).sort((a, b) => a.cost - b.cost);
    carried = found.slice(0, weights.fill.carried).map(v => v.cells);
  }
  return found.slice(0, weights.fill.finals).find(accepts);
}
