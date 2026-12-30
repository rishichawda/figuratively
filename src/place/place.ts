import { stacked } from '../layout/narrow.ts';
import type { Variant } from '../layout/variant.ts';
import { SpacingError } from '../layout/spacing.ts';
import { figureOf, placing } from '../lint/lint.ts';
import type { Draft, Spec } from '../spec/types.ts';
import { estimator } from './estimate.ts';
import { fill, only } from './fill.ts';
import { edgeKey, graphOf } from './graph.ts';
import { fromGrid, type Cells } from './grid.ts';
import { crossings, judge, withPlaces, type Verdict } from './judge.ts';
import { guessNarrow, judgeNarrow, searchNarrow, withNarrow } from './narrow.ts';
import { fits, searchWide, shapeFor } from './wide.ts';

/** There is no placement that passes. */
export class PlacingError extends Error {
  override name = 'PlacingError';
}

/** `count` is how many objects got a position in one figure or both. */
export interface Placed { spec: Spec; count: number; crossings: number }

/** No place for the objects `ids` beside the others in `kept`, whose own positions may be what is wrong. */
function nothingFree(ids: string[], kept: Spec, variant: Variant): PlacingError {
  const [fault] = placing(kept, variant);
  if (fault) return new PlacingError(`the positions there are do not work: ${fault.message}`);
  return new PlacingError(`no free place for ${ids.map(id => `"${id}"`).join(', ')} beside the others; move one of them, or delete "layout" to place everything anew`);
}

/** Refuses a figure with every position given that cannot be drawn, before anything else is placed. */
function checkGiven(spec: Spec, variant: Variant): void {
  try {
    figureOf(spec, 'light', variant);
  } catch (e) {
    if (!(e instanceof SpacingError)) throw e;
    throw new PlacingError(`the positions in "layout.${variant}" cannot be drawn: ${e.message}`);
  }
}

const missingFrom = (nodes: { id: string }[], cells: Cells): string[] => nodes.map(n => n.id).filter(id => !cells.has(id));

/** An object that does not fit a phone even alone, where no placement can help. */
function checkRoom(spec: Omit<Spec, 'layout'>, id: string): void {
  const alone = only(spec, new Set([id]));
  const fault = (figure: typeof alone) => placing(withNarrow(figure, new Map([[id, { col: 0, row: 0 }]])), 'narrow')[0]?.message;
  if (!fault(alone)) return;
  const text = fault({ ...alone, groups: [] });
  throw new PlacingError(`the phone figure cannot hold "${id}"${text ? `: ${text}`
    : ` inside ${alone.groups!.map(g => `"${g.id}"`).join(' and ')}; shorten its text, or take a group away`}`);
}

/** Positions for the phone figure, or the given ones when none is missing. */
function placeNarrow(draft: Draft): { spec: Spec; missing: string[] } {
  const { spec } = stacked(draft);
  const given = fromGrid(draft.layout?.narrow?.at ?? {});
  const missing = missingFrom(spec.nodes, given);
  if (!missing.length) return { spec: withNarrow(draft, given), missing };
  for (const id of missing) checkRoom(spec, id);
  if (given.size > 1) {
    const found = fill(spec, given, { judge: judgeNarrow, estimate: guessNarrow, accepts: ({ cells }) => !placing(withNarrow(draft, cells), 'narrow').length, columns: false });
    if (!found) throw nothingFree(missing, withNarrow(only(spec, new Set(given.keys())), given), 'narrow');
    return { spec: withNarrow(draft, found.cells), missing };
  }
  const cells = searchNarrow(draft);
  if (!cells) {
    const [first] = placing(withNarrow(draft, new Map(spec.nodes.map((n, row) => [n.id, { col: 0, row }]))), 'narrow');
    throw new PlacingError(`no placement found for the phone figure${first ? ` (${first.message})` : ''}; draw fewer connections or objects, or split the figure`);
  }
  return { spec: withNarrow(draft, cells), missing };
}

/** Whether the objects in `given` are still in the same order, and the lines between them the same. */
function keeps(draft: Draft, given: Cells, { cells, turns }: Verdict): boolean {
  const ids = [...given.keys()];
  const order = (all: Cells, a: string, b: string) => [Math.sign(all.get(a)!.col - all.get(b)!.col), Math.sign(all.get(a)!.row - all.get(b)!.row)].join();
  return ids.every((a, i) => ids.slice(i + 1).every(b => order(given, a, b) === order(cells, a, b)))
    && draft.edges.every(e => !given.has(e.from) || !given.has(e.to) || turns.get(edgeKey(e)) === e.turn);
}

function placeWide(draft: Draft): { spec: Spec; missing: string[] } {
  const given = fromGrid(draft.layout?.wide ?? {});
  const missing = missingFrom(draft.nodes, given);
  if (!missing.length) return { spec: draft as Spec, missing };
  const { column } = draft.meta;
  // inside the column if that can be, else as wide as it needs to be
  const limits = column === undefined ? [undefined] : [column, undefined];

  /** Puts the missing objects beside those in `from`, one at a time. */
  const filled = (from: Cells, limit: number | undefined): Verdict | undefined => {
    const added = new Set(draft.nodes.map(n => n.id).filter(id => !from.has(id)));
    const kept = new Map(draft.edges.filter(e => !added.has(e.from) && !added.has(e.to)).map(e => [edgeKey(e), e.turn]));
    const estimate = (spec: Omit<Spec, 'layout'>) => {
      const graph = graphOf(spec);
      const cost = estimator(graph, shapeFor(graph.ids.length, limit));
      return (cells: Cells) => cost(graph.ids.map(id => cells.get(id)!));
    };
    return fill(draft, from, {
      columns: true,
      estimate,
      judge: spec => {
        const cost = estimate(spec);
        return cells => judge(spec, cells, cost(cells), { kept, ...(limit === undefined ? {} : { column: limit }) });
      },
      accepts: ({ cells, turns, blocked, over }) => !blocked.length && !over && fits(withPlaces(draft, cells, turns), limit),
    });
  };

  // one object alone has no place among others to keep
  if (given.size > 1) {
    // a few positions among many: placed all together the figure gets smaller, if that keeps them in order
    for (const limit of missing.length > given.size ? limits : []) {
      const { best } = searchWide(draft, limit);
      if (best && keeps(draft, given, best)) return { spec: withPlaces(draft, best.cells, best.turns), missing };
    }
    for (const limit of limits) {
      const found = filled(given, limit);
      if (found) return { spec: withPlaces(draft, found.cells, found.turns), missing };
    }
    const kept = new Map(draft.edges.map(e => [edgeKey(e), e.turn]));
    throw nothingFree(missing, withPlaces(only(draft, new Set(given.keys())), given, kept), 'wide');
  }

  let blocked: string[] = [];
  for (const limit of limits) {
    const { best, closest } = searchWide(draft, limit);
    if (best) return { spec: withPlaces(draft, best.cells, best.turns), missing };
    blocked = closest?.blocked ?? [];
  }
  // in a large figure one object after the other may find what moving them all about did not
  const found = filled(new Map(), undefined);
  if (found) return { spec: withPlaces(draft, found.cells, found.turns), missing };
  const named = draft.edges.filter(e => blocked.includes(edgeKey(e))).map(e => `"${e.from}" to "${e.to}"`);
  throw new PlacingError(`no placement found${named.length ? `: these connections stay blocked: ${named.join(', ')}` : ''}; draw fewer connections or objects, or split the figure`);
}

/** Gives every object a position that has none. Undefined when there is nothing to do; throws a PlacingError when nothing passes. */
export function placeDraft(draft: Draft): Placed | undefined {
  // the phone figure first: it is quick, and where it cannot be there is no need for the long search
  const narrow = placeNarrow(draft);
  const wide = placeWide(draft);
  if (!narrow.missing.length && !wide.missing.length) return undefined;
  if (!wide.missing.length) checkGiven(wide.spec, 'wide');
  if (!narrow.missing.length) checkGiven({ ...wide.spec, layout: { ...wide.spec.layout, narrow: narrow.spec.layout.narrow! } }, 'narrow');
  const stacks = new Map((draft.layout?.narrow?.stacks ?? []).map(s => [s.id, s.members]));
  const count = new Set([...wide.missing, ...narrow.missing.flatMap(id => stacks.get(id) ?? [id])]).size;
  const spec: Spec = { ...wide.spec, layout: { ...draft.layout, wide: wide.spec.layout.wide, narrow: narrow.spec.layout.narrow! } };
  return { spec, count, crossings: crossings(figureOf(spec).cables) };
}
