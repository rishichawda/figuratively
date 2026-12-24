import { test } from 'node:test';
import assert from 'node:assert/strict';
import { narrowSpec } from '../src/layout/narrow.ts';
import { place } from '../src/layout/variant.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { contrastPairs } from '../src/lint/contrast.ts';
import { typeSizes } from '../src/lint/type.ts';
import { pictureSnippet, servedFrom } from '../src/render/describe.ts';
import { parseSpec } from '../src/spec/load.ts';

type At = Record<string, [number, number]>;
const spec = (at: At, edges: object[], extra: object = {}) => parseSpec({
  meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
  nodes: Object.keys(at).map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: [], detail: { table: id } })),
  edges, layout: { wide: Object.fromEntries(Object.entries(at).map(([id, [col, row]]) => [id, { col, row }])) }, ...extra,
});
const edge = (from: string, to: string, more: object = {}) => ({ from, to, label: `${from} to ${to}`, ...more });
const wide = (s: ReturnType<typeof spec>) => place(s, 'light', 'wide');
const said = (s: ReturnType<typeof spec>) => { try { wide(s); return ''; } catch (e) { return (e as Error).message; } };

test('the narrow source of the snippet has its own size', () => {
  const s = spec({ a: [0, 0], b: [1, 0] }, []);
  const n = figureOf(s, 'light', 'wide');
  assert.match(pictureSnippet(n, n, 'light'), /<source [^>]*width="[\d.]+" height="[\d.]+">/);
});

test('the breakpoint counts the page padding beside the column', () => {
  const n = figureOf(spec({ a: [0, 0], b: [1, 0] }, []), 'light', 'wide');
  assert.ok(pictureSnippet(n, n, 'light').includes(`max-width: ${servedFrom(n) + 39}px`));
});
