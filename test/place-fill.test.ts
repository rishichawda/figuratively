import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { figureOf, placing } from '../src/lint/lint.ts';
import { placeDraft, PlacingError } from '../src/place/place.ts';
import { parseDraft, parseSpec } from '../src/spec/load.ts';
import type { Grid } from '../src/spec/types.ts';
import { spec as lab } from './helpers.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const names = ['../examples/', './specs/'].flatMap(folder =>
  readdirSync(new URL(folder, import.meta.url)).filter(f => f.endsWith('.json')).map(f => folder + f));
const unplaced = (name: string) => read(`./specs/unplaced/${name}.json`);

/** The rows and columns of these ids keep their order, and what shared one still does. */
const sameOrder = (before: Grid, after: Grid, ids: string[]) => {
  for (const a of ids) for (const b of ids) for (const axis of ['col', 'row'] as const)
    assert.equal(Math.sign(after[a]![axis] - after[b]![axis]), Math.sign(before[a]![axis] - before[b]![axis]), `${a} and ${b}, ${axis}`);
};

for (const name of names)
  test(`any one object of ${name} finds a place beside the others`, () => {
    const whole = parseSpec(read(name));
    for (const { id } of whole.nodes) {
      const draft = read(name);
      delete draft.layout.wide[id];
      const placed = placeDraft(parseDraft(draft));
      assert.ok(placed, id);
      assert.equal(placed.count, 1);
      assert.deepEqual(placing(placed.spec, 'wide'), [], id);
      sameOrder(whole.layout.wide, placed.spec.layout.wide, whole.nodes.map(n => n.id).filter(n => n !== id));
      assert.deepEqual(placed.spec.layout.narrow, whole.layout.narrow);
    }
  });
for (const name of names)
  test(`${name} is placed again without its positions`, () => {
    const draft = read(name);
    const { stacks } = draft.layout.narrow;
    draft.layout = stacks ? { narrow: { stacks } } : undefined;
    const placed = placeDraft(parseDraft(JSON.parse(JSON.stringify(draft))))!;
    assert.equal(placed.count, draft.nodes.length);
    assert.equal(placed.crossings, 0);
    assert.deepEqual([...placing(placed.spec, 'wide'), ...placing(placed.spec, 'narrow')], []);
  });
test('three objects at once find a place', () => {
  const draft = lab();
  for (const id of ['client', 'redis', 'app2']) delete draft.layout.wide[id];
  const placed = placeDraft(parseDraft(draft))!;
  assert.equal(placed.count, 3);
  assert.deepEqual(placing(placed.spec, 'wide'), []);
  sameOrder(lab().layout.wide, placed.spec.layout.wide, ['lb', 'app1', 'app3', 'postgres']);
});
test('a missing phone position is filled in and the wide figure stays', () => {
  const draft = lab();
  delete draft.layout.narrow.at.redis;
  const placed = placeDraft(parseDraft(draft))!;
  assert.equal(placed.count, 1);
  assert.deepEqual(placed.spec.layout.wide, lab().layout.wide);
  assert.deepEqual(placing(placed.spec, 'narrow'), []);
  sameOrder(lab().layout.narrow.at, placed.spec.layout.narrow!.at, ['client', 'lb', 'apps', 'postgres']);
  assert.deepEqual(placed.spec.layout.narrow!.stacks, lab().layout.narrow.stacks);
});
test('a corner between two objects that stay is kept, and decided anew without any position', () => {
  const draft = read('../examples/payment-retry.json');
  const turned = draft.edges.filter((e: any) => e.turn);
  assert.ok(turned.length, 'the example has a corner');
  const [{ from, to, turn }] = turned;
  const other = draft.nodes.find((n: any) => n.id !== from && n.id !== to).id;
  delete draft.layout.wide[other];
  const kept = placeDraft(parseDraft(draft))!.spec.edges.find(e => e.from === from && e.to === to)!;
  assert.equal(kept.turn, turn);

  const loan = unplaced('library-loan');
  loan.edges[0].turn = 'across-down';
  assert.equal(placeDraft(parseDraft(loan))!.spec.edges[0]!.turn, undefined);
});
test('a spec with every position has nothing to place', () => assert.equal(placeDraft(parseDraft(lab())), undefined));
test('a spec without a phone figure gets one', () => {
  const draft = read('../examples/news-tip.json');
  const { wide } = draft.layout;
  draft.layout = { wide };
  const placed = placeDraft(parseDraft(draft))!;
  assert.equal(placed.count, draft.nodes.length);
  assert.deepEqual(placed.spec.layout.wide, wide);
  assert.deepEqual(placing(placed.spec, 'narrow'), []);
});
test('a figure too wide for its column is placed all the same', () => {
  const desk = unplaced('support-desk');
  desk.meta.column = 720;
  const placed = placeDraft(parseDraft(desk))!;
  assert.equal(placed.count, 12);
  assert.deepEqual(placing(placed.spec, 'wide'), []);
});
test('an object the phone figure cannot hold is named, whatever is placed', () => {
  const title = 'A reader whose name goes on for longer than a phone is wide';
  const loan = unplaced('library-loan');
  loan.nodes[0].title = title;
  const fault = { name: 'PlacingError', message: /^the phone figure cannot hold "reader": .*"reader" is \d+ px wide; shorten its text$/ };
  assert.throws(() => placeDraft(parseDraft(loan)), fault);
  loan.layout = placeDraft(parseDraft(unplaced('library-loan')))!.spec.layout;
  delete loan.layout.narrow.at.reader;
  assert.throws(() => placeDraft(parseDraft(loan)), fault);
});
test('a phone figure that cannot be says why', () => {
  const ids = Array.from({ length: 7 }, (_, i) => `n${i}`);
  const draft = {
    meta: { id: 'knot', title: 'Knot', alt: 'Everything joined to everything.', themes: ['light'] },
    nodes: ids.map(id => ({ id, kind: 'browser', title: id, lines: [] })),
    edges: ids.flatMap((from, i) => ids.slice(i + 1).map(to => ({ from, to, label: 'a label', line: 'arrow' }))),
  };
  assert.throws(() => placeDraft(parseDraft(draft)), { name: 'PlacingError', message: /^no placement found for the phone figure \(edge n\d->n\d would .*\); draw fewer connections or objects, or split the figure$/ });
});
test('groups an object needs too much room in are named', () => {
  const loan = unplaced('library-loan');
  loan.nodes[0].title = 'A reader with quite a long name';
  loan.groups = [{ id: 'in', title: 'In', members: ['reader', 'desk'] }];
  assert.throws(() => placeDraft(parseDraft(loan)), { name: 'PlacingError', message: 'the phone figure cannot hold "reader" inside "in"; shorten its text, or take a group away' });
});
test('an object without a free spot is named, and so is the way out', () => {
  // everything between a and b is taken, and c hangs on both of them and on all the rest
  const ids = ['a', 'b', 'd', 'e', 'f', 'g', 'h', 'i', 'k'];
  const all = [...ids, 'c'];
  const draft = {
    meta: { id: 'full', title: 'Full', alt: 'A grid of objects that one more is tied to.', themes: ['light'] },
    nodes: all.map(id => ({ id, kind: 'browser', title: id, lines: [] })),
    edges: ids.map(id => ({ from: 'c', to: id, label: 'a label', line: 'arrow', show: 'wide' })),
    layout: { wide: Object.fromEntries(ids.map((id, i) => [id, { col: i % 3, row: Math.floor(i / 3) }])) },
  };
  assert.throws(() => placeDraft(parseDraft(draft)), { name: 'PlacingError', message: 'no free place for "c" beside the others; move one of them, or delete "layout" to place everything anew' });
});
test('without any placement the blocked connections are named', () => {
  const ids = Array.from({ length: 9 }, (_, i) => `n${i}`);
  const draft = {
    meta: { id: 'knot', title: 'Knot', alt: 'Everything joined to everything.', themes: ['light'] },
    nodes: ids.map(id => ({ id, kind: 'browser', title: id, lines: [] })),
    edges: ids.flatMap((from, i) => ids.slice(i + 1).map(to => ({ from, to, label: 'a label', line: 'arrow', show: 'wide' }))),
    layout: { narrow: { at: Object.fromEntries(ids.map((id, row) => [id, { col: 0, row }])) } },
  };
  assert.throws(() => placeDraft(parseDraft(draft)), { name: 'PlacingError', message: /^no placement found: these connections stay blocked: ("n\d" to "n\d"(, )?)+; draw fewer connections or objects, or split the figure$/ });
});
test('an object counts when either figure lacked its position', () => {
  const draft = read('../examples/news-tip.json');
  delete draft.layout.wide.web;
  delete draft.layout.narrow.at.web;
  delete draft.layout.narrow.at.app;
  assert.equal(placeDraft(parseDraft(draft))!.count, 2);
});
test('a connection the kept objects already block is named, not the new object', () => {
  const at = { a: { col: 0, row: 0 }, b: { col: 1, row: 0 }, c: { col: 2, row: 0 } };
  const draft = {
    meta: { id: 'row', title: 'Row', alt: 'A row.', themes: ['light'] },
    nodes: ['a', 'b', 'c', 'd'].map(id => ({ id, kind: 'browser', title: id, lines: [] })),
    edges: [['a', 'b'], ['b', 'c'], ['a', 'c'], ['c', 'd']].map(([from, to]) => ({ from, to, label: 'goes to', line: 'arrow' })),
    layout: { wide: at },
  };
  assert.throws(() => placeDraft(parseDraft(draft)), { name: 'PlacingError', message: /^the positions there are do not work: edge a->c would run through "b"/ });
});

/** Thirty objects in a chain; with `far`, some are also joined to the one seven further on. */
const thirty = (far: boolean, layout?: object) => {
  const ids = Array.from({ length: 30 }, (_, i) => `n${i}`);
  const pairs = [...ids.slice(1).map((id, i) => [ids[i]!, id]), ...(far ? ids.filter((_, i) => i % 5 === 0 && i + 7 < 30).map(id => [id, ids[ids.indexOf(id) + 7]!]) : [])];
  return parseDraft({
    meta: { id: 'thirty', title: 'Thirty', alt: 'Thirty steps.', themes: ['light'] },
    nodes: ids.map(id => ({ id, kind: 'icon', title: id, lines: [], detail: { name: 'package' } })),
    edges: pairs.map(([from, to]) => ({ from, to, label: 'goes to', line: 'arrow' })),
    ...(layout ? { layout } : {}),
  });
};
test('thirty objects with far connections are placed', { timeout: 120_000 }, () => {
  assert.deepEqual(placing(placeDraft(thirty(true))!.spec, 'wide'), []);
});
test('few positions out of thirty do not make the figure wider', { timeout: 120_000 }, () => {
  const width = (layout?: object) => figureOf(placeDraft(thirty(false, layout))!.spec).layout.width;
  const free = width();
  assert.equal(width({ wide: { n4: { col: 2, row: 1 } } }), free);
  assert.equal(width({ wide: { n0: { col: 0, row: 0 }, n1: { col: 1, row: 0 } } }), free);
});
for (const name of ['plant-watering', 'newsletter', 'question-desk'])
  test(`${name} is no wider than its column`, () => {
    const draft = unplaced(name);
    draft.meta.column = 720;
    assert.ok(figureOf(placeDraft(parseDraft(draft))!.spec).layout.width <= 720);
  });
