/** Every file the generator reads at run time. The bundled skill swaps this module for assets.bundled.ts. */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

export function fontBytes(file: string): Buffer {
  return readFileSync(new URL(`../assets/fonts/${file}`, import.meta.url));
}

/** The text of a Lucide icon file, or nothing if there is no icon of that name. */
export function iconSvg(name: string): string | undefined {
  try {
    return readFileSync(require.resolve(`lucide-static/icons/${name}.svg`), 'utf8');
  } catch {
    return undefined;
  }
}

/** mediabunny's single-file browser build. */
export function mediabunnyLibrary(): Buffer {
  for (let at = dirname(fileURLToPath(import.meta.resolve('mediabunny'))); at !== dirname(at); at = dirname(at)) {
    const file = join(at, 'dist/bundles/mediabunny.mjs');
    if (existsSync(file)) return readFileSync(file);
  }
  throw new Error('the mediabunny package has no browser bundle');
}
