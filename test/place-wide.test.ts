import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figureOf, placing } from '../src/lint/lint.ts';
import { graphOf } from '../src/place/graph.ts';
import { decay, random, tidy, toGrid } from '../src/place/grid.ts';
import { judge, withPlaces, type Verdict } from '../src/place/judge.ts';
import { searchWide } from '../src/place/wide.ts';
import { parseDraft } from '../src/spec/load.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`./specs/unplaced/${name}.json`, import.meta.url), 'utf8'));
const unplaced = (name: string) => parseDraft(read(name));
const placedBy = (spec: ReturnType<typeof unplaced>, { cells, turns }: Verdict) => withPlaces(spec, cells, turns);
/** Places a diagram and checks it as `lint` would. */
const passes = (json: object, column?: number): Verdict => {
  const spec = parseDraft(json);
  const { best } = searchWide(spec, column);
  assert.ok(best);
  assert.deepEqual(placing(placedBy(spec, best), 'wide'), []);
  return best;
};
const icon = (id: string) => ({ id, kind: 'icon', title: id, lines: [], detail: { name: 'package' } });
const figure = (nodes: object[], edges: [string, string][], more = {}) => ({
  meta: { id: 'made', title: 'Made', alt: 'Objects made for a test.', themes: ['light'] },
  nodes, edges: edges.map(([from, to]) => ({ from, to, label: 'goes to', line: 'arrow' })), ...more,
});

const most = { 'library-loan': 0, 'plant-watering': 0, 'two-roads': 0, newsletter: 0, 'bike-repair': 0, passport: 0, 'support-desk': 8 };
for (const [name, crossed] of Object.entries(most))
  test(`${name} is placed, the same way every time`, () => {
    const best = passes(read(name));
    assert.ok(best.crossings <= crossed, `${best.crossings} crossings`);
    assert.deepEqual(searchWide(unplaced(name)).best, best);
  });
// written down from a run, so that every system has to find the same ones
const exact = {
  'plant-watering': 'soil 0,0; check 1,0; water 1,1; wait 1,2',
  newsletter: 'draft 0,0; edit 0,1; list 1,0; send 1,1; stats 1,2; inbox 2,1',
};
for (const [name, cells] of Object.entries(exact))
  test(`${name} is placed the same way on every machine`, () =>
    assert.equal([...searchWide(unplaced(name)).best!.cells].map(([id, c]) => `${id} ${c.col},${c.row}`).join('; '), cells));
test('a column is kept where that is possible', () => {
  for (const name of Object.keys(most).filter(n => n !== 'support-desk')) {
    const spec = unplaced(name);
    const { width } = figureOf(placedBy(spec, searchWide(spec, 720).best!)).layout;
    assert.ok(width <= 720, `${name}: ${width}`);
  }
  assert.equal(searchWide(unplaced('support-desk'), 720).best, undefined);
});
test('the main path never goes left or up', () => {
  const spec = unplaced('library-loan');
  const { cells } = searchWide(spec).best!;
  const { main } = graphOf(spec);
  assert.deepEqual(main.slice(0, 3), ['reader', 'desk', 'loan']);
  main.slice(1).forEach((id, i) => {
    const [a, b] = [cells.get(main[i]!)!, cells.get(id)!];
    assert.ok(b.col >= a.col && b.row >= a.row, `${main[i]} to ${id}`);
  });
});
test('one object, and two that nothing joins, are placed', () => {
  assert.deepEqual([...passes(figure([icon('a')], [])).cells], [['a', { col: 0, row: 0 }]]);
  assert.equal(passes(figure([icon('a'), icon('b')], [])).cells.size, 2);
});
test('an object nothing leads to is placed with the others', () => {
  const loan = read('library-loan');
  assert.equal(passes({ ...loan, nodes: [...loan.nodes, icon('alone')] }).cells.size, 6);
});
test('connections to a group, and a group inside a group, are placed', () => {
  const letter = read('newsletter');
  const [from] = letter.nodes.map((n: any) => n.id).filter((id: string) => !letter.groups.some((g: any) => g.members.includes(id)));
  const joined = { ...letter, edges: [...letter.edges, { from, to: 'service', label: 'also', line: 'arrow' }] };
  passes(joined);
  passes({ ...letter, groups: [...letter.groups, { id: 'around', title: 'Around', members: ['service'] }] });
});
test('ids that mean something to JavaScript stay ids', () => {
  const cells = new Map(['constructor', '__proto__', '1'].map((id, col) => [id, { col, row: 0 }]));
  assert.deepEqual(Object.keys(toGrid(cells)).toSorted(), ['1', '__proto__', 'constructor']);
  passes(JSON.parse(JSON.stringify(figure([icon('constructor'), icon('__proto__'), icon('1')], [['constructor', '__proto__'], ['__proto__', '1']]))));
});
test('empty rows and columns close up', () => {
  assert.deepEqual([...tidy(new Map([['a', { col: 3, row: 5 }], ['b', { col: 7, row: 2 }]])).values()], [{ col: 0, row: 1 }, { col: 1, row: 0 }]);
});
test('the random numbers repeat and the curve is close to e^-x', () => {
  const [a, b] = [random(7), random(7)];
  const drawn = Array.from({ length: 1000 }, a);
  assert.deepEqual(drawn, Array.from({ length: 1000 }, b));
  assert.ok(drawn.every(x => x >= 0 && x < 1) && Math.abs(drawn.reduce((s, x) => s + x) / 1000 - 0.5) < 0.05);
  for (const x of [0, 0.1, 1, 3]) assert.ok(Math.abs(decay(x) - Math.exp(-x)) < 0.003, `${x}`);
  assert.equal(decay(5000), 0);
});
const chainOf = (count: number) => {
  const ids = Array.from({ length: count }, (_, i) => `step${i}`);
  return figure(ids.map(icon), ids.slice(1).map((id, i): [string, string] => [ids[i]!, id]));
};
test('a short chain is a row, not a tower', () => {
  for (const count of [3, 4])
    assert.deepEqual([...passes(chainOf(count)).cells.values()], Array.from({ length: count }, (_, col) => ({ col, row: 0 })));
});
test('a chain in a column uses its width', () => {
  for (const count of [3, 4, 5, 6]) assert.equal(new Set([...passes(chainOf(count), 720).cells.values()].map(c => c.col)).size, 2, `${count} objects`);
});
test('a figure in a column is no taller than it has to be', () => {
  const draft = unplaced('question-desk');
  const { height } = figureOf(placedBy(draft, searchWide(draft, 960).best!)).layout;
  assert.ok(height < 1400, `${height} px`);
});
test('a corner that cannot be drawn after all is the connection named', () => {
  const pairs: [string, string][] = [['b', 'd'], ['d', 'c'], ['b', 'c'], ['c', 'b'], ['a', 'b']];
  const spec = parseDraft(figure(['a', 'b', 'c', 'd'].map(id => ({ id, kind: 'browser', title: id, lines: [] })), pairs));
  const cells = new Map([['a', { col: 0, row: 0 }], ['b', { col: 0, row: 3 }], ['c', { col: 2, row: 0 }], ['d', { col: 1, row: 2 }]]);
  assert.deepEqual(judge(spec, cells, 0)!.blocked, ['c>b']);
});
