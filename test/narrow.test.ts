import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureOf, lint } from '../src/lint/lint.ts';
import { typeGate } from '../src/lint/type.ts';
import { narrowSpec } from '../src/layout/narrow.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const lab = () => figureOf(parseSpec(spec()), 'light', 'narrow');

test('the lab has a narrow figure, 320 wide, with readable type', () => {
  const f = lab();
  assert.equal(f.layout.width, 320);
  assert.deepEqual(typeGate(f, 320), []);
  assert.deepEqual(lint(parseSpec(spec())), []);
});
test('replicas become one stack and repeated cables one cable', () => {
  const { spec: n, stacks } = narrowSpec(parseSpec(spec()));
  assert.deepEqual(n.nodes.map(x => x.id), ['client', 'lb', 'apps', 'redis', 'postgres']);
  assert.deepEqual([...stacks], ['apps']);
  assert.deepEqual(n.edges.map(e => `${e.from}>${e.to}`), ['client>lb', 'lb>apps', 'apps>redis', 'apps>postgres']);
  assert.deepEqual(n.groups!.map(g => [g.id, g.members]), [['network', ['lb', 'apps', 'redis', 'postgres']]]);
});
test('a cable that skips an object goes around it', () => {
  const f = lab();
  const cable = f.cables.find(c => c.id === 'edge-apps.postgres')!;
  const redis = f.layout.nodes.get('redis')!.box;
  assert.deepEqual([cable.fromSide, cable.toSide], ['right', 'right']);
  assert.match(cable.d, /Q/);
  assert.ok(Number(/V[\d.]+Q([\d.]+)/.exec(cable.d)![1]) > redis.x + redis.w);
});
test('the stack is drawn three deep with one set of text', async () => {
  const svg = await renderSvg(parseSpec(spec()), 'light', 'narrow');
  assert.match(svg, /width="320"/);
  assert.equal(svg.match(/fill="#F4FBF8"/g)!.length, 3);
  assert.equal(svg.match(/id="node-apps.detail-1"/g)!.length, 1);
});
test('a narrow layout must place everything', () => {
  const s = spec();
  delete s.layout.narrow.at.redis;
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /narrow.*no position for "redis"/ });
});
test('members of a stack need the same cables and kind', () => {
  const s = spec();
  s.edges.push({ from: 'app1', to: 'redis', label: 'x' });
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /stack "apps".*same cables/ });
  const k = spec();
  k.layout.narrow.stacks[0].members = ['app1', 'redis'];
  assert.throws(() => parseSpec(k), { name: 'SpecError', message: /stack "apps".*same kind/ });
});
test('no narrow layout and a too wide one are findings', () => {
  const none = spec();
  delete none.layout.narrow;
  assert.ok(lint(parseSpec(none)).some(f => f.gate === 'narrow' && /no narrow layout/.test(f.message)));
  const wide = spec();
  wide.layout.narrow.at.postgres = { col: 1, row: 3 };
  wide.layout.narrow.at.client = { col: 2, row: 0 };
  assert.ok(lint(parseSpec(wide)).some(f => f.gate === 'narrow'));
});
