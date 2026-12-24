import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint } from '../src/lint/lint.ts';
import { drawObject, nodeBox } from '../src/objects/index.ts';
import { parseSpec } from '../src/spec/load.ts';

const NODES: any[] = [
  { id: 'q', kind: 'question', title: 'Ask', lines: [], detail: { text: 'how fast?' } },
  { id: 'c', kind: 'checklist', title: 'Scope', lines: [], detail: { rows: ['goals', 'non-goals', 'limits'] } },
  { id: 't', kind: 'timer', title: 'Run', lines: [], detail: { value: '42 ms' } },
  { id: 'g', kind: 'chart', title: 'Explain', lines: [], detail: { label: 'p95' } },
  { id: 'i', kind: 'icon', title: 'Ship', lines: [], detail: { name: 'package', role: 'db' } },
];
const figure = (nodes = NODES) => ({
  meta: { id: 'c', title: 't', alt: 'a', themes: ['light', 'dusk', 'mono'] }, nodes, edges: [],
  layout: {
    wide: Object.fromEntries(nodes.map((n, col) => [n.id, { col, row: 0 }])),
    narrow: { at: Object.fromEntries(nodes.map((n, row) => [n.id, { col: 0, row }])) },
  },
});

test('concept figures pass every gate in every theme', () => assert.deepEqual(lint(parseSpec(figure())), []));
test('each object draws its detail', () => {
  for (const [i, words] of [['how fast?'], ['goals', 'limits'], ['42 ms'], ['p95']].entries())
    for (const w of words) assert.ok(drawObject(parseSpec(figure()).nodes[i]!).includes(`>${w}</text>`), w);
  assert.match(drawObject(parseSpec(figure()).nodes[4]!), /<svg[^>]*viewBox="0 0 24 24"/);
});
test('long detail text fails', () => {
  for (const n of [{ ...NODES[0], detail: { text: 'how very fast indeed?' } }, { ...NODES[2], detail: { value: '42000000000 ms' } }])
    assert.throws(() => drawObject(n), { message: /too wide/ });
});
test('an unknown icon fails, and names cannot leave the icon folder', () => {
  for (const name of ['no-such-icon', '../../package.json']) {
    const bad = { ...NODES[4], detail: { name } };
    assert.throws(() => drawObject(bad), { name: 'SpecError', message: /node "i".*icon/ });
  }
});
test('boxes have a size', () => assert.ok(NODES.every(n => nodeBox(n).h > 100)));
