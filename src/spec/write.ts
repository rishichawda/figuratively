import type { Draft } from './types.ts';

const inline = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return `{${pairs(value).map(([key, v]) => `${key}: ${inline(v)}`).join(', ')}}`;
};
/** Keys as JSON with their values, in their order. */
const pairs = (value: object): [string, unknown][] =>
  Object.entries(value).filter(([, v]) => v !== undefined).map(([key, v]) => [JSON.stringify(key), v]);

/** A one-line object with air inside its braces. */
const item = (value: object): string => `{ ${inline(value).slice(1, -1)} }`;

/** A spec as text, with the keys in their order and one object, connection, group, note or step per line. */
export function formatSpec(draft: Draft): string {
  const part = (key: string, value: unknown): string => {
    if (Array.isArray(value) && value.length) return `[\n${value.map(v => `    ${item(v)}`).join(',\n')}\n  ]`;
    if (key === '"layout"' && value) return `{\n${pairs(value).map(([k, v]) => `    ${k}: ${item(v as object)}`).join(',\n')}\n  }`;
    return value && typeof value === 'object' && !Array.isArray(value) ? item(value) : inline(value);
  };
  return `{\n${pairs(draft).map(([key, value]) => `  ${key}: ${part(key, value)}`).join(',\n')}\n}\n`;
}
