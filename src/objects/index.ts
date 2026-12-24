import tokens from '../theme/tokens.json' with { type: 'json' };
import { textWidth, type Face } from '../text/measure.ts';
import type { NodeSpec, Role } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import { checkText, slotSvg, type Drawing, type Slot } from './shared.ts';
import { terminal } from './terminal.ts';
import { networkSwitch } from './switch.ts';
import { app } from './app.ts';
import { chip } from './chip.ts';
import { database } from './database.ts';
import { icon } from './icon.ts';
import { chart } from './chart.ts';
import { timer } from './timer.ts';
import { checklist } from './checklist.ts';
import { question } from './question.ts';
import { person } from './person.ts';
import { documentPage } from './document.ts';
import { browser } from './browser.ts';
import { phone } from './phone.ts';
import { queue } from './queue.ts';
import { bucket } from './bucket.ts';
import { cloud } from './cloud.ts';
import { functionCall } from './function.ts';
import { agent } from './agent.ts';
import { mail } from './mail.ts';
import { lock } from './lock.ts';
import { parcel } from './parcel.ts';

export interface Box { x: number; y: number; w: number; h: number }
/** x is the centre of the run, y its baseline. */
export interface TextRun { text: string; face: Face; size: number; x: number; y: number; fill: string; anchor?: 'start' }
/** Art plus labels, origin at the box's top left. */
export interface NodeBox { w: number; h: number; art: Box; labels: TextRun[] }

/** The area a centred label covers. */
export function textBox(run: TextRun): Box {
  const w = textWidth(run.text, run.face, run.size);
  return { x: run.x - w / 2, y: run.y - run.size * 0.8, w, h: run.size };
}

function drawing(node: NodeSpec, p: Palette): Drawing {
  switch (node.kind) {
    case 'terminal': return terminal(node, p);
    case 'switch': return networkSwitch(node, p);
    case 'app': return app(node, p);
    case 'chip': return chip(node, p);
    case 'database': return database(node, p);
    case 'icon': return icon(node, p);
    case 'chart': return chart(node, p);
    case 'timer': return timer(node, p);
    case 'checklist': return checklist(node, p);
    case 'question': return question(node, p);
    case 'person': return person(node, p);
    case 'document': return documentPage(node, p);
    case 'browser': return browser(node, p);
    case 'phone': return phone(node, p);
    case 'queue': return queue(node, p);
    case 'bucket': return bucket(node, p);
    case 'cloud': return cloud(node, p);
    case 'function': return functionCall(node, p);
    case 'agent': return agent(node, p);
    case 'mail': return mail(node, p);
    case 'lock': return lock(node, p);
    case 'parcel': return parcel(node, p);
  }
}

/** The role whose hue the node takes. */
export const roleOf = (node: NodeSpec): Role => (node.kind === 'icon' && node.detail.role) || (tokens.objects[node.kind].role as Role);

/** The text drawn inside the object, in its own coordinates. */
export const slotsOf = (node: NodeSpec, p: Palette = tokens.light): Slot[] => drawing(node, p).slots;

/** The object without its text. */
export const shapesOf = (node: NodeSpec, p: Palette): string => drawing(node, p).shapes;

/** SVG children in the object's own coordinates. */
export function drawObject(node: NodeSpec, p: Palette = tokens.light): string {
  const { shapes, slots } = drawing(node, p);
  return shapes + slots.map((s, i) => slotSvg(node.id, s, i)).join('');
}

/** The text drawn inside the object, for font subsetting. */
export const detailRuns = (node: NodeSpec): { text: string; face: Face }[] =>
  drawing(node, tokens.light).slots.map(s => ({ text: checkText(`node "${node.id}"`, s.text, s.face), face: s.face }));

/** `stacked` leaves room for two copies behind the object. */
export function nodeBox(node: NodeSpec, p: Palette = tokens.light, stacked = false): NodeBox {
  const size = tokens.objects[node.kind];
  const depth = stacked ? 2 * tokens.space.stackStep : 0;
  const art = { w: size.w * size.scale + depth, h: size.h * size.scale + depth };
  const { title, sub } = tokens.type;
  const top = art.h + tokens.space.labelGap;
  const lines = [
    { text: node.title, face: 'sans700' as const, size: title.size, y: top + 20, fill: p.ink },
    ...node.lines.map((text, i) => ({ text, face: 'sans500' as const, size: sub.size, y: top + title.line + sub.size + i * sub.line, fill: p.sub })),
  ].map(run => ({ ...run, text: checkText(`node "${node.id}"`, run.text, run.face) }));
  const w = Math.max(art.w, ...lines.map(l => textWidth(l.text, l.face, l.size)));
  return {
    w,
    h: top + title.line + node.lines.length * sub.line,
    art: { x: (w - art.w) / 2, y: 0, ...art },
    labels: lines.map(l => ({ ...l, x: w / 2 })),
  };
}
