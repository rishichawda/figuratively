import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { placing } from '../src/lint/lint.ts';
import { toGrid, type Cells } from '../src/place/grid.ts';
import { withPlaces } from '../src/place/judge.ts';
import { searchNarrow, withNarrow } from '../src/place/narrow.ts';
import { parseDraft } from '../src/spec/load.ts';
import type { Draft } from '../src/spec/types.ts';
import { spec as lab } from './helpers.ts';

const folder = new URL('./specs/unplaced/', import.meta.url);
const read = (file: string) => parseDraft(JSON.parse(readFileSync(new URL(file, folder), 'utf8')));
/** The ids from top to bottom, once the phone figure passes every gate that placement decides. */
const placed = (draft: Draft): string[] => {
  const cells = searchNarrow(draft);
  assert.ok(cells);
  assert.deepEqual(searchNarrow(draft), cells);
  assert.ok([...cells.values()].every(c => c.col === 0));
  const spec = withPlaces(draft, ...wideOf(draft));
  assert.deepEqual(placing({ ...spec, layout: { ...spec.layout, narrow: { ...draft.layout?.narrow, at: toGrid(cells) } } }, 'narrow'), []);
  return [...cells].sort((a, b) => a[1].row - b[1].row).map(([id]) => id);
};
/** The narrow figure does not look at the wide one, so any grid will do. */
const wideOf = (draft: Draft): [Cells, Map<string, never>] => [new Map(draft.nodes.map((n, col) => [n.id, { col, row: 0 }])), new Map<string, never>()];

const starts: Record<string, string[]> = { 'library-loan.json': ['reader'], 'two-roads.json': ['web', 'phone'] };
for (const file of readdirSync(folder))
  test(`${file} gets a phone figure of one column, the same one every time`, () => {
    const order = placed(read(file));
    if (starts[file]) assert.ok(starts[file].includes(order[0]!), order[0]);
  });
test('the members of a group follow one another', () => {
  const draft = read('newsletter.json');
  const order = placed(draft);
  for (const { members } of draft.groups!) {
    const at = members.map(id => order.indexOf(id)).sort((a, b) => a - b);
    assert.equal(at.at(-1)! - at[0]!, members.length - 1, members.join());
  }
});
test('a group inside a group stays together too', () => {
  const draft = read('newsletter.json');
  const order = placed({ ...draft, groups: [...draft.groups!, { id: 'all', title: 'All', members: ['office', 'service'] }] });
  assert.equal(order.indexOf('inbox') === 0 || order.indexOf('inbox') === order.length - 1, true, order.join());
});
test('stacks are kept and placed as one object', () => {
  const s = lab();
  delete s.layout.narrow.at;
  assert.deepEqual(placed(parseDraft(s)).toSorted(), ['apps', 'client', 'lb', 'postgres', 'redis']);
});
test('one object alone is placed', () => {
  const draft = read('library-loan.json');
  assert.deepEqual(placed({ ...draft, nodes: [draft.nodes[0]!], edges: [] }), ['reader']);
});
test('a figure few orders can be drawn for is placed, from its start', () => {
  const draft = parseDraft(JSON.parse(readFileSync(new URL('./specs/unplaced/question-desk.json', import.meta.url), 'utf8')));
  const cells = searchNarrow(draft);
  assert.ok(cells, 'nothing found');
  assert.deepEqual(placing(withNarrow(draft, cells), 'narrow'), []);
  // the sources are only looked up, so nobody starts there
  const [first] = [...cells].sort(([, a], [, b]) => a.row - b.row).map(([id]) => id);
  assert.ok(['chat', 'mail', 'phone'].includes(first!), first);
});
