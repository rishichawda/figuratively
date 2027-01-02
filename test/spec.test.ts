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
    [{ kind: 'shopping-cart' }, 'node "x": there is no object "shopping-cart". Close: cart, cart-full, shopping-bag'],
    [{ kind: 'icon', detail: { name: 'truck' } }, 'node "x": there is no object "icon". Write "kind": "truck" and no "detail"'],
    [{ kind: 'icon', detail: { name: 'truck', role: 'app' } }, 'node "x": there is no object "icon". Write "kind": "truck", "role": "app" and no "detail"'],
    // only a name that is there is given as an order; what is merely close is a choice
    [{ kind: 'icon', detail: { name: 'shopping-cart', role: 'app' } }, 'node "x": there is no object "icon", and none named "shopping-cart". Close: cart, cart-full, shopping-bag. Write the one you mean as "kind", with "role": "app" and no "detail"'],
    [{ kind: 'icon', detail: { name: 'message-circle' } }, 'node "x": there is no object "icon", and none named "message-circle". Close: message-in-a-bottle. Write the one you mean as "kind", with no "detail"'],
    [{ kind: 'icon', detail: { name: 'droplets' } }, 'node "x": there is no object "icon", and none named "droplets". Search them at https://icons.figuratively.dev. Write the one you mean as "kind", with no "detail"'],
    [{ kind: 'icon' }, 'node "x": there is no object "icon". Search them at https://icons.figuratively.dev'],
    // the kind is right already, the rest is still the old form
    [{ kind: 'cart', detail: { name: 'shopping-cart', role: 'app' } }, 'node "x": "detail" is a list of texts that the object shows, so the name of an icon does not belong there. Write "role": "app" beside "kind" and no "detail"'],
    [{ kind: 'cart', detail: { name: 'shopping-cart' } }, 'node "x": "detail" is a list of 1 to 3 texts, such as ["shopping-cart"]. If "shopping-cart" was the name of an icon, leave "detail" out. "cart" stands for: '],
    [{ kind: 'database', detail: { table: 'users' } }, 'node "x": "detail" is a list of 1 to 3 texts, such as ["users"]. "database" stands for: stored records'],
    // four names of the first alphas mean something else now, so the message says what
    [{ kind: 'switch', detail: { ports: ['a1', 'a2'] } }, 'node "x": "detail" is a list of 1 to 3 texts, such as ["a1", "a2"]. "switch" stands for: the box that joins the cables of a network'],
    [{ kind: 'bucket', detail: { name: 'assets' } }, 'node "x": "detail" is a list of 1 to 3 texts, such as ["assets"]. If "assets" was the name of an icon, leave "detail" out. "bucket" stands for: an open container to carry water in'],
    [{ kind: 'agent', detail: {} }, 'node "x": "detail" is a list of 1 to 3 texts. "agent" stands for: '],
    [{ kind: 'qzxv' }, 'node "x": there is no object "qzxv". Search them at https://icons.figuratively.dev'],
    [{ kind: 'constructor' }, 'node "x": there is no object "constructor".'],
  ] as const) assert.throws(() => parseDraft(figure(node)), (e: Error) => {
    assert.equal(e.name, 'SpecError');
    if (message.endsWith(': ') || message.endsWith('".')) assert.ok(e.message.startsWith(message), e.message);
    else assert.equal(e.message, message);
    return true;
  });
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
