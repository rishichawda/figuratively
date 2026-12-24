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
type B = { x: number; y: number; w: number; h: number };
const gap = (a: B, b: B) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
/** Where each cable starts and ends, as boxes of no size. */
const ends = (f: ReturnType<typeof figureOf>) => f.cables.flatMap(c => [c.from, c.to].map(p => ({ ...p, w: 0, h: 0 })));

test('a note on a node with cables above and below stands beside it', () => {
  const s = parseSpec(column(['c', 'q', 'w'], ['c>q', 'q>w'], { notes: [{ node: 'q', text: 'work waits here until a worker is free' }] }));
  assert.deepEqual(lint(s), []);
  const f = figureOf(s);
  const note = f.layout.notes[0]!;
  const art = f.layout.nodes.get('q')!.art;
  assert.ok(gap(note.box, art) >= 16 - 1e-6 && note.box.y < art.y + art.h && note.box.y + note.box.h > art.y);
  for (const end of ends(f)) assert.ok(gap(note.box, end) >= 16 - 1e-6);
  for (const cable of f.cables) assert.equal(cable.from.x, cable.to.x);
});
test('a cable from a group wall above puts the note below', () => {
  const at = { a: { col: 0, row: 0 }, b: { col: 1, row: 0 }, s: { col: 0, row: 1 } };
  const s = column(['a', 'b', 's'], ['workers>s'], { notes: [{ node: 's', text: 'every job ends here' }], groups: [{ id: 'workers', title: 'Workers', members: ['a', 'b'] }] }, at);
  const f = figureOf(parseSpec(s));
  assert.ok(f.layout.notes[0]!.box.y > f.layout.nodes.get('s')!.art.y);
});
/** The x of the long vertical run of each cable that goes around. */
const lanes = (f: ReturnType<typeof figureOf>) => f.cables
  .filter(c => c.fromSide === c.toSide && /Q/.test(c.d))
  .map(c => ({ id: c.id, x: Number(/Q([\d.]+)/.exec(c.d)![1]), top: Math.min(c.from.y, c.to.y), bottom: Math.max(c.from.y, c.to.y) }));
const apart = (all: ReturnType<typeof lanes>) => all.every((a, i) => all.slice(i + 1).every(b =>
  a.bottom <= b.top || b.bottom <= a.top || Math.abs(a.x - b.x) >= 15));

/** These columns cannot be drawn wide: a straight cable would cross a node. */
const narrowFindings = (s: object) => lint(parseSpec(s)).filter(f => f.gate === 'narrow');

test('cables that go around each take their own lane', () => {
  for (const edges of [['c>q', 'q>w', 'w>k', 'w>s', 'q>k', 'c>w'], ['c>q', 'q>w', 'w>k', 'k>s', 'q>s', 'w>s']]) {
    const f = figureOf(parseSpec(column(['c', 'q', 'w', 'k', 's'], edges)), 'light', 'narrow');
    assert.ok(lanes(f).length >= 2);
    assert.ok(apart(lanes(f)), JSON.stringify(lanes(f)));
    assert.deepEqual(narrowFindings(column(['c', 'q', 'w', 'k', 's'], edges)), []);
  }
});
test('a lane goes outside the groups it passes', () => {
  const s = column(['c', 'q', 'w', 'k', 's'], ['w>s'], { groups: [{ id: 'mem', title: 'memory', members: ['k'] }] });
  assert.deepEqual(narrowFindings(s), []);
  const f = figureOf(parseSpec(s), 'light', 'narrow');
  const box = f.layout.groups.get('mem')!.box;
  const [lane] = lanes(f);
  assert.ok(lane!.x > box.x + box.w || lane!.x < box.x);
});
