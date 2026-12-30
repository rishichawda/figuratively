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
import { shrunkType, tooWide } from '../render/fit.ts';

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

/** The gates that depend on where things are: geometry, spacing and type of one variant. */
export function placing(spec: Spec, variant: Variant): Finding[] {
  const name = variant === 'narrow' ? 'narrow figure, ' : '';
  let figure: Figure;
  try {
    figure = figureOf(spec, 'light', variant);
  } catch (e) {
    if (!(e instanceof SpacingError)) throw e;
    return [{ gate: variant === 'narrow' ? 'narrow' : 'spacing', ids: [], message: e.message }];
  }
  return [...geometry(figure), ...spacing(figure), ...typeGate(figure, figure.layout.width)].map(f => ({ ...f, message: name + f.message }));
}

function wide(spec: Spec): Finding[] {
  const found = [...cues({ spec }), ...placing(spec, 'wide')];
  if (found.some(f => f.gate === 'spacing' && !f.ids.length)) return found;
  return [
    ...found,
    ...shrunk(figureOf(spec)),
    // monotone keeps the light contrast; each other theme has its own colours
    ...[...new Set(spec.meta.themes.map(t => (t === 'dusk' ? t : 'light')))].flatMap(t =>
      contrastGate(figureOf(spec, t)).map(f => ({ ...f, message: `${t} theme, ${f.message}` }))),
  ];
}

/** A figure made smaller to fit its column may still not become unreadable. */
function shrunk(figure: Figure): Finding[] {
  const { fit, column } = figure.spec.meta;
  const size = shrunkType(figure);
  const { minShrunkType } = tokens.lint;
  if (fit !== 'shrink' || !tooWide(figure) || size >= minShrunkType - 1e-6) return [];
  // rounded down, so that it never reads as the minimum itself
  return [{ gate: 'type', ids: [], message: `with "fit": "shrink" the smallest text shows at ${(Math.floor(size * 10) / 10).toFixed(1)} px in a ${column} px column; ${minShrunkType} px is the minimum` }];
}

const narrow = (spec: Spec): Finding[] =>
  spec.layout.narrow ? placing(spec, 'narrow') : [{ gate: 'narrow', ids: [], message: 'there is no narrow layout (layout.narrow); run "figuratively place <spec.json>"' }];

export const formatFindings = (found: Finding[]): string => found.map(f => `${f.gate}: ${f.message}`).join('\n');
