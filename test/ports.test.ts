import { test } from 'node:test';
import assert from 'node:assert/strict';
import { names } from '../src/assets.ts';
import { layout } from '../src/layout/layout.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { outlineOf } from '../src/objects/outline.ts';
import { placeDraft } from '../src/place/place.ts';
import { attach, endOf, type Side } from '../src/route/ports.ts';
import { parseDraft, parseSpec } from '../src/spec/load.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };

const meta = { id: 'p', title: 't', alt: 'a', themes: ['light'] };
const object = (id: string, kind: string) => ({ id, kind, title: id.toUpperCase(), lines: [] as string[] });
/** Objects in the cells given, one of each kind, named like it. */
const figure = (cells: Record<string, [col: number, row: number]>, edges: [string, string][] = [], more: object = {}) => {
  const grid = Object.fromEntries(Object.entries(cells).map(([kind, [col, row]]) => [kind, { col, row }]));
  return parseSpec({ meta, nodes: Object.keys(cells).map(kind => object(kind, kind)), edges: edges.map(([from, to]) => ({ from, to, label: 'next', line: 'arrow' })), layout: { wide: grid }, ...more });
};

test('a cable to any object ends where its drawing begins at that height', () => {
  for (const kind of names()) {
    const l = layout(figure({ [kind]: [0, 0] }));
    const { art } = l.nodes.get(kind)!;
    const { box: [, , w, h], ...sides } = outlineOf(kind);
    assert.deepEqual([art.w, art.h], [w, h], kind);
    for (const side of ['left', 'right', 'top'] as const) for (const [fraction, place] of [[0.2, 4], [1 / 3, 9], [0.5, 16], [0.8, 28]] as const) {
      const end = endOf(l, kind, side, fraction);
      const inside = { left: end.x - art.x, right: art.x + art.w - end.x, top: end.y - art.y }[side];
      assert.ok(Math.abs(inside - sides[side][place]!) < 0.01, `${kind} ${side} at ${fraction}: ${inside} and ${sides[side][place]}`);
    }
  }
});
test('a cable from below an object still clears its labels', () => {
  const l = layout(figure({ candle: [0, 0] }));
  const { box } = l.nodes.get('candle')!;
  assert.ok(Math.abs(endOf(l, 'candle', 'bottom').y - box.y - box.h - tokens.space.labelGap) < 0.01);
});
test('a cable to a stack ends at the copy that is there', () => {
  const nodes = ['a', 'b', 'c'].map(id => object(id, 'candle'));
  const at = Object.fromEntries(['a', 'b', 'c'].map((id, row) => [id, { col: 0, row }]));
  const { layout: l } = figureOf(parseSpec({ meta, nodes, edges: [], layout: { wide: at, narrow: { stacks: [{ id: 's', members: ['a', 'b', 'c'], title: 'S', lines: [] }], at: { s: { col: 0, row: 0 } } } } }), 'light', 'narrow');
  const { art } = l.nodes.get('s')!;
  const { left, right, box: [, , w, h] } = outlineOf('candle');
  const { stackStep } = tokens.space;
  // the front copy is the one furthest left, the last copy the one furthest right
  assert.ok(Math.abs(endOf(l, 's', 'left', (0.5 * h) / art.h).x - art.x - left[16]!) < 0.01);
  assert.ok(Math.abs(art.x + 2 * stackStep + w - right[16]! - endOf(l, 's', 'right', (0.5 * h + 2 * stackStep) / art.h).x) < 0.01);
});
test('thin drawings in one column are joined from top to bottom', () => {
  const l = layout(figure({ call: [0, 0], banana: [0, 1] }));
  const { fromSide, toSide } = attach(l, 'call', 'banana');
  assert.deepEqual([fromSide, toSide] satisfies Side[], ['bottom', 'top']);
});
test('eight thin objects get a figure for both widths with no finding', () => {
  const kinds = ['golf', 'call', 'banana', 'candle', 'guitar', 'broom', 'badminton', 'flute'];
  const edges = kinds.slice(1).map((to, i) => ({ from: kinds[i], to, label: 'next' }));
  for (const line of ['cable', 'arrow'])
    assert.deepEqual(lint(placeDraft(parseDraft({ meta, nodes: kinds.map(kind => object(kind, kind)), edges: edges.map(e => ({ ...e, line })) }))!.spec), [], line);
});
test('two opposite arrows between thin drawings each end at the drawing at their own height', () => {
  const { layout: l, cables } = figureOf(figure({ candle: [0, 0], golf: [1, 0] }, [['candle', 'golf'], ['golf', 'candle']]));
  const ends = cables.map(c => [[c.from, c.fromSide], [c.to, c.toSide]] as const);
  for (const [i, [from, to]] of [['candle', 'golf'], ['golf', 'candle']].entries())
    for (const [id, [p, side], into] of [[from!, ends[i]![0], false], [to!, ends[i]![1], true]] as const) {
      const { art } = l.nodes.get(id)!;
      const own = endOf(l, id, side, (p.y - art.y) / art.h, into);
      assert.ok(Math.hypot(own.x - p.x, own.y - p.y) < 0.01, `${id} ${side}`);
    }
  const x = (id: string) => ends.flat().filter(([p]) => Math.abs(p.x - l.nodes.get(id)!.art.x - l.nodes.get(id)!.art.w / 2) < l.nodes.get(id)!.art.w).map(([p]) => p.x);
  assert.notEqual(x('golf')[0], x('golf')[1], 'the golf club is not as wide at both heights');
});
test('opposite arrows keep the free run that a single one has, whatever they join', () => {
  const short: string[] = [];
  for (const kind of names()) {
    if (kind === 'server') continue;
    for (const cell of [[1, 0], [0, 1]] as [number, number][]) {
      const { cables } = figureOf(figure({ server: [0, 0], [kind]: cell }, [['server', kind], [kind, 'server']]));
      const run = (c: (typeof cables)[number]) => Math.abs(cell[0] ? c.to.x - c.from.x : c.to.y - c.from.y);
      for (const c of cables) if (run(c) < tokens.space.minCableRun - 0.01) short.push(`${c.id}: ${run(c).toFixed(1)} px`);
    }
  }
  assert.deepEqual(short, []);
});
