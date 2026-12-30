import type { Layout } from '../layout/layout.ts';
import { place, type Variant } from '../layout/variant.ts';
import { SpacingError } from '../layout/spacing.ts';
import type { Cable } from '../route/cable.ts';
import type { Spec, Theme } from '../spec/types.ts';
import { themePalette, type Palette } from '../theme/theme.ts';
import { contrastGate } from './contrast.ts';
import tokens from '../theme/tokens.json' with { type: 'json' };
import { cues } from './cues.ts';
import { slots } from './slots.ts';
import { SpecError } from '../spec/load.ts';
import { geometry, spacing } from './geometry.ts';
import { typeGate } from './type.ts';

export interface Finding { gate: 'geometry' | 'spacing' | 'type' | 'contrast' | 'cues' | 'narrow'; ids: string[]; message: string }
/** A spec with everything computed from it that the gates read. */
export interface Figure { spec: Spec; layout: Layout; cables: Cable[]; stacks: Set<string>; palette: Palette; margin: number }

export function figureOf(source: Spec, theme: Theme = 'light', variant: Variant = 'wide'): Figure {
  const palette = themePalette(theme);
  const { spec, layout, cables, stacks } = place(source, palette, variant);
  const margin = variant === 'narrow' ? tokens.space.narrow.margin : tokens.space.margin;
  return { spec, layout, cables, stacks, palette, margin };
}

/** Every finding of every gate; a figure that cannot be built at all is one finding. */
export function lint(spec: Spec): Finding[] {
  const text = slots(spec);
  try {
    // a figure with text it cannot draw cannot be laid out further
    if (text.length) return [...cues({ spec }), ...text];
    return [...wide(spec), ...narrow(spec)];
  } catch (e) {
    if (!(e instanceof SpecError)) throw e;
    return [...cues({ spec }), ...text, { gate: 'type', ids: [], message: e.message }];
  }
}

function wide(spec: Spec): Finding[] {
  let figure: Figure;
  try {
    figure = figureOf(spec);
  } catch (e) {
    if (!(e instanceof SpacingError)) throw e;
    return [...cues({ spec }), { gate: 'spacing', ids: [], message: e.message }];
  }
  return [
    ...cues(figure), ...geometry(figure), ...spacing(figure),
    ...typeGate(figure, figure.layout.width),
    // monotone keeps the light contrast; each other theme has its own colours
    ...[...new Set(spec.meta.themes.map(t => (t === 'dusk' ? t : 'light')))].flatMap(t =>
      contrastGate(figureOf(spec, t)).map(f => ({ ...f, message: `${t} theme, ${f.message}` }))),
  ];
}

function narrow(spec: Spec): Finding[] {
  if (!spec.layout.narrow) return [{ gate: 'narrow', ids: [], message: 'there is no narrow layout (layout.narrow); run "figuratively place <spec.json>"' }];
  let figure: Figure;
  try {
    figure = figureOf(spec, 'light', 'narrow');
  } catch (e) {
    if (!(e instanceof SpacingError)) throw e;
    return [{ gate: 'narrow', ids: [], message: e.message }];
  }
  return [...geometry(figure), ...spacing(figure), ...typeGate(figure, figure.layout.width)]
    .map(f => ({ ...f, message: `narrow figure, ${f.message}` }));
}

export const formatFindings = (found: Finding[]): string => found.map(f => `${f.gate}: ${f.message}`).join('\n');
