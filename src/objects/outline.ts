import type { Role } from '../spec/types.ts';
import data from './outline.json' with { type: 'json' };

/** Where along a side the drawings are measured: from a tenth to nine tenths, close enough together to find a thin handle. */
export const PLACES = { first: 0.1, step: 0.025, count: 33 };

/** What a drawing of the pack does not say about itself, measured once by scripts/outline.ts. Sizes are px on the 144 canvas. */
export interface Outline {
  /** x, y, width and height of what is drawn. */
  box: [x: number, y: number, w: number, h: number];
  /** At each of the places: from that side of the box to the first thing drawn. */
  left: number[];
  right: number[];
  top: number[];
  /** From the top left of the box along its diagonal to the first thing drawn, counted on one axis. */
  corner: number;
  /** The paint behind the words of each slot, by its name in the pack, so that it follows a change of hue. */
  ground?: string[];
  /** How wide the words of each slot can be and still be readable in every theme and hue. Never more than the slot's own width. */
  room?: number[];
  /** The role whose hue covers most of the drawing. Without one, it is mostly ink and grey. */
  role?: Role;
}

export const outline = data as unknown as { pack: string; site: string; objects: Record<string, Outline> };

export function outlineOf(name: string): Outline {
  const found = Object.hasOwn(outline.objects, name) ? outline.objects[name] : undefined;
  if (!found) throw new Error(`no outline of "${name}"`);
  return found;
}
