import { readFileSync } from 'node:fs';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometry } from '../src/lint/geometry.ts';
import { figureOf, type Figure } from '../src/lint/lint.ts';
import type { Cable } from '../src/route/cable.ts';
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

const object = (id: string, kind = 'browser') => ({ id, kind, title: id.toUpperCase(), lines: [] });
const arrows = (nodes: object[], edges: object[], wide: object) => parseSpec({
  meta: { id: 'arrows', title: 'Arrows', alt: 'Arrows between objects.', themes: ['light'] },
  nodes, edges: edges.map(e => ({ label: 'x', line: 'arrow', ...e })), layout: { wide },
});
/** One arrow comes into the left side of `hub` and another leaves by it. */
const meeting = (corners = false) => arrows([object('a'), object('b'), object('hub')],
  [{ from: 'a', to: 'hub', ...(corners ? { turn: 'down-across' } : {}) }, { from: 'hub', to: 'b', ...(corners ? { turn: 'across-down' } : {}) }],
  { a: { col: 0, row: 0 }, b: { col: 0, row: corners ? 2 : 1 }, hub: { col: 1, row: corners ? 1 : 0 } });
/** How far down the side of `hub` the arrow in and the arrow out are. */
const parts = ({ cables, layout }: Figure) => {
  const { y, h } = layout.nodes.get('hub')!.art;
  return [cables[0]!.to.y, cables[1]!.from.y].map(at => ((at - y) / h).toFixed(2));
};
const pair = (a: string, b: string, upright: boolean) => arrows([object('a', a), object('b', b)], [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }], cells(['a', 'b'], !upright));

test('an arrow in and an arrow out on one side end a third and two thirds along', () => {
  const figure = figureOf(meeting());
  assert.deepEqual(parts(figure), ['0.33', '0.67']);
  assert.ok(Math.abs(figure.cables[0]!.from.y - figure.cables[0]!.to.y) < 0.01, 'the level arrow stays level');
});
test('corner arrows in and out on one side go apart too', () => {
  assert.deepEqual(parts(figureOf(meeting(true))), ['0.33', '0.67']);
});
test('opposite connections between objects of different size stay straight', () => {
  for (const [a, b] of [['terminal', 'agent'], ['database', 'parcel']])
    for (const upright of [false, true])
      for (const c of figureOf(pair(a!, b!, upright)).cables)
        assert.ok(Math.abs(upright ? c.from.x - c.to.x : c.from.y - c.to.y) < 0.01, `${a} ${b} ${upright}`);
});
test('a line that would hit something a third along stays in the middle', () => {
  const lined = (id: string, kind: string) => ({ ...object(id, kind), lines: ['a line'] });
  const { cables, layout } = figureOf(arrows([lined('a', 'terminal'), lined('b', 'database'), lined('c', 'person')], [{ from: 'c', to: 'b' }, { from: 'b', to: 'a', line: 'cable' }],
    { a: { col: 0, row: 2 }, b: { col: 2, row: 1 }, c: { col: 1, row: 2 } }));
  const { y, h } = layout.nodes.get('b')!.art;
  assert.equal(((cables[1]!.from.y - y) / h).toFixed(2), '0.50');
});

test('lines that go around do not start under the head of another', () => {
  const draft = JSON.parse(readFileSync(new URL('./specs/unplaced/question-desk.json', import.meta.url), 'utf8'));
  const at = ['mail', 'phone', 'chat', 'inbox', 'past', 'orders', 'manual', 'assistant', 'refund', 'colleague', 'model'];
  const spec = parseSpec({ ...draft, layout: { wide: Object.fromEntries(at.map((id, row) => [id, { col: row % 2, row }])), narrow: { at: Object.fromEntries(at.map((id, row) => [id, { col: 0, row }])) } } });
  const { cables } = figureOf(spec, 'light', 'narrow');
  const { half } = tokens.arrow;
  for (const { id, end } of cables)
    for (const other of cables) {
      const { from } = other;
      const under = from.x > end.x - half && from.x < end.x + end.w + half && from.y > end.y && from.y < end.y + end.h;
      assert.ok(other.id === id || !under, `${other.id} starts under the end of ${id}`);
    }
});

/** An arrow and another line that come into the same side of `hub`. */
const joining = (line: string) => arrows([object('a'), object('b'), object('hub')],
  [{ from: 'a', to: 'hub' }, { from: 'b', to: 'hub', line }], { a: { col: 0, row: 0 }, b: { col: 0, row: 1 }, hub: { col: 1, row: 0 } });
const overlap = ({ end: a }: Cable, { end: b }: Cable) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('two lines drawn differently do not end on one point', () => {
  for (const line of ['dashed', 'cable']) {
    const { cables: [a, b], layout } = figureOf(joining(line));
    assert.equal(a!.toSide, b!.toSide);
    assert.ok(!overlap(a!, b!), `the end of a ${line} line lies on the head of the arrow`);
    assert.ok(a!.to.y < b!.to.y, 'the upper line ends above');
    assert.ok(Math.abs(a!.from.y - a!.to.y) < 0.01, 'the level arrow stays level');
    assert.ok(b!.to.y < layout.nodes.get('hub')!.art.y + layout.nodes.get('hub')!.art.h);
  }
});
test('two lines drawn alike still share one head', () => {
  const { cables: [a, b] } = figureOf(joining('arrow'));
  assert.equal(a!.to.y, b!.to.y);
});
test('lines that go round and come into one side end apart when they are drawn differently', () => {
  const ids = ['hub', 'w', 'a', 'x', 'b', 'y', 'c'];
  const made = (last: string) => parseSpec({
    meta: { id: 'round', title: 'Round', alt: 'Three lines back to the top.', themes: ['light'] },
    nodes: ids.map(id => object(id)),
    edges: ['a', 'b', 'c'].map(from => ({ from, to: 'hub', label: 'x', line: from === 'c' ? last : 'arrow' })),
    layout: { wide: cells(ids, true), narrow: { at: cells(ids, false) } },
  });
  for (const last of ['arrow', 'dashed', 'cable']) {
    const { cables: [a, , c] } = figureOf(made(last), 'light', 'narrow');
    assert.equal(a!.toSide, c!.toSide, 'both come into one side');
    assert.equal(overlap(a!, c!), last === 'arrow', last);
  }
});
test('a head that lies on one drawn differently is a finding', () => {
  const f = figureOf(joining('dashed'));
  assert.deepEqual(geometry(f), []);
  f.cables[1]!.end = { ...f.cables[0]!.end };
  assert.deepEqual(geometry(f).map(x => x.message), ['edge-a.hub and edge-b.hub end at the same point with different heads, so one hides the other; move an object in the layout or set "turn" on one of them']);
  const alike = figureOf(joining('arrow'));
  assert.deepEqual(geometry(alike), []);
});
