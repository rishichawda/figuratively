import weights from './weights.json' with { type: 'json' };
import { stacked } from '../layout/narrow.ts';
import { SpacingError } from '../layout/spacing.ts';
import { figureOf, placing } from '../lint/lint.ts';
import type { Draft, Spec } from '../spec/types.ts';
import { graphOf, type Graph } from './graph.ts';
import { decay, random, toGrid, type Cells } from './grid.ts';
import { costOfLines } from './judge.ts';

const W = weights.narrow;

/** A list for the figure and one for each group, by id; an item is an object or the id of another list. */
type Lists = Map<string, string[]>;
const FIGURE = '';

const flat = (lists: Lists, id = FIGURE): string[] => lists.get(id)?.flatMap(item => flat(lists, item)) ?? [id];

/** What the order of the objects from top to bottom costs. */
function orderCost({ edges, back, led }: Graph): (order: string[]) => number {
  return order => {
    const at = new Map(order.map((id, i) => [id, i]));
    return edges.reduce((sum, e) => {
      const down = at.get(e.to)! - at.get(e.from)!;
      return sum + Math.abs(down) + (down < 0 && !back.has(e) ? W.backward : 0);
    }, led.has(order[0]!) ? W.led : 0);
  };
}

/** The spec with these positions in its phone figure. */
export const withNarrow = (draft: Draft, cells: Cells): Spec =>
  ({ ...draft, layout: { wide: draft.layout?.wide ?? {}, narrow: { ...draft.layout?.narrow, at: toGrid(cells) } } });

/** The objects from top to bottom. */
const downwards = (cells: Cells): string[] => [...cells].sort(([, a], [, b]) => a.row - b.row || a.col - b.col).map(([id]) => id);

/** What phone positions cost before they are drawn. */
export function guessNarrow(spec: Omit<Spec, 'layout'>): (cells: Cells) => number {
  const cost = orderCost(graphOf(spec));
  return cells => cost(downwards(cells));
}

/** Judges phone positions without labels; the objects of `spec` are the ones to draw, with stacks as one. */
export function judgeNarrow(spec: Omit<Spec, 'layout'>): (cells: Cells) => { cells: Cells; cost: number } | undefined {
  const guess = guessNarrow(spec);
  const bare: Draft = { ...spec, edges: spec.edges.map(({ show: _show, ...e }) => e) };
  return cells => {
    try {
      return { cells, cost: guess(cells) + costOfLines(figureOf(withNarrow(bare, cells), 'light', 'narrow').cables, W) };
    } catch (e) {
      if (!(e instanceof SpacingError)) throw e;
      return undefined;
    }
  };
}

/** Positions for the phone figure: one column, in the order a reader follows, with every group in one piece. */
export function searchNarrow(draft: Draft): Cells | undefined {
  const { spec } = stacked(draft);
  const graph = graphOf(spec);
  const { ids, layer } = graph;
  const cost = orderCost(graph);

  const grouped = new Set((spec.groups ?? []).flatMap(g => g.members));
  let lists: Lists = new Map([...(spec.groups ?? []).map(g => [g.id, g.members] as const),
    [FIGURE, [...(spec.groups ?? []).map(g => g.id), ...ids].filter(id => !grouped.has(id))]]);
  const first = (item: string) => Math.min(...flat(lists, item).map(id => layer.get(id)!));
  lists = new Map([...lists].map(([id, items]) => [id, items.toSorted((a, b) => first(a) - first(b))]));

  // move one item within its list at a time, worse orders taken less and less often
  const next = random(5);
  const upTo = (n: number) => Math.floor(next() * n);
  const movable = [...lists.keys()].filter(id => lists.get(id)!.length > 1);
  let now = cost(flat(lists));
  const pool = new Map([[flat(lists).join(), { order: flat(lists), cost: now }]]);
  for (let step = 0; movable.length && step < W.steps; step++) {
    const id = movable[upTo(movable.length)]!;
    const items = lists.get(id)!.slice();
    const [item] = items.splice(upTo(items.length), 1);
    items.splice(upTo(items.length + 1), 0, item!);
    const changed = new Map(lists).set(id, items);
    const order = flat(changed);
    const then = cost(order);
    pool.set(order.join(), { order, cost: then });
    if (then > now && next() >= decay((then - now) / (W.heat * (1 - step / W.steps) + 0.05))) continue;
    [lists, now] = [changed, then];
  }

  const cellsOf = (order: string[]): Cells => new Map(order.map((id, row) => [id, { col: 0, row }]));
  const listed = [...pool.values()].sort((a, b) => a.cost - b.cost);
  const judge = judgeNarrow(spec);
  let drawn: { cells: Cells; cost: number }[] = [];
  /** The cheapest order that also passes with its labels; those that fail are not tried again. */
  const accepted = (): Cells | undefined => {
    const passing = drawn.sort((a, b) => a.cost - b.cost).find(({ cells }) => !placing(withNarrow(draft, cells), 'narrow').length);
    drawn = [];
    return passing?.cells;
  };
  // the cheap orders together, then dearer ones for as long as nothing passes
  for (const [i, { order, cost }] of listed.slice(0, W.most).entries()) {
    if (drawn.length && (i >= W.drawn || cost > listed[0]!.cost + W.window)) {
      const cells = accepted();
      if (cells) return cells;
    }
    const verdict = judge(cellsOf(order));
    if (verdict) drawn.push(verdict);
  }
  return accepted();
}
