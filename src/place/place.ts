import { stacked } from '../layout/narrow.ts';
import { figureOf, placing } from '../lint/lint.ts';
import type { Draft, Spec } from '../spec/types.ts';
import { estimator } from './estimate.ts';
import { fill, only } from './fill.ts';
import { edgeKey, graphOf } from './graph.ts';
import { fromGrid, type Cells } from './grid.ts';
import { crossings, judge, withPlaces } from './judge.ts';
import { judgeNarrow, searchNarrow, withNarrow } from './narrow.ts';
import { fits, searchWide, shapeFor } from './wide.ts';

/** There is no placement that passes. */
export class PlacingError extends Error {
  override name = 'PlacingError';
}

/** `count` is how many objects got a position. */
export interface Placed { spec: Spec; count: number; crossings: number }

const nothingFree = (ids: string[]) =>
  new PlacingError(`no free place for ${ids.map(id => `"${id}"`).join(', ')} beside the others; move one of them, or delete "layout" to place everything anew`);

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
  if (given.size) {
    const found = fill(spec, given, { judge: judgeNarrow, accepts: ({ cells }) => !placing(withNarrow(draft, cells), 'narrow').length, columns: false });
    if (!found) throw nothingFree(missing);
    return { spec: withNarrow(draft, found.cells), missing };
  }
  const cells = searchNarrow(draft);
  if (!cells) {
    const [first] = placing(withNarrow(draft, new Map(spec.nodes.map((n, row) => [n.id, { col: 0, row }]))), 'narrow');
    throw new PlacingError(`no placement found for the phone figure${first ? ` (${first.message})` : ''}; draw fewer connections or objects, or split the figure`);
  }
  return { spec: withNarrow(draft, cells), missing };
}

function placeWide(draft: Draft): { spec: Spec; missing: string[] } {
  const given = fromGrid(draft.layout?.wide ?? {});
  const missing = missingFrom(draft.nodes, given);
  if (!missing.length) return { spec: draft as Spec, missing };
  const { column } = draft.meta;
  // inside the column if that can be, else as wide as it needs to be
  const limits = column === undefined ? [undefined] : [column, undefined];

  if (given.size) {
    const added = new Set(missing);
    const kept = new Map(draft.edges.filter(e => !added.has(e.from) && !added.has(e.to)).map(e => [edgeKey(e), e.turn]));
    for (const limit of limits) {
      const found = fill(draft, given, {
        columns: true,
        judge: spec => {
          const graph = graphOf(spec);
          const estimate = estimator(graph, shapeFor(limit));
          return cells => judge(spec, cells, estimate(graph.ids.map(id => cells.get(id)!)), { kept, ...(limit === undefined ? {} : { column: limit }) });
        },
        accepts: ({ cells, turns, blocked, over }) => !blocked.length && !over && fits(withPlaces(draft, cells, turns), limit),
      });
      if (found) return { spec: withPlaces(draft, found.cells, found.turns), missing };
    }
    throw nothingFree(missing);
  }

  let blocked: string[] = [];
  for (const limit of limits) {
    const { best, closest } = searchWide(draft, limit);
    if (best) return { spec: withPlaces(draft, best.cells, best.turns), missing };
    blocked = closest?.blocked ?? [];
  }
  const named = draft.edges.filter(e => blocked.includes(edgeKey(e))).map(e => `"${e.from}" to "${e.to}"`);
  throw new PlacingError(`no placement found${named.length ? `: these connections stay blocked: ${named.join(', ')}` : ''}; draw fewer connections or objects, or split the figure`);
}

/** Gives every object a position that has none. Undefined when there is nothing to do; throws a PlacingError when nothing passes. */
export function placeDraft(draft: Draft): Placed | undefined {
  // the phone figure first: it is quick, and where it cannot be there is no need for the long search
  const narrow = placeNarrow(draft);
  const wide = placeWide(draft);
  if (!narrow.missing.length && !wide.missing.length) return undefined;
  const spec: Spec = { ...wide.spec, layout: { ...draft.layout, wide: wide.spec.layout.wide, narrow: narrow.spec.layout.narrow! } };
  return { spec, count: wide.missing.length || narrow.missing.length, crossings: crossings(figureOf(spec).cables) };
}
