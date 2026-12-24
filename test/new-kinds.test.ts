import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint } from '../src/lint/lint.ts';
import { drawObject, slotsOf } from '../src/objects/index.ts';
import { parseSpec } from '../src/spec/load.ts';

/** Each kind with its detail, and the words it must draw. */
const KINDS: [string, object | undefined, string[]][] = [
  ['person', { badge: 'reviewer' }, ['reviewer']],
  ['document', { type: 'PDF' }, ['PDF']],
  ['browser', undefined, []],
  ['phone', undefined, []],
  ['queue', { label: 'jobs 4' }, ['jobs 4']],
  ['bucket', { name: 'assets' }, ['assets']],
  ['cloud', { region: 'eu-west' }, ['eu-west']],
  ['function', { lines: ['resize()', '128 MB', '41 ms'] }, ['λ resize()', '128 MB', '41 ms']],
  ['agent', undefined, []],
  ['mail', { count: '1' }, ['1']],
  ['lock', { label: 'tls' }, ['tls']],
  ['parcel', { label: '#482' }, ['#482']],
];
const node = ([kind, detail]: (typeof KINDS)[number]): any => ({ id: kind, kind, title: kind, lines: [], ...(detail && { detail }) });
const figure = (nodes: any[]) => ({
  meta: { id: 'n', title: 't', alt: 'a', themes: ['light', 'dusk', 'mono'] }, nodes, edges: [],
  layout: {
    wide: Object.fromEntries(nodes.map((n, i) => [n.id, { col: i % 4, row: Math.floor(i / 4) }])),
    narrow: { at: Object.fromEntries(nodes.map((n, row) => [n.id, { col: 0, row }])) },
  },
});

test('the new kinds pass every gate in every theme', () => assert.deepEqual(lint(parseSpec(figure(KINDS.map(node)))), []));
test('each new kind draws its detail and has exactly one moving part', () => {
  for (const entry of KINDS) {
    const svg = drawObject(parseSpec(figure([node(entry)])).nodes[0]!);
    for (const word of entry[2]) assert.ok(svg.includes(`>${word}</text>`), `${entry[0]}: ${word}`);
    assert.equal(svg.match(/class="act"/g)?.length, 1, entry[0]);
  }
});
test('long text in a new kind fails', () => {
  for (const entry of KINDS.filter(k => k[2].length)) {
    const long = 'W'.repeat(30);
    const n = node(entry);
    n.detail = Object.fromEntries(Object.keys(n.detail).map(k => [k, k === 'lines' ? [long] : long]));
    assert.throws(() => slotsOf(n) && drawObject(n), { message: /too wide/ }, entry[0]);
  }
});
