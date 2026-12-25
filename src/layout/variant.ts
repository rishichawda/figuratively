import tokens from '../theme/tokens.json' with { type: 'json' };
import { textWidth } from '../text/measure.ts';
import { route, type Cable } from '../route/cable.ts';
import type { Palette } from '../theme/theme.ts';
import type { Spec } from '../spec/types.ts';
import { layout, type Layout } from './layout.ts';
import { narrowSpec } from './narrow.ts';
import { LabelError, SpacingError, type Runs } from './spacing.ts';

export type Variant = 'wide' | 'narrow';
export interface Placed { spec: Spec; layout: Layout; cables: Cable[]; stacks: Set<string> }

/** How much longer a cable gets at a time until its label fits. */
const LONGER = 24;

/** The wide figure, grown where a label has no room: past its sides, past a group's walls, or along the label's cable. */
function wide(source: Spec, palette: Palette): Placed {
  const spec = { ...source, edges: source.edges.map(e => ({ ...e, show: e.show === true || e.show === 'wide' })) };
  const runs: Runs = new Map();
  const widened = new Map<string, number>();
  let side = 0;
  for (;;) {
    const placed = layout(spec, palette, { side, runs, widened });
    try {
      return { spec, layout: placed, cables: route(spec.edges, placed), stacks: new Set() };
    } catch (e) {
      if (!(e instanceof LabelError)) throw e;
      if (e.outside !== undefined) {
        side += e.outside;
        continue;
      }
      if (e.walls) {
        widened.set(e.walls.group, (widened.get(e.walls.group) ?? 0) + e.walls.by);
        continue;
      }
      const run = (runs.get(e.edge) ?? tokens.space.minCableRun) + LONGER;
      // a cable this much longer than its label would have held it
      const { columnGap, wallToChild } = tokens.space;
      if (run > columnGap + 4 * wallToChild + 2 * textWidth(e.edge.label, 'sans500', tokens.type.sub.size)) throw e;
      runs.set(e.edge, run);
    }
  }
}

/** Lays out and routes one variant of a figure. */
export function place(source: Spec, palette: Palette, variant: Variant): Placed {
  if (variant === 'wide') return wide(source, palette);
  const { spec, stacks } = narrowSpec(source);
  const { width, margin, columnGap } = tokens.space.narrow;
  const placed = layout(spec, palette, { width, margin, columnGap, stacks, listNotes: true });
  try {
    // one column has no room to spare, so cables may go around
    return { spec, layout: placed, cables: route(spec.edges, placed, true), stacks };
  } catch (e) {
    if (e instanceof LabelError) throw new SpacingError(`${e.message}, or give it "show": "wide" to leave it out of the narrow figure`);
    throw e;
  }
}
