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
test('a word longer than the line breaks and stays on the canvas', () => {
  const note = { node: 'redis', text: 'run with POSTGRES_INITDB_ARGS=--data-checksums--auth-host=scram-sha-256 and https://example.com/averyveryveryveryveryveryveryveryveryverylongpathsegmentwithoutanybreak' };
  const s = parseSpec({ ...spec(), notes: [note] });
  assert.deepEqual(lint(s), []);
  for (const variant of ['wide', 'narrow'] as const) {
    const f = figureOf(s, 'light', variant);
    for (const n of f.layout.notes) assert.ok(n.box.x >= 0 && n.box.x + n.box.w <= f.layout.width, variant);
  }
  assert.ok(figureOf(s).layout.notes[0]!.box.w <= 200);
});
test('a narrow figure that is too wide names the widest part', () => {
  const s: any = spec();
  s.nodes.find((n: any) => n.id === 'redis').lines = ['a shared cache that every one of the app containers writes into all day'];
  assert.ok(lint(parseSpec(s)).some(f => f.gate === 'narrow' && /"redis" is \d+ px wide/.test(f.message)));
});
