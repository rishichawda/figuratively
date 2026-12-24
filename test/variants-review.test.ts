import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureOf, lint } from '../src/lint/lint.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

/** A column of plain nodes; `edges` are "from>to" pairs. */
function column(ids: string[], edges: string[], extra: object = {}, at?: Record<string, { col: number; row: number }>) {
  const nodes = ids.map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: [], detail: { table: id } }));
  const grid = at ?? Object.fromEntries(ids.map((id, row) => [id, { col: 0, row }]));
  return {
    meta: { id: 'col', title: 't', alt: 'a', themes: ['light'] }, nodes,
    edges: edges.map(e => { const [from, to] = e.split('>'); return { from, to, label: e }; }),
    layout: { wide: grid, narrow: { at: grid } }, ...extra,
  };
}

/** The same, with objects of different widths, which leaves fractions in the positions. */
function mixed(edges: string[], at: Record<string, { col: number; row: number }>) {
  const s: any = column(['c', 'q', 'w', 'k', 's'], edges, {}, at);
  const kinds = [['terminal', { lines: ['$ run'] }], ['switch', { ports: ['a', 'b'] }], ['app', { rows: ['GET'] }], ['chip', { label: 'hits', value: '12' }]] as const;
  kinds.forEach(([kind, detail], i) => Object.assign(s.nodes[i], { kind, detail }));
  return s;
}

test('a gap widened to exactly the minimum cable run is accepted', () => {
  const at = { c: { col: 0, row: 0 }, q: { col: 0, row: 1 }, w: { col: 0, row: 2 }, k: { col: 0, row: 3 }, s: { col: 1, row: 3 } };
  assert.deepEqual(lint(parseSpec(mixed(['c>q', 'q>w', 'w>k', 'w>s'], at))), []);
});
test('an empty step list does not drop the notes', () => {
  const s = parseSpec({ ...spec(), steps: [], notes: [{ node: 'redis', text: 'counts hits' }] });
  assert.equal(figureOf(s).layout.notes.length, 1);
  assert.equal(figureOf(s, 'light', 'narrow').layout.notes.length, 1);
});
test('the question mark is drawn, not set in a font that may lack it', async () => {
  const s = column(['q'], []);
  Object.assign(s.nodes[0]!, { kind: 'question', detail: { text: 'latency' } });
  const svg = await renderSvg(parseSpec(s), 'light');
  assert.doesNotMatch(svg, />\?<\/text>/);
});
