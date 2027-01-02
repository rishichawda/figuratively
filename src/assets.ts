/** Every file the generator reads at run time. The bundled skill swaps this module for assets.bundled.ts. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { illustrations, type Slot } from 'figuratively-icons';

export function fontBytes(file: string): Buffer {
  return readFileSync(new URL(`../assets/fonts/${file}`, import.meta.url));
}

/** One object of the icon pack: its shapes, what it means, where it holds text, and the words people search it by. */
export interface Drawing {
  drawing: string;
  standsFor: string;
  slots: Slot[];
  tags: string[];
  /** Names it had in earlier versions of the pack. */
  formerly: string[];
}

export function drawing(name: string): Drawing | undefined {
  if (!Object.hasOwn(illustrations, name)) return undefined;
  const { drawing, standsFor, slots = [], tags, formerly = [] } = illustrations[name as keyof typeof illustrations];
  return { drawing, standsFor, slots, tags, formerly };
}

export const names = (): string[] => Object.keys(illustrations);

/** mediabunny's single-file browser build. */
export function mediabunnyLibrary(): Buffer {
  for (let at = dirname(fileURLToPath(import.meta.resolve('mediabunny'))); at !== dirname(at); at = dirname(at)) {
    const file = join(at, 'dist/bundles/mediabunny.mjs');
    if (existsSync(file)) return readFileSync(file);
  }
  throw new Error('the mediabunny package has no browser bundle');
}
