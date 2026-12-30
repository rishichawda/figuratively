import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/layout/layout.ts';
import { ways } from '../src/route/cable.ts';
import { parseSpec } from '../src/spec/load.ts';

/** Icons on a grid, named by where they stand: "20" is column 2, row 0. */
const grid = (ids: string[], edges: [string, string, object?][]) => {
  const spec = parseSpec({
    meta: { id: 'grid', title: 'Grid', alt: 'Icons on a grid.', themes: ['light'] },
    nodes: ids.map(id => ({ id, kind: 'icon', title: id, lines: [], detail: { name: 'package' } })),
    edges: edges.map(([from, to, more]) => ({ from, to, label: 'x', line: 'arrow', ...more })),
    layout: { wide: Object.fromEntries(ids.map(id => [id, { col: Number(id[0]), row: Number(id[1]) }])) },
  });
  // columns that only corners join stand closer, so the turn stays out of the layout
  return ways(spec.edges, layout({ ...spec, edges: spec.edges.map(({ turn: _turn, ...e }) => e) }));
};
const turns = (ids: string[], from: string, to: string) => grid(ids, [[from, to]])[0]!.map(w => w.turn);

test('a connection along a free row has one way, without a corner', () => {
  assert.deepEqual(turns(['00', '20', '11'], '00', '20'), [undefined]);
});
test('a connection with an object in between has none', () => {
  assert.deepEqual(turns(['00', '10', '20'], '00', '20'), []);
});
test('a slanted connection may go round either corner', () => {
  assert.deepEqual(turns(['00', '11'], '00', '11'), [undefined, 'across-down', 'down-across']);
});
test('an object in one corner leaves the other', () => {
  assert.deepEqual(turns(['00', '20', '21'], '00', '21').filter(Boolean), ['down-across']);
  assert.deepEqual(turns(['00', '01', '21'], '00', '21').filter(Boolean), ['across-down']);
});
test('a turn in the spec makes no difference, even one that cannot be drawn', () => {
  assert.deepEqual(grid(['00', '20'], [['00', '20', { turn: 'across-down' }]])[0]!.map(w => w.turn), [undefined]);
});
test('a way says where it runs and ends', () => {
  const [[way]] = grid(['00', '20'], [['00', '20']]) as [[{ samples: { x: number }[]; from: { x: number }; to: { x: number } }]];
  assert.deepEqual([way.samples[0]!.x, way.samples.at(-1)!.x], [way.from.x, way.to.x]);
});
