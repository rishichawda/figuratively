import tokens from '../theme/tokens.json' with { type: 'json' };
import { contrast, hsl, mix, softEdge } from '../theme/color.ts';
import { textWidth, missingGlyphs, type Face } from '../text/measure.ts';
import { clean, esc, fmt } from '../render/xml.ts';
import { SpecError } from '../spec/load.ts';
import type { Role } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';

/** A piece of text inside an object, in the object's own coordinates. */
export interface Slot { text: string; face: Face; x: number; y: number; fill: string; max: number; size?: number; anchor?: 'middle';
  /** The colour under the text; the figure's ground when the text sits outside the shape. */
  ground?: string;
  /** Stands below the drawing, in its shadow. */
  under?: true }

export interface Drawing { shapes: string; slots: Slot[] }

export function palette(role: Role, p: Palette) {
  const [hue, deep] = p.roles[role] as [string, string];
  const { lightness, saturation } = p.tint;
  return { hue, deep, tint: hsl(hue, lightness, saturation), edge: softEdge(deep, p.zone, p.edgeFloor) };
}

/** The ground text is hardest to read on: the darkest a light theme paints, the lightest a dark one. */
export function hardestGround(p: Palette): string {
  const grounds = [p.page, ...Object.values(p.groupFill)];
  return grounds.reduce((worst, g) => (contrast(p.ink, g) < contrast(p.ink, worst) ? g : worst));
}

/** A ground as text just below an object finds it: in the shadow, where that makes it harder to read on. Not quite 0.6 of the shadow reaches the tops of the letters. */
export function underObject(ground: string, p: Palette): string {
  const shaded = mix(ground, p.shadow, p.shadowAlpha * 0.6);
  return contrast(p.ink, shaded) < contrast(p.ink, ground) ? shaded : ground;
}

export const outline = (edge: string): string => `stroke="${edge}" stroke-width="${tokens.stroke.outline}"`;

export const dots = (x: number, y: number, colors: string[], r: number, gap: number): string =>
  colors.map((c, i) => `<circle cx="${fmt(x + i * gap)}" cy="${y}" r="${r}" fill="${c}"/>`).join('');

/** A character as a person can read it; invisible ones by code point. */
const name = (c: string): string =>
  /[\p{C}\p{Z}]/u.test(c) ? `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` : `"${c}"`;

/** `subject` names the thing in the error, for example `node "lb"`. */
export function checkText(subject: string, text: string, face: Face): string {
  const shown = clean(text);
  const missing = missingGlyphs(shown, face);
  if (missing.length) throw new SpecError(`${subject}: the font has no glyph for ${missing.map(name).join(', ')}`);
  return shown;
}

export function slotSvg(nodeId: string, s: Slot, index: number): string {
  const size = s.size ?? tokens.type.mono.size;
  const text = checkText(`node "${nodeId}"`, s.text, s.face);
  if (textWidth(text, s.face, size) > s.max) throw new SpecError(`node "${nodeId}": "${text}" is too wide for its slot`);
  const anchor = s.anchor ? ` text-anchor="${s.anchor}"` : '';
  const weight = s.face === 'mono700' ? 700 : 500;
  return `<text id="node-${nodeId}.detail-${index + 1}" x="${s.x}" y="${s.y}"${anchor} font-family="GFMono" font-size="${size}" font-weight="${weight}" fill="${s.fill}">${esc(text)}</text>`;
}
