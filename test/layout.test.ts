import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, type Layout } from '../src/layout/layout.ts';
import { violations } from '../src/layout/spacing.ts';
import { parseSpec } from '../src/spec/load.ts';
import type { Box } from '../src/objects/index.ts';
import { spec } from './helpers.ts';

const L = () => layout(spec());
const inset = (l: Layout, outer: string, inner: Box) => {
  const o = l.groups.get(outer)!.box;
  return { top: inner.y - o.y, bottom: o.y + o.h - inner.y - inner.h };
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('no violations', () => assert.deepEqual(violations(L()), []));
test('containers keep their distance, evenly', () => {
  const l = L();
  const inNet = inset(l, 'network', l.groups.get('replicas')!.box);
  assert.ok(inNet.top >= 32);
  near(inNet.top, inNet.bottom);
  const app1 = inset(l, 'replicas', l.nodes.get('app1')!.box);
  const app3 = inset(l, 'replicas', l.nodes.get('app3')!.box);
  near(app1.top, app3.bottom);
  assert.ok(app1.top >= 48);
});
test('canvas has the margin on every side', () => {
  const l = L();
  const boxes = [...l.nodes.values(), ...l.groups.values()].map(v => v.box);
  near(Math.min(...boxes.map(b => b.x)), 48);
  near(Math.min(...boxes.map(b => b.y)), 48);
  near(Math.max(...boxes.map(b => b.x + b.w)), l.width - 48);
  near(Math.max(...boxes.map(b => b.y + b.h)), l.height - 48);
});
test('objects on one row share a centre line', () => {
  const l = L();
  const mid = (id: string) => l.nodes.get(id)!.art.y + l.nodes.get(id)!.art.h / 2;
  near(mid('client'), mid('lb'));
  near(mid('lb'), mid('app2'));
});
test('a long title widens the column instead of overlapping', () => {
  const s = spec();
  s.nodes[0].title = 'A load generator with a very long descriptive name indeed';
  const l = layout(s);
  assert.deepEqual(violations(l), []);
  assert.ok(l.width > L().width);
});
test('a long group title widens its container', () => {
  const s = spec();
  s.groups[0].title = 'three identical application replicas behind the balancer';
  const l = layout(s);
  const g = l.groups.get('replicas')!;
  assert.ok(g.titleBox.x >= g.box.x + 16 && g.titleBox.x + g.titleBox.w <= g.box.x + g.box.w - 16);
  assert.deepEqual(violations(l), []);
});
test('a grid that is too tight is widened', () => {
  const s = spec();
  s.layout.wide.redis.row = 0.9;
  s.layout.wide.postgres.row = 1.1;
  assert.deepEqual(violations(layout(s)), []);
});
test('a grid that cannot be fixed names both', () => {
  const s = spec();
  s.layout.wide.lb = { col: 2, row: 1.0001 };
  assert.throws(() => layout(s), { name: 'SpacingError', message: /"(lb|replicas)".*"(lb|replicas)"/ });
});
test('too close is reported with both names', () => {
  const l = L();
  l.nodes.get('redis')!.box.y = l.nodes.get('postgres')!.box.y - 10;
  assert.ok(violations(l).some(v => [v.a, v.b].sort().join() === 'postgres,redis'));
});
test('an empty group is rejected', () => {
  const s = spec();
  s.groups.push({ id: 'none', title: 'x', members: [] });
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /members/ });
});
