import tokens from './tokens.json' with { type: 'json' };
import type { Role } from '../spec/types.ts';
import type { Palette } from './theme.ts';

type Rgb = [number, number, number];

const channels = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const toHex = (rgb: Rgb): string => '#' + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** `share` of colour `b` laid over colour `a`. */
export const mix = (a: string, b: string, share: number): string => {
  const over = channels(b);
  return toHex(channels(a).map((v, i) => v + (over[i]! - v) * share) as Rgb);
};

function hue(hex: string): number {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const span = max - Math.min(r, g, b);
  if (span === 0) return 0;
  const sector = max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return sector * 60;
}

/** A colour with the hue of `hex` at the given lightness and saturation. */
export function hsl(hex: string, lightness: number, saturation: number): string {
  const h = hue(hex);
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return toHex([channel(0), channel(8), channel(4)]);
}

/** The lightest muted colour of this hue that still reaches `floor` contrast on `ground`. */
export function softEdge(color: string, ground: string, floor = 3.2): string {
  const darkGround = contrast('#FFFFFF', ground) > contrast('#000000', ground);
  for (let step = 0; step <= 100; step++) {
    // start at the faintest end: white on a light ground, black on a dark one
    const edge = hsl(color, (darkGround ? step : 100 - step) / 100, 0.28);
    if (contrast(edge, ground) >= floor) return edge;
  }
  throw new RangeError(`no colour of ${color} reaches ${floor} on ${ground}`);
}

/** The colour a moving line fills in: the role's own, at the nearest lightness that alone tells it from the resting line and that shows on every ground. */
export function flowFill(role: Role | undefined, p: Palette, resting: string = p.cable): string {
  if (!role) return p.ink;
  const darkPage = contrast('#FFFFFF', p.page) > contrast('#000000', p.page);
  const own = (p.roles[role] as [string, string])[darkPage ? 0 : 1];
  const [most, least] = [Math.max(...channels(own)), Math.min(...channels(own))];
  const lightness = (most + least) / 2;
  const saturation = (most - least) / (1 - Math.abs(2 * lightness - 1));
  const grounds = [p.page, p.zone, ...Object.values(p.groupFill)];
  for (let step = 0; step <= 100; step++)
    // away from the page before towards it
    for (const end of darkPage ? [1, 0] : [0, 1]) {
      const fill = step ? hsl(own, lightness + (end - lightness) * (step / 100), saturation) : own;
      if (contrast(fill, resting) >= tokens.lint.flow && grounds.every(g => contrast(fill, g) >= tokens.lint.mark)) return fill;
    }
  throw new RangeError(`no colour of ${own} stands out from ${resting}`);
}
