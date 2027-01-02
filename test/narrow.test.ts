import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureOf, lint } from '../src/lint/lint.ts';
import { typeGate } from '../src/lint/type.ts';
import { groundOf } from '../src/layout/layout.ts';
import { narrowSpec } from '../src/layout/narrow.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { drawing } from '../src/assets.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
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
  const shape = / d="[^"]+"/.exec(drawing('service')!.drawing)![0];
  assert.equal(svg.split(shape).length - 1, 3);
  assert.equal(svg.match(/id="node-apps.detail-1"/g)!.length, 1);
});
test('each copy of a stack has a rim in the colour behind it', async () => {
  for (const theme of ['light', 'dusk'] as const) {
    const s = parseSpec(spec());
    const svg = await renderSvg(s, theme, 'narrow');
    const { layout, palette } = figureOf(s, theme, 'narrow');
    const ground = groundOf(layout, 'apps', palette);
    assert.equal(ground, tokens[theme].groupFill.default, 'the stack stands in the docker network');
    assert.match(svg, new RegExp(`<filter id="rim-apps"[^>]*>.*flood-color="${ground}"`));
    assert.equal(svg.match(/filter="url\(#rim-apps\)"/g)!.length, 3);
    // the one figure without a stack
    assert.doesNotMatch(await renderSvg(s, theme, 'wide'), /rim-/);
  }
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
test('a stack of things that are not nodes of one group, or named twice, is refused', () => {
  const refused = (change: (s: any) => void, message: RegExp) => {
    const s = spec();
    change(s);
    assert.throws(() => parseSpec(s), { name: 'SpecError', message });
  };
  refused(s => { s.layout.narrow.stacks[0].members = ['app1', 'replicas']; }, /stack "apps": its members must be nodes/);
  refused(s => { s.groups[0].members = ['app1', 'app2']; }, /stack "apps": its members must be in the same group/);
  refused(s => { s.layout.narrow.stacks[0].id = 'redis'; }, /duplicate id "redis"/);
  refused(s => { s.layout.narrow.stacks.push({ id: 'more', members: ['app1', 'app2'], title: 'More', lines: [] }); }, /"app1" is in two stacks/);
});
test('cables of a stack that show different labels are refused', () => {
  const s = spec();
  s.edges[1].show = true;
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /edges lb->apps of a stack show different labels/ });
});
test('a narrow figure of a spec without a narrow layout is refused', () => {
  const s = spec();
  delete s.layout.narrow;
  assert.throws(() => narrowSpec(parseSpec(s)), { name: 'SpecError', message: /no narrow layout/ });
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
test('stacked nodes that draw different details are refused, not shown as the first', () => {
  const s = spec();
  s.nodes.find((n: any) => n.id === 'app2').detail = ['PUT'];
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /stack "apps": its members must have the same detail/ });
});
test('stacked nodes with different roles are refused, not drawn in the hue of the first', () => {
  const s = spec();
  s.nodes.find((n: any) => n.id === 'app2').role = 'cache';
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /stack "apps": its members must have the same role, since one drawing stands for all/ });
});
test('the one cable of a stack is read out with every label it stands for', () => {
  const labels = narrowSpec(parseSpec(spec())).spec.edges.map(e => e.label);
  assert.deepEqual(labels.slice(0, 2), ['HTTP requests', 'to App 1, to App 2, to App 3']);
  const same = spec();
  for (const e of same.edges) if (e.from === 'lb') e.label = 'a request';
  assert.equal(narrowSpec(parseSpec(same)).spec.edges[1]!.label, 'a request');
});
