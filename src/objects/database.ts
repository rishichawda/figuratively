import tokens from '../theme/tokens.json' with { type: 'json' };
import type { NodeSpec } from '../spec/types.ts';
import { outline, palette, type Drawing } from './shared.ts';

export function database(node: Extract<NodeSpec, { kind: 'database' }>): Drawing {
  const { tint, edge } = palette('db');
  return {
    shapes: `<path d="M1 14v70c0 7 23 12 51 12s51-5 51-12V14" fill="${tint}" ${outline(edge)}/>`
      + `<ellipse cx="52" cy="14" rx="51" ry="12" fill="#FFFFFF" fill-opacity=".6" ${outline(edge)}/>`
      + `<path d="M1 40c0 7 23 12 51 12s51-5 51-12M1 62c0 7 23 12 51 12s51-5 51-12" fill="none" ${outline(edge)}/>`,
    slots: [{ text: node.detail.table, face: 'mono700', x: 52, y: 68, anchor: 'middle', fill: tokens.light.ink, max: 90, ground: tint }],
  };
}
