import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Box } from '../objects/index.ts';
import { fmt } from '../render/xml.ts';
import type { EdgeSpec } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import type { Point, Side } from './ports.ts';

const { width, start, gap, length, open, half, outline, dash, space } = tokens.arrow;

/** `line` is what rests on the page, `length` long: it ends inside a solid head and at the point of an open one. */
export interface Arrow { line: string; length: number; dashes?: number[]; head: string; tip: Point }
/** Draws a line between two points. */
export type Shape = (from: Point, to: Point) => { d: string; samples: Point[] };

/** The colour a connection rests in. */
export const restingColour = (edge: EdgeSpec, p: Palette): string => (isArrow(edge) ? p.sub : p.cable);

/** How an edge is drawn when the spec does not say. */
export const lineOf = (edge: EdgeSpec): NonNullable<EdgeSpec['line']> => edge.line ?? 'cable';

export const isArrow = (edge: EdgeSpec): boolean => edge.line === 'arrow' || edge.line === 'dashed';

/** How far from the middle an edge and its return run, so that they do not draw one path; arrows go further apart, for a label between two heads. */
export const pairOffset = (e: EdgeSpec, a: number, b: number): number =>
  (isArrow(e) ? 1 / 4 : 1 / 6) * Math.min(a, b) * (e.from < e.to ? -1 : 1);

/** How far from its target the straight stretch under a head begins. */
export const reach = gap + length;

/** The shortest leg of a turning edge that may run `run` px between facing sides. */
export const leg = (edge: EdgeSpec, run: number): number => (isArrow(edge) ? Math.max(run / 2, reach + tokens.space.lane) : run / 2);

const OUT: Record<Side, Point> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } };

/** The point `out` px off a side, and `aside` px along it. */
const off = (p: Point, side: Side, out: number, aside = 0): Point =>
  ({ x: p.x + OUT[side].x * out + OUT[side].y * aside, y: p.y + OUT[side].y * out + OUT[side].x * aside });

/** The box of a plug or a head that stands on a side, `from` px off it. */
export function endBox(at: Point, side: Side, long: number, wide: number, from = 0): Box {
  const [a, b] = [off(at, side, from, -wide / 2), off(at, side, from + long, wide / 2)];
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/** Dashes with the first and last one whole; on a short line they shrink rather than get fewer than three. */
function fitted(run: number): number[] {
  const count = Math.max(3, Math.round((run + space) / (dash + space)));
  const fit = run / (count * dash + (count - 1) * space);
  return [dash * fit, space * fit];
}

const line = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${fmt(p.x)} ${fmt(p.y)}`).join('');

/** An arrow between two sides. `d` runs to its tip; it stops short of both objects and is straight under its head. */
export function arrow(edge: EdgeSpec, from: Point, to: Point, fromSide: Side, toSide: Side, shape: Shape): { d: string; samples: Point[]; end: Box; arrow: Arrow } {
  const dashed = edge.line === 'dashed';
  const [tip, base] = [off(to, toSide, gap), off(to, toSide, reach)];
  const drawn = shape(off(from, fromSide, start), base);
  const till = (p: Point) => `${drawn.d}L${fmt(p.x)} ${fmt(p.y)}`;
  // under a solid head the line goes in a little, so that no gap can show
  const stop = off(to, toSide, dashed ? gap + width / 2 : reach - width / 2);
  const run = [...drawn.samples, stop].reduce((sum, p, i, all) => (i ? sum + Math.hypot(p.x - all[i - 1]!.x, p.y - all[i - 1]!.y) : 0), 0);
  const sides = (back: number) => [off(to, toSide, gap + back, half), off(to, toSide, gap + back, -half)] as const;
  const long = dashed ? open : length;
  const [a, b] = sides(long);
  // the stroke reaches past the outline
  const stroke = (dashed ? width : outline) / 2;
  return {
    d: till(tip),
    samples: [from, ...drawn.samples, to],
    end: endBox(to, toSide, long + stroke, 2 * (half + stroke), gap),
    arrow: { line: till(stop), length: run, tip, head: dashed ? line([a, stop, b]) : `${line([tip, a, b])}Z`, ...(dashed ? { dashes: fitted(run) } : {}) },
  };
}
