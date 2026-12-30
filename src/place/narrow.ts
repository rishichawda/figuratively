import weights from './weights.json' with { type: 'json' };
import { stacked } from '../layout/narrow.ts';
import { SpacingError } from '../layout/spacing.ts';
import { figureOf, placing } from '../lint/lint.ts';
import type { Draft, Spec } from '../spec/types.ts';
import { graphOf } from './graph.ts';
import { decay, random, toGrid, type Cells } from './grid.ts';
import { costOfLines } from './judge.ts';

const W = weights.narrow;

/** A list for the figure and one for each group, by id; an item is an object or the id of another list. */
type Lists = Map<string, string[]>;
const FIGURE = '';

const flat = (lists: Lists, id = FIGURE): string[] => lists.get(id)?.flatMap(item => flat(lists, item)) ?? [id];

/** Positions for the phone figure: one column, in the order a reader follows, with every group in one piece. */
export function searchNarrow(draft: Draft): Cells | undefined {
  const { spec } = stacked(draft);
  const { ids, edges, layer, back } = graphOf(spec);
  const forward = edges.filter(e => !back.has(e));
  const led = new Set(forward.map(e => e.to));

  const grouped = new Set((spec.groups ?? []).flatMap(g => g.members));
  let lists: Lists = new Map([...(spec.groups ?? []).map(g => [g.id, g.members] as const),
    [FIGURE, [...(spec.groups ?? []).map(g => g.id), ...ids].filter(id => !grouped.has(id))]]);
  const first = (item: string) => Math.min(...flat(lists, item).map(id => layer.get(id)!));
  lists = new Map([...lists].map(([id, items]) => [id, items.toSorted((a, b) => first(a) - first(b))]));

  const cost = (order: string[]): number => {
    const at = new Map(order.map((id, i) => [id, i]));
    return edges.reduce((sum, e) => {
      const down = at.get(e.to)! - at.get(e.from)!;
      return sum + Math.abs(down) + (down < 0 && !back.has(e) ? W.backward : 0);
    }, led.has(order[0]!) ? W.led : 0);
  };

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
    if (then > now && next() >= decay((then - now) / (W.heat * (1 - step / W.steps) + 0.05))) continue;
    [lists, now] = [changed, then];
    pool.set(order.join(), { order, cost: then });
  }

  const cellsOf = (order: string[]): Cells => new Map(order.map((id, row) => [id, { col: 0, row }]));
  const withOrder = (order: string[], source: Draft): Spec =>
    ({ ...source, layout: { wide: {}, narrow: { ...source.layout?.narrow, at: toGrid(cellsOf(order)) } } });
  const bare: Draft = { ...draft, edges: draft.edges.map(({ show: _show, ...e }) => e) };
  const listed = [...pool.values()].sort((a, b) => a.cost - b.cost);
  const drawn: { order: string[]; cost: number }[] = [];
  for (const { order, cost } of listed.slice(0, W.drawn)) {
    if (drawn.length && cost > listed[0]!.cost + W.window) break;
    try {
      drawn.push({ order, cost: cost + costOfLines(figureOf(withOrder(order, bare), 'light', 'narrow').cables, W) });
    } catch (e) {
      if (!(e instanceof SpacingError)) throw e;
    }
  }
  const best = drawn.sort((a, b) => a.cost - b.cost).slice(0, W.finals).find(({ order }) => !placing(withOrder(order, draft), 'narrow').length);
  return best && cellsOf(best.order);
}
