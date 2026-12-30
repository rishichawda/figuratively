import weights from './weights.json' with { type: 'json' };
import tokens from '../theme/tokens.json' with { type: 'json' };
import { LabelError, SpacingError } from '../layout/spacing.ts';
import { figureOf, placing } from '../lint/lint.ts';
import type { Spec } from '../spec/types.ts';
import { estimator, type Shape } from './estimate.ts';
import { edgeKey, graphOf, type Graph, type Link } from './graph.ts';
import { decay, random, tidied, type Cell, type Cells } from './grid.ts';
import { judge, withPlaces, type Verdict } from './judge.ts';

/** `closest` is the best grid found when none passes. */
export interface Search { best?: Verdict; closest?: Verdict }

const W = weights.search;

/** Grids are lists of cells in the order of `graph.ids`; equal ones have equal names. */
const nameOf = (cells: readonly Cell[]): string => cells.map(c => `${c.col},${c.row}`).join(';');

/** The cells with object i moved to `to`; whatever is there takes its place. */
function moved(cells: readonly Cell[], i: number, to: Cell): Cell[] {
  const out = cells.slice();
  const there = cells.findIndex(c => c.col === to.col && c.row === to.row);
  if (there >= 0) out[there] = cells[i]!;
  out[i] = to;
  return out;
}

/** One object per step across, those of a step below each other. */
function firstGrid(graph: Graph, columns: number, rows: number): Cell[] {
  const taken = new Set<string>();
  return graph.ids.map(id => {
    const cell = { col: Math.min(graph.layer.get(id)!, columns - 1), row: 0 };
    while (taken.has(`${cell.col},${cell.row}`))
      if (++cell.row >= rows) [cell.row, cell.col] = [0, (cell.col + 1) % columns];
    taken.add(`${cell.col},${cell.row}`);
    return cell;
  });
}

/** Grids that cost little by the estimate, cheapest first: many small changes, worse ones taken less and less often. */
function propose(graph: Graph, estimate: (cells: readonly Cell[]) => number, most: number, fewest: number, rowsWanted: number): { cells: Cell[]; cost: number }[] {
  const pool = new Map<string, { cells: Cell[]; cost: number }>();
  for (let start = 0; start < W.starts; start++) {
    const columns = most - (start % (most - fewest + 1));
    const rows = Math.max(rowsWanted, Math.ceil(graph.ids.length / columns)) + 1;
    const next = random(11 + start * 97);
    const upTo = (n: number) => Math.floor(next() * n);
    let cells = firstGrid(graph, columns, rows);
    let cost = estimate(cells);
    for (let step = 0; step < W.steps; step++) {
      const heat = W.heat * (1 - step / W.steps) ** 2 + 0.05;
      const changed = moved(cells, upTo(cells.length), { col: upTo(columns), row: upTo(rows) });
      const now = estimate(changed);
      if (now > cost && next() >= decay((now - cost) / heat)) continue;
      [cells, cost] = [changed, now];
      if (step < W.steps / 2) continue;
      const closed = tidied(cells);
      const name = nameOf(closed);
      if (!pool.has(name)) pool.set(name, { cells: closed, cost: estimate(closed) });
    }
  }
  return [...pool.values()].sort((a, b) => a.cost - b.cost);
}

/** How large a grid of `count` objects may get for free: what fits in the column and little more height than that takes, or a usual figure. */
export function shapeFor(count: number, column?: number): Shape {
  if (column === undefined) return weights.free;
  const { margin, columnGap } = tokens.space;
  const fitting = Math.floor((column - 2 * margin + columnGap) / (columnGap + weights.column.object));
  const columns = Math.min(weights.column.columns, Math.max(1, fitting));
  return { ...weights.column, columns, rows: Math.max(weights.column.rows, Math.ceil(count / columns) + weights.column.spare) };
}

/** Whether a figure passes with its labels, no wider than its column. */
export const fits = (placed: Spec, column = Infinity): boolean => !placing(placed, 'wide').length && figureOf(placed).layout.width <= column;

/** Positions for the wide figure, no wider than `column` when that is given. */
export function searchWide(spec: Omit<Spec, 'layout'>, column?: number): Search {
  const graph = graphOf(spec);
  const shape = shapeFor(graph.ids.length, column);
  // the search inside a column is given up sooner, since the one without a limit comes after it
  const { window, judged: most, finals: checks } = column === undefined ? weights.free : weights.column;
  const estimate = estimator(graph, shape);
  const listed = propose(graph, estimate, shape.columns + 1, column === undefined ? shape.columns + 1 : 1, shape.rows);

  /** Runs of a connection, by how far apart its ends are and which way it turns, on which its label found no room. */
  const tight = new Set<string>();
  const runOf = ({ cells, turns }: Verdict, { from, to, key }: Link): string => {
    const [a, b] = [cells.get(from)!, cells.get(to)!];
    return `${key} ${b.col - a.col},${b.row - a.row} ${turns.get(key)}`;
  };
  const cramped = (verdict: Verdict): string[] => (tight.size ? graph.edges.filter(e => tight.has(runOf(verdict, e))).map(e => e.key) : []);

  let judged = 0;
  const known = new Map<string, Verdict | undefined>();
  const passing: Verdict[] = [];
  /** The verdict on a grid, when it costs less than `limit`. Each grid is drawn once. */
  const consider = (cells: Cell[], cost: number, limit = Infinity): Verdict | undefined => {
    if (cost >= limit) return undefined;
    const name = nameOf(cells);
    if (!known.has(name)) {
      if (judged >= most) return undefined;
      judged++;
      const verdict = judge(spec, new Map(graph.ids.map((id, i) => [id, cells[i]!])), cost, { column });
      known.set(name, verdict);
      if (verdict && !verdict.blocked.length && !verdict.over) passing.push(verdict);
    }
    const drawn = known.get(name);
    const full = drawn ? cramped(drawn) : [];
    const verdict = drawn && full.length ? { ...drawn, blocked: [...drawn.blocked, ...full], cost: drawn.cost + weights.lines.blocked * full.length } : drawn;
    return verdict && verdict.cost < limit - 1e-6 ? verdict : undefined;
  };

  const heads: Verdict[] = [];
  for (const { cells, cost } of listed) {
    if (judged >= W.listed || (heads.length && cost > listed[0]!.cost + window)) break;
    const verdict = consider(cells, cost);
    if (verdict) heads.push(verdict);
  }
  heads.sort((a, b) => a.cost - b.cost);

  const differ = (a: Cells, b: Cells) => graph.ids.filter(id => a.get(id)!.col !== b.get(id)!.col || a.get(id)!.row !== b.get(id)!.row).length;
  const picked: Verdict[] = [];
  for (const head of heads)
    if (picked.length < W.further && picked.every(p => differ(p.cells, head.cells) > W.apart)) picked.push(head);

  let finals = 0;
  const failed: Cells[] = [];
  /** The cheapest grid that also passes with its labels, which are slow to place: a few are tried at a time, and none that is almost one that failed. */
  const accepted = (): Verdict | undefined => {
    passing.sort((a, b) => a.cost - b.cost);
    for (let tried = 0, i = 0; i < passing.length && tried < W.atOnce && finals < checks; i++) {
      const verdict = passing[i]!;
      if (cramped(verdict).length || failed.some(cells => differ(cells, verdict.cells) <= W.alike)) continue;
      [tried, finals] = [tried + 1, finals + 1];
      const placed = withPlaces(spec, verdict.cells, verdict.turns);
      try {
        if (figureOf(placed).layout.width <= (column ?? Infinity) && !placing(placed, 'wide').length) return verdict;
      } catch (e) {
        if (!(e instanceof SpacingError)) throw e;
        const edge = e instanceof LabelError ? edgeKey(e.edge) : undefined;
        const link = graph.edges.find(l => l.key === edge);
        if (link) tight.add(runOf(verdict, link));
      }
      failed.push(verdict.cells);
    }
    return undefined;
  };

  let closest = heads[0];
  let best: Verdict | undefined;
  for (const [turn, head] of picked.entries()) {
    // a few starts, and further ones for as long as nothing passes
    if (turn >= W.improved && (best = accepted())) break;
    let here = head;
    for (let better = true; better && judged < most;) {
      better = false;
      const size = [...here.cells.values()].reduce((a, c) => ({ col: Math.max(a.col, c.col + 2), row: Math.max(a.row, c.row + 2) }), { col: 0, row: 0 });
      for (let i = 0; i < graph.ids.length; i++)
        for (let col = 0; col < size.col; col++)
          for (let row = 0; row < size.row; row++) {
            const cells = tidied(moved([...here.cells.values()], i, { col, row }));
            const verdict = consider(cells, estimate(cells), here.cost);
            if (verdict) [here, better] = [verdict, true];
          }
    }
    if (here.cost < closest!.cost) closest = here;
  }

  best ??= accepted();
  if (closest) closest = { ...closest, blocked: [...new Set([...closest.blocked, ...cramped(closest)])] };
  return { ...(best ? { best } : {}), ...(closest ? { closest } : {}) };
}
