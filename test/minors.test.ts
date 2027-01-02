import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from '../src/index.ts';
import { layout } from '../src/layout/layout.ts';
import { route } from '../src/route/cable.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { example, spec } from './helpers.ts';

const chip = (id: string) => ({ id, kind: 'cache', title: id, lines: [], detail: ['a', '1'] });
const figure = (nodes: [string, number, number][], edges: [string, string][], groups: any[] = []) => parseSpec({
  meta: { id: 'f', title: 't', alt: 'a', themes: ['light'] },
  nodes: nodes.map(([id]) => chip(id)),
  edges: edges.map(([from, to]) => ({ from, to, label: 'x' })),
  groups,
  layout: { wide: Object.fromEntries(nodes.map(([id, col, row]) => [id, { col, row }])) },
});

test('edges that cannot be drawn say why', () => {
  const bad = (from: string, to: string) => () => { const s = spec(); s.edges.push({ from, to, label: 'x' }); parseSpec(s); };
  assert.throws(bad('lb', 'lb'), { message: /edge lb->lb: joins "lb" to itself/ });
  assert.throws(bad('replicas', 'app1'), { message: /"app1" is inside "replicas"/ });
  assert.throws(bad('app1', 'network'), { message: /"app1" is inside "network"/ });
});
test('layout entries must match nodes', () => {
  const missing = spec();
  missing.nodes[0].id = 'constructor';
  missing.edges[0].from = 'constructor';
  delete missing.layout.wide.client;
  assert.throws(() => parseSpec(missing), { message: /no position for "constructor"/ });
  for (const id of ['ghost', 'replicas']) {
    const s = spec();
    s.layout.wide[id] = { col: 9, row: 9 };
    assert.throws(() => parseSpec(s), { message: new RegExp(`layout: "${id}" is not a node`) });
  }
});
test('schema errors name the node and skip the noise', () => {
  const fail = (change: (s: any) => void) => { const s = spec(); change(s); try { parseSpec(s); } catch (e) { return (e as Error).message; } return ''; };
  assert.equal(fail(s => delete s.nodes[1].title), 'node "lb": must have required property \'title\'');
  assert.equal(fail(s => (s.nodes[1].size = 2)), 'node "lb": must NOT have additional properties "size"');
  assert.match(fail(s => (s.nodes[1].kind = 'nope')), /^node "lb": there is no object "nope"\. /);
});
test('an invisible character is named by code point', () => {
  const s = spec();
  s.nodes[1].title = 'a\u0085b';
  assert.throws(() => layout(parseSpec(s)), { message: /U\+0085/ });
});
test('empty rows take no more room than one', () => {
  const height = (row: number) => layout(figure([['a', 0, 0], ['b', 0, row]], [])).height;
  assert.equal(height(7), height(1));
  assert.equal(height(1e9), height(1));
});
test('a very long container title widens the grid', () => {
  const s = spec();
  s.groups[1].title = 'a very long network title '.repeat(16);
  const x = parseSpec(s);
  assert.doesNotThrow(() => route(x.edges, layout(x)));
});
test('a cable through an unrelated container fails', () => {
  const s = figure([['a', 0, 0], ['b', 1, -1], ['c', 1, 1], ['d', 2, 0]], [['a', 'd']], [{ id: 'g', title: 'g', members: ['b', 'c'] }]);
  assert.throws(() => route(s.edges, layout(s)), { name: 'SpacingError', message: /edge a->d .*container "g"/ });
});
test('opposite cables do not share a path', () => {
  const s = figure([['a', 0, 0], ['b', 1, 0]], [['a', 'b'], ['b', 'a']]);
  const [there, back] = route(s.edges, layout(s));
  assert.notEqual(there!.from.y, back!.to.y);
});
test('a cable on a wall that is not drawn gets a piece of wall', async () => {
  const count = async (container: string) => {
    const s = spec();
    s.groups[0].container = container;
    return ((await renderSvg(parseSpec(s), 'light')).match(/id="group-replicas\.port-\d+"/g) ?? []).length;
  };
  assert.deepEqual([await count('flat'), await count('brackets'), await count('well')], [2, 2, 0]);
});
test('an unwritable output is a message, not a stack', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'figure-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  writeFileSync(join(tmp, 'taken'), '');
  const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  const r = spawnSync(process.execPath, [cli, 'build', fileURLToPath(example), '--out', join(tmp, 'taken')], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /taken/);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});

test('the package can be used from code', () => {
  for (const name of ['loadSpec', 'parseSpec', 'lint', 'formatFindings', 'renderSvg', 'SpecError', 'SpacingError']) assert.equal(typeof (api as any)[name], 'function', name);
});