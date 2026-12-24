import tokens from '../theme/tokens.json' with { type: 'json' };
import { route, type Cable } from '../route/cable.ts';
import type { Palette } from '../theme/theme.ts';
import type { Spec } from '../spec/types.ts';
import { layout, type Layout } from './layout.ts';
import { narrowSpec } from './narrow.ts';

export type Variant = 'wide' | 'narrow';
export interface Placed { spec: Spec; layout: Layout; cables: Cable[]; stacks: Set<string> }

/** Lays out and routes one variant of a figure. */
export function place(source: Spec, palette: Palette, variant: Variant): Placed {
  if (variant === 'wide') {
    const placed = layout(source, palette);
    return { spec: source, layout: placed, cables: route(source.edges, placed), stacks: new Set() };
  }
  const { spec, stacks } = narrowSpec(source);
  const { width, margin, columnGap } = tokens.space.narrow;
  const placed = layout(spec, palette, { width, margin, columnGap, stacks, listNotes: true });
  // one column has no room to spare, so cables may go around
  return { spec, layout: placed, cables: route(spec.edges, placed, true), stacks };
}
