import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureOf } from '../src/lint/lint.ts';
import { parseSpec } from '../src/spec/load.ts';

const cells = (ids: string[], across: boolean) => Object.fromEntries(ids.map((id, i) => [id, across ? { col: i, row: 0 } : { col: 0, row: i }]));
const column = (ids: string[], edges: [string, string][], groups: object[] = []) => parseSpec({
  meta: { id: 'column', title: 'Column', alt: 'Objects in one column.', themes: ['light'] },
  nodes: ids.map(id => ({ id, kind: 'browser', title: id.toUpperCase(), lines: [] })),
  edges: edges.map(([from, to]) => ({ from, to, label: 'x' })),
  groups,
  layout: { wide: cells(ids, true), narrow: { at: cells(ids, false) } },
});

test('a connection that goes round does not push the next one off centre', () => {
  const spec = column(['a', 'b', 'c', 'd', 'e'], [['g', 'c'], ['g', 'd'], ['g', 'e']], [{ id: 'g', title: 'group', members: ['a', 'b'] }]);
  const [next, ...round] = figureOf(spec, 'light', 'narrow').cables;
  assert.ok(round.every(c => c.fromSide === c.toSide), 'the others go round');
  assert.equal(next!.from.x, next!.to.x);
});
test('two connections that go round and meet at one object take a side each', () => {
  const spec = column(['a', 'b', 'c', 'd'], [['a', 'b'], ['b', 'c'], ['c', 'a'], ['a', 'd']]);
  const cables = figureOf(spec, 'light', 'narrow').cables;
  const [back, out] = [cables[2]!, cables[3]!];
  assert.deepEqual([back.fromSide, back.toSide], ['right', 'right']);
  assert.deepEqual([out.fromSide, out.toSide], ['left', 'left']);
});
