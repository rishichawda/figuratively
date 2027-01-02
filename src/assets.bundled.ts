/** assets.ts for the bundled skill: the same files, found beside scripts/bin/figuratively.mjs. */
import { readFileSync } from 'node:fs';
import type { Drawing } from './assets.ts';

const beside = (path: string) => new URL(path, import.meta.url);
let objects: Record<string, Drawing> | undefined;
/** The drawings are read when the first one is asked for. */
const all = (): Record<string, Drawing> => (objects ??= JSON.parse(readFileSync(beside('../objects.json'), 'utf8')) as Record<string, Drawing>);

export const fontBytes = (file: string): Buffer => readFileSync(beside(`../../assets/fonts/${file}`));

export const drawing = (name: string): Drawing | undefined => (Object.hasOwn(all(), name) ? all()[name] : undefined);

export const names = (): string[] => Object.keys(all());

export const mediabunnyLibrary = (): Buffer => readFileSync(beside('./mediabunny.mjs'));
