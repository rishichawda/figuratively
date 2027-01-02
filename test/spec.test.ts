import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadSpec, parseDraft, parseSpec } from '../src/spec/load.ts';
import { generateSchema } from '../scripts/gen-schema.ts';
import { example, spec } from './helpers.ts';

const figure = (node: object) => ({
  meta: { id: 'f', title: 't', alt: 'a', themes: ['light'] }, nodes: [{ id: 'x', title: 'X', lines: [], ...node }], edges: [],
});

test('the example loads', () => assert.equal(loadSpec(fileURLToPath(example)).nodes.length, 7));
const bad: [string, (s: any) => void, RegExp][] = [
  ['unknown edge end', s => (s.edges[0].to = 'nope'), /edge client->nope: unknown id "nope"/],
  ['duplicate id', s => (s.nodes[1].id = 'client'), /duplicate id "client"/],
  ['node in two groups', s => s.groups[1].members.push('app1'), /"app1" is in two groups/],
  ['group contains itself', s => s.groups[0].members.push('network'), /group cycle/],
  ['node without position', s => delete s.layout.wide.lb, /no position for "lb"/],
  ['two nodes in one cell', s => (s.layout.wide.app2 = { col: 2, row: 0 }), /"app1" and "app2" share a cell/],
  ['extra property', s => (s.groups[0].width = 10), /width/],
  ['unknown kind', s => (s.nodes[0].kind = 'blob'), /node "client": there is no object "blob"\./],
  ['unknown group member', s => s.groups[0].members.push('ghost'), /group "replicas": unknown id "ghost"/],
  ['an id that could leave the folder', s => (s.meta.id = '../x'), /meta\/id/],
  ['an id with spaces', s => (s.nodes[0].id = 'a b'), /node "a b".*\/id/],
  ['the same edge twice', s => s.edges.push({ ...s.edges[0] }), /edge client->lb appears twice/],
];
for (const [name, mutate, message] of bad)
  test(name, () => { const s = spec(); mutate(s); assert.throws(() => parseSpec(s), { name: 'SpecError', message }); });
test('messages lead from the old form to the new one', () => {
  for (const [node, message] of [
    [{ kind: 'shopping-cart' }, 'node "x": there is no object "shopping-cart". Close: cart, '],
    [{ kind: 'icon', detail: { name: 'truck' } }, 'node "x": there is no object "icon". Write the name as the kind: "truck"'],
    [{ kind: 'icon', detail: { name: 'shopping-cart' } }, 'node "x": there is no object "icon". Write the name as the kind: "cart"'],
    [{ kind: 'database', detail: { table: 'users' } }, 'node "x": "detail" is a list of 1 to 3 texts, such as ["users"]'],
    [{ kind: 'switch', detail: { ports: ['a1', 'a2'] } }, 'node "x": "detail" is a list of 1 to 3 texts, such as ["a1", "a2"]'],
    [{ kind: 'agent', detail: {} }, 'node "x": "detail" is a list of 1 to 3 texts'],
    [{ kind: 'qzxv' }, 'node "x": there is no object "qzxv". Search them at https://icons.figuratively.dev'],
    [{ kind: 'constructor' }, 'node "x": there is no object "constructor".'],
  ] as const) assert.throws(() => parseDraft(figure(node)), (e: Error) => { assert.equal(e.name, 'SpecError'); assert.ok(e.message.startsWith(message), e.message); return true; });
});
test('a detail of no texts, or of four, is refused', () => {
  for (const detail of [[], ['a', 'b', 'c', 'd']]) assert.throws(() => parseDraft(figure({ kind: 'truck', detail })), { name: 'SpecError', message: /node "x": \/detail must NOT have/ });
});
test('a missing file and broken JSON are spec errors', () => {
  assert.throws(() => loadSpec('nope.json'), { name: 'SpecError', message: /nope\.json/ });
  assert.throws(() => loadSpec(fileURLToPath(import.meta.url)), { name: 'SpecError', message: /not valid JSON/ });
});
test('committed schema matches the types', () => assert.equal(generateSchema(), readFileSync(new URL('../schema/figure.schema.json', import.meta.url), 'utf8')));
test('a column too narrow for the 320 px figure is refused', () => {
  for (const column of [-1, 0, 319]) assert.throws(() => parseSpec({ ...spec(), meta: { ...spec().meta, column } }), { name: 'SpecError', message: /\/meta\/column must be >= 320/ });
  assert.equal(parseSpec({ ...spec(), meta: { ...spec().meta, column: 320 } }).meta.column, 320);
});
