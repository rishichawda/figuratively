import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/layout/layout.ts';
import { route } from '../src/route/cable.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const chip = (id: string, title = id) => ({ id, kind: 'cache', title, lines: ['one line'], detail: ['a', '1'] });
const figure = (nodes: [string, number, number][], edges: [string, string][], groups: any[] = []) => ({
  meta: { id: 'f', title: 't', alt: 'a', themes: ['light'] },
  nodes: nodes.map(([id]) => chip(id)),
  edges: edges.map(([from, to]) => ({ from, to, label: 'x' })),
  groups,
  layout: { wide: Object.fromEntries(nodes.map(([id, col, row]) => [id, { col, row }])) },
}) as any;

test('a downward cable starts below the labels', () => {
  const s = parseSpec(figure([['a', 0, 0], ['b', 0, 1]], [['a', 'b'], ['b', 'a']]));
  const l = layout(s);
  const [down, up] = route(s.edges, l);
  const a = l.nodes.get('a')!.box;
  assert.equal(down!.from.y, a.y + a.h + 8);
  assert.equal(up!.to.y, a.y + a.h + 8);
});
test('a cable across its own end label fails', () => {
  const s = spec();
  s.nodes[1].title = 'the load balancer that sends every request to one of three identical copies';
  assert.throws(() => route(s.edges, layout(s)), { name: 'SpacingError', message: /label of "lb"/ });
});
test('a cable from above misses the container title', () => {
  const s = parseSpec(figure([['lb', 1, 0], ['a', 0, 1], ['b', 1, 1], ['c', 2, 1]], [['lb', 'b']],
    [{ id: 'g', title: 'three workers', members: ['a', 'b', 'c'] }]));
  const l = layout(s);
  const [c] = route(s.edges, l);
  const t = l.groups.get('g')!.titleBox;
  assert.ok(c!.from.x > t.x + t.w || c!.from.x < t.x);
});
test('the grid widens to make room for a cable', () => {
  const s = spec();
  s.groups[0].title = 'app replicas behind the load balancer (3 copies)';
  const x = parseSpec(s);
  assert.doesNotThrow(() => route(x.edges, layout(x)));
});
test('many small widenings all get done', () => {
  const nodes = Array.from({ length: 30 }, (_, i): [string, number, number] => [`n${i}`, i, 0]);
  const groups = nodes.map(([id]) => ({ id: `g${id}`, title: 'a container title wider than its member', members: [id] }));
  assert.doesNotThrow(() => layout(parseSpec(figure(nodes, [], groups))));
});
test('labels on one row start at one height', () => {
  const l = layout(spec());
  // the words of the terminal stand inside it, those of the load balancer above its title
  const first = (id: string) => Math.min(...l.nodes.get(id)!.labels.map(run => run.y - run.size));
  assert.ok(Math.abs(first('client') - first('lb')) <= 4, `${first('client')} and ${first('lb')}`);
});
test('every id is unique and every label has one', async () => {
  const s = figure([['a-b', 0, 0], ['c', 1, 0], ['a', 0, 1], ['b-c', 1, 1], ['a-title', 2, 0]], [['a-b', 'c'], ['a', 'b-c']]);
  const svg = await renderSvg(parseSpec(s), 'light');
  const ids = [...svg.matchAll(/ id="([^"]*)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal((svg.match(/<text(?![^>]* id=)/g) ?? []).length, 0);
});
test('an empty figure is rejected', () => {
  const none = spec();
  none.nodes = []; none.edges = []; none.groups = []; none.layout.wide = {};
  assert.throws(() => parseSpec(none), { name: 'SpecError', message: /nodes/ });
  const themeless = spec();
  themeless.meta.themes = [];
  assert.throws(() => parseSpec(themeless), { name: 'SpecError', message: /themes/ });
});
