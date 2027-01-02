import { paint, parts, shapes, type Drawing as PackDrawing, type Hue, type PaintOptions } from 'figuratively-icons/draw';
import { drawing } from '../assets.ts';
import { clean, esc, fmt } from '../render/xml.ts';
import type { NodeSpec, Role } from '../spec/types.ts';
import { textWidth, type Face } from '../text/measure.ts';
import type { Palette } from '../theme/theme.ts';
import tokens from '../theme/tokens.json' with { type: 'json' };
import { outlineOf } from './outline.ts';
import { checkText } from './shared.ts';

export interface Box { x: number; y: number; w: number; h: number }
/** x is the centre of the run, y its baseline. */
export interface TextRun { text: string; face: Face; size: number; x: number; y: number; fill: string; anchor?: 'start' }
/** `part` is `title`, `line-1`… or `detail-1`…; the element's id ends in it. */
export interface Label extends TextRun { part: string }
/** Art plus labels, origin at the box's top left. */
export interface NodeBox { w: number; h: number; art: Box; labels: Label[] }

/** A word inside a drawing, in the drawing's own coordinates, and the colour behind it. */
export interface Slot { text: string; x: number; y: number; anchor: 'start' | 'middle'; fill: string; ground: string }

/** The area a centred label covers. */
export function textBox(run: TextRun): Box {
  const w = textWidth(run.text, run.face, run.size);
  return { x: run.x - w / 2, y: run.y - run.size * 0.8, w, h: run.size };
}

const WORD: Face = 'mono500';
const wordWidth = (text: string): number => textWidth(text, WORD, tokens.type.mono.size);

const packed = (node: NodeSpec): PackDrawing => ({ canvas: 144, ...drawing(node.kind)! });

/** Monotone is greyed afterwards with the rest of the figure, so an object knows two themes. */
const look = (node: NodeSpec, p: Palette): PaintOptions =>
  ({ theme: p === tokens.dusk ? 'dusk' : 'light', ...(node.role && { hue: tokens.roleHue[node.role] as Hue }) });

/** The role whose hue the node takes; none when its drawing is mostly ink and grey. */
export const roleOf = (node: NodeSpec): Role | undefined => node.role ?? outlineOf(node.kind).role;

/** Where a node's own words stand: inside the drawing if it has a place for each and every one fits, else all of them under it. */
export function wordsOf(node: NodeSpec, p: Palette = tokens.light): { inside: Slot[]; under: string[] } {
  const words = (node.detail ?? []).map(clean);
  const { slots = [] } = packed(node), { box: [left, top], room = [], ground = [] } = outlineOf(node.kind);
  if (words.length === slots.length && words.every((word, i) => wordWidth(word) <= room[i]!)) return {
    under: [],
    inside: slots.map(({ x, y, anchor, fill }, i) =>
      ({ text: words[i]!, x: x - left, y: y - top, anchor, fill: paint(fill, look(node, p)), ground: paint(ground[i]!, look(node, p)) })),
  };
  const line = words.join(' · ');
  return { inside: [], under: words.length && wordWidth(line) <= tokens.space.detail.width ? [line] : words };
}

/** The object without its words. Where none stand inside, it keeps the bars that stand for text. */
export function shapesOf(node: NodeSpec, p: Palette): string {
  const [x, y] = outlineOf(node.kind).box;
  const art = wordsOf(node, p).inside.length ? shapes(packed(node), look(node, p)) : parts(packed(node), look(node, p)).content;
  return `<g transform="translate(${fmt(-x)} ${fmt(-y)})" fill="none" stroke-width="${tokens.stroke.outline}" stroke-linecap="round" stroke-linejoin="round">${art}</g>`;
}

/** The words inside the object, for font subsetting. */
export const detailRuns = (node: NodeSpec): { text: string; face: Face }[] =>
  wordsOf(node).inside.map(({ text }) => ({ text: checkText(`node "${node.id}"`, text, WORD), face: WORD }));

/** SVG children in the object's own coordinates: one group, which motion moves as a whole. */
export function drawObject(node: NodeSpec, p: Palette = tokens.light): string {
  const words = wordsOf(node, p).inside.map(({ text, x, y, anchor, fill }, i) =>
    `<text id="node-${node.id}.detail-${i + 1}" x="${fmt(x)}" y="${fmt(y)}" text-anchor="${anchor}" font-family="GFMono" font-size="${tokens.type.mono.size}" font-weight="500" fill="${fill}">${esc(checkText(`node "${node.id}"`, text, WORD))}</text>`);
  return `<g class="body">${shapesOf(node, p)}${words.join('')}</g>`;
}

/** `stacked` leaves room for two copies behind the object. */
export function nodeBox(node: NodeSpec, p: Palette = tokens.light, stacked = false): NodeBox {
  const [, , w, h] = outlineOf(node.kind).box;
  const depth = stacked ? 2 * tokens.space.stackStep : 0;
  const art = { w: w + depth, h: h + depth };
  const { title, sub, mono } = tokens.type;
  const { under } = wordsOf(node, p), { detail, labelGap } = tokens.space;
  const words = art.h + labelGap, top = words + under.length * detail.line;
  const labels = [
    { part: 'title', text: node.title, face: 'sans700' as const, size: title.size, y: top + 20, fill: p.ink },
    ...node.lines.map((text, i) => ({ part: `line-${i + 1}`, text, face: 'sans500' as const, size: sub.size, y: top + title.line + sub.size + i * sub.line, fill: p.sub })),
    ...under.map((text, i) => ({ part: `detail-${i + 1}`, text, face: WORD, size: mono.size, y: words + mono.size + i * detail.line, fill: p.sub })),
  ].map(label => ({ ...label, text: checkText(`node "${node.id}"`, label.text, label.face) }));
  const width = Math.max(art.w, ...labels.map(l => textWidth(l.text, l.face, l.size)));
  return {
    w: width,
    h: top + title.line + node.lines.length * sub.line,
    art: { x: (width - art.w) / 2, y: 0, ...art },
    labels: labels.map(l => ({ ...l, x: width / 2 })),
  };
}
