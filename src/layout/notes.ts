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

export type NoteSide = 'above' | 'below' | 'left' | 'right';

/** The sides of a node that cables use, judged from the grid. */
function sidesUsed(spec: Spec, id: string): Set<'top' | 'bottom' | 'left' | 'right'> {
  // the cells an end covers: one for a node, several for a group
  const cells = (at: string): { col: number; row: number }[] => {
    const group = spec.groups?.find(g => g.id === at);
    return group ? group.members.flatMap(cells) : [spec.layout.wide[at]!];
  };
  const own = spec.layout.wide[id]!;
  const used = new Set<'top' | 'bottom' | 'left' | 'right'>();
  for (const e of spec.edges) {
    // a cable on the wall of a group around the node does not touch the node
    if (e.from !== id && e.to !== id) continue;
    const others = cells(e.from === id ? e.to : e.from);
    if (e.turn) {
      const other = others[0]!;
      const sideways = (e.turn === 'across-down') === (e.from === id);
      if (sideways) used.add(other.col > own.col ? 'right' : 'left');
      else used.add(other.row > own.row ? 'bottom' : 'top');
      continue;
    }
    const cols = others.map(c => c.col);
    if (Math.min(...cols) > own.col) used.add('right');
    else if (Math.max(...cols) < own.col) used.add('left');
    else used.add(Math.max(...others.map(c => c.row)) < own.row ? 'top' : 'bottom');
  }
  return used;
}

/** Above the object; else below its labels; else beside it, where no cable runs. */
export function noteSide(spec: Spec, id: string): NoteSide {
  const used = sidesUsed(spec, id);
  if (!used.has('top')) return 'above';
  if (!used.has('bottom')) return 'below';
  return used.has('right') && !used.has('left') ? 'left' : 'right';
}
