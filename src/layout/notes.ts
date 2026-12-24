import tokens from '../theme/tokens.json' with { type: 'json' };
import { textWidth } from '../text/measure.ts';
import { wrap } from '../text/wrap.ts';
import { checkText } from '../objects/shared.ts';
import type { Box, TextRun } from '../objects/index.ts';
import type { Spec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

/** A numbered note: its lines and the number's centre, inside `box`. */
export interface PlacedNote { number: number; node: string; box: Box; mark: { x: number; y: number }; lines: TextRun[] }

const { radius } = tokens.space.note;

export interface Entry { node: string; text: string; number: number }

/** A story's captions, or the notes. */
export const listEntries = (spec: Spec): Entry[] =>
  (spec.steps?.length ? spec.steps.map(s => ({ node: s.node, text: s.caption })) : spec.notes ?? []).map((e, i) => ({ ...e, number: i + 1 }));
/** Distance from the note's left edge to its text. */
const INDENT = 2 * radius + 8;

/** A note wrapped to `width`, its top left corner at the origin. */
export function noteBlock({ node, text: raw, number }: Entry, p: Palette, width: number): PlacedNote {
  const { size, line } = tokens.type.note;
  const text = checkText(`note on "${node}"`, raw, 'sans500');
  const wrapped = wrap(text, 'sans500', size, width - INDENT);
  const w = INDENT + Math.max(...wrapped.map(l => textWidth(l, 'sans500', size)));
  return {
    number,
    node,
    box: { x: 0, y: 0, w, h: Math.max(2 * radius, wrapped.length * line) },
    mark: { x: radius, y: radius },
    lines: wrapped.map((t, i) => ({ text: t, face: 'sans500', size, x: INDENT, y: 15 + i * line, fill: p.noteInk, anchor: 'start' })),
  };
}

export function moveNote(n: PlacedNote, dx: number, dy: number): void {
  for (const at of [n.box, n.mark, ...n.lines]) { at.x += dx; at.y += dy; }
}

/** Whether a cable meets the node from above, judged from the grid. */
export function usesTop(spec: Spec, id: string): boolean {
  const cell = (at: string) => spec.layout.wide[at];
  return spec.edges.some(e => {
    const [from, to] = [cell(e.from), cell(e.to)];
    if (!from || !to) return false;
    if (e.turn === 'across-down') return e.to === id && to.row > from.row;
    if (e.turn === 'down-across') return e.from === id && to.row < from.row;
    const other = e.from === id ? to : e.to === id ? from : undefined;
    return other !== undefined && other.col === cell(id)!.col && other.row < cell(id)!.row;
  });
}
