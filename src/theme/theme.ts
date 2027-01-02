import tokens from './tokens.json' with { type: 'json' };
import type { Role, Theme } from '../spec/types.ts';

export type Palette = typeof tokens.light;

/** Monotone is drawn in the light palette and greyed afterwards, so it keeps the light contrast. */
export const themePalette = (theme: Theme): Palette => (theme === 'dusk' ? tokens.dusk : tokens.light);

/** The colour a container paints its surface in. */
export const surfaceOf = (p: Palette, role?: Role): string => (p.groupFill as Record<string, string>)[role ?? 'default'] ?? p.groupFill.default;

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** The grey with the same luminance as `hex`. */
export function grey(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const value = luminance <= 0.0031308 ? luminance * 12.92 : 1.055 * luminance ** (1 / 2.4) - 0.055;
  return `#${Math.round(value * 255).toString(16).padStart(2, '0').repeat(3).toUpperCase()}`;
}

/** Replaces every paint in SVG or CSS text with its grey; ids such as url(#abc123) are left alone. */
export const monotone = (svg: string): string =>
  svg.replace(/((?:fill|stroke|flood-color)(?:="|:))(#[0-9A-Fa-f]{6})/g, (_, paint: string, colour: string) => paint + grey(colour));
