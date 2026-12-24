import { readFileSync } from 'node:fs';

export const example = new URL('../examples/scale-out-lab.json', import.meta.url);
/** A fresh, mutable copy of the example spec. */
export const spec = (): any => JSON.parse(readFileSync(example, 'utf8'));
export const node = (id: string): any => spec().nodes.find((n: any) => n.id === id);
