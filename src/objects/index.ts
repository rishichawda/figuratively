import tokens from '../theme/tokens.json' with { type: 'json' };
import { textWidth, type Face } from '../text/measure.ts';
import type { NodeSpec } from '../spec/types.ts';
import { checkText, slotSvg, type Drawing, type Slot } from './shared.ts';
import { terminal } from './terminal.ts';
import { networkSwitch } from './switch.ts';
import { app } from './app.ts';
import { chip } from './chip.ts';
import { database } from './database.ts';

export interface Box { x: number; y: number; w: number; h: number }
/** x is the centre of the run, y its baseline. */
export interface TextRun { text: string; face: Face; size: number; x: number; y: number; fill: string }
/** Art plus labels, origin at the box's top left. */
export interface NodeBox { w: number; h: number; art: Box; labels: TextRun[] }

/** The area a centred label covers. */
export function textBox(run: TextRun): Box {
  const w = textWidth(run.text, run.face, run.size);
  return { x: run.x - w / 2, y: run.y - run.size * 0.8, w, h: run.size };
}

function drawing(node: NodeSpec): Drawing {
  switch (node.kind) {
    case 'terminal': return terminal(node);
    case 'switch': return networkSwitch(node);
    case 'app': return app(node);
    case 'chip': return chip(node);
    case 'database': return database(node);
  }
}

/** The text drawn inside the object, in its own coordinates. */
export const slotsOf = (node: NodeSpec): Slot[] => drawing(node).slots;

/** SVG children in the object's own coordinates. */
export function drawObject(node: NodeSpec): string {
  const { shapes, slots } = drawing(node);
  return shapes + slots.map((s, i) => slotSvg(node.id, s, i)).join('');
}

/** The text drawn inside the object, for font subsetting. */
export const detailRuns = (node: NodeSpec): { text: string; face: Face }[] =>
  drawing(node).slots.map(s => ({ text: checkText(`node "${node.id}"`, s.text, s.face), face: s.face }));

export function nodeBox(node: NodeSpec): NodeBox {
  const size = tokens.objects[node.kind];
  const art = { w: size.w * size.scale, h: size.h * size.scale };
  const { title, sub } = tokens.type;
  const top = art.h + tokens.space.labelGap;
  const lines = [
    { text: node.title, face: 'sans700' as const, size: title.size, y: top + 20, fill: tokens.light.ink },
    ...node.lines.map((text, i) => ({ text, face: 'sans500' as const, size: sub.size, y: top + title.line + sub.size + i * sub.line, fill: tokens.light.sub })),
  ].map(run => ({ ...run, text: checkText(`node "${node.id}"`, run.text, run.face) }));
  const w = Math.max(art.w, ...lines.map(l => textWidth(l.text, l.face, l.size)));
  return {
    w,
    h: top + title.line + node.lines.length * sub.line,
    art: { x: (w - art.w) / 2, y: 0, ...art },
    labels: lines.map(l => ({ ...l, x: w / 2 })),
  };
}
