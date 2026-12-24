/** assets.ts for the bundled skill: the same files, found beside scripts/bin/figuratively.mjs. */
import { readFileSync } from 'node:fs';

const beside = (path: string) => new URL(path, import.meta.url);
let icons: Record<string, string> | undefined;

export const fontBytes = (file: string): Buffer => readFileSync(beside(`../../assets/fonts/${file}`));

export function iconSvg(name: string): string | undefined {
  icons ??= JSON.parse(readFileSync(beside('../icons.json'), 'utf8')) as Record<string, string>;
  return Object.hasOwn(icons, name) ? icons[name] : undefined;
}

export const mediabunnyLibrary = (): Buffer => readFileSync(beside('./mediabunny.mjs'));
