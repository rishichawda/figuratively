import { layout, type Layout } from '../layout/layout.ts';
import { SpacingError } from '../layout/spacing.ts';
import { route, type Cable } from '../route/cable.ts';
import type { Spec } from '../spec/types.ts';
import { contrastGate } from './contrast.ts';
import { cues } from './cues.ts';
import { geometry, spacing } from './geometry.ts';
import { typeGate } from './type.ts';

export interface Finding { gate: 'geometry' | 'spacing' | 'type' | 'contrast' | 'cues' | 'narrow'; ids: string[]; message: string }
/** A spec with everything computed from it that the gates read. */
export interface Figure { spec: Spec; layout: Layout; cables: Cable[] }

export function figureOf(spec: Spec): Figure {
  const placed = layout(spec);
  return { spec, layout: placed, cables: route(spec.edges, placed) };
}

/** Every finding of every gate; a figure that cannot be built at all is one spacing finding. */
export function lint(spec: Spec): Finding[] {
  let figure: Figure;
  try {
    figure = figureOf(spec);
  } catch (e) {
    if (!(e instanceof SpacingError)) throw e;
    return [...cues({ spec }), { gate: 'spacing', ids: [], message: e.message }];
  }
  return [...cues(figure), ...geometry(figure), ...spacing(figure), ...typeGate(figure, figure.layout.width), ...contrastGate(figure)];
}

export const formatFindings = (found: Finding[]): string => found.map(f => `${f.gate}: ${f.message}`).join('\n');
