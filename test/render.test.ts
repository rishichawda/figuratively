import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderSvg } from '../src/render/svg.ts';
import { assertParsesAsXml, spec } from './helpers.ts';

const svg = () => renderSvg(spec(), 'light');

test('same input, same bytes', async () => assert.equal(await svg(), await svg()));
test('self-contained', async () => {
  const s = await svg();
  assert.doesNotMatch(s, /(href|src)="(?!#)|url\((?!#|data:)/);
  assert.match(s, /data:font\/woff2;base64,/);
  assert.match(s, /SIL Open Font License 1\.1/);
});
test('every element has its id', async () => {
  const s = await svg();
  for (const id of ['node-app1', 'edge-lb.app1', 'group-replicas', 'group-network']) assert.match(s, new RegExp(`id="${id}"`));
});
test('outer containers are drawn before what they hold', async () => {
  const s = await svg();
  const at = (id: string) => s.indexOf(`id="${id}"`);
  assert.ok(at('group-network') < at('group-replicas') && at('group-replicas') < at('edge-client.lb') && at('edge-client.lb') < at('node-client'));
});
test('each container style', async () => {
  const group = async (container: string) => {
    const x = spec();
    x.groups[0].container = container;
    const s = await renderSvg(x, 'light');
    return /<g id="group-replicas">.*?<\/g>/s.exec(s)![0];
  };
  assert.match(await group('well'), /<rect[^>]*filter="url\(#well-replicas\)"/);
  assert.doesNotMatch(/<rect[^>]*>/.exec(await group('flat'))![0], /filter|stroke/);
  assert.match(await group('brackets'), /<path/);
  assert.doesNotMatch(await group('brackets'), /<rect/);
  assert.match(await group('platform'), /filter="url\(#object-shadow\)"/);
});
test('hostile text stays well formed', async t => {
  const x = spec();
  x.meta.title = 'a ]]> <script>&"';
  x.nodes[0].title = '<b>&';
  x.edges[0].label = '"><script>';
  const s = await renderSvg(x, 'light');
  assert.doesNotMatch(s, /<script|<b>/);
  if (!(await assertParsesAsXml(s))) t.skip('no installed Chrome');
});
