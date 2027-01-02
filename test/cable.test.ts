import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/layout/layout.ts';
import { route } from '../src/route/cable.ts';
import { endOf } from '../src/route/ports.ts';
import { spec } from './helpers.ts';

const lab = () => {
  const s = spec();
  const l = layout(s);
  return { l, cables: route(s.edges, l) };
};
const cable = (id: string) => lab().cables.find(c => c.id === id)!;

test('cables end on the member or on the group wall', () => {
  const { l, cables } = lab();
  const wall = l.groups.get('replicas')!.box;
  assert.equal(cables.find(c => c.id === 'edge-lb.app1')!.to.x, l.nodes.get('app1')!.art.x);
  const out = cables.filter(c => c.id.startsWith('edge-replicas.'));
  assert.ok(out.every(c => c.from.x === wall.x + wall.w));
  assert.ok(out[0]!.from.y < out[1]!.from.y);
});
test('the plug ends on the target', () => {
  const c = cable('edge-lb.app2');
  assert.deepEqual([c.end.x + c.end.w, c.end.y + c.end.h / 2, c.end.w, c.end.h], [c.to.x, c.to.y, 11, 20]);
});
test('a right-to-left cable leaves the left side', () => {
  const s = spec();
  const l = layout(s);
  const [c] = route([{ from: 'lb', to: 'client', label: 'back' }], l);
  assert.equal(c!.from.x, endOf(l, 'lb', 'left').x);
  assert.equal(c!.to.x, endOf(l, 'client', 'right', 0.5, true).x);
  assert.equal(c!.end.x, c!.to.x);
});
test('objects in one column are joined top to bottom', () => {
  const s = spec();
  s.edges = [{ from: 'redis', to: 'postgres', label: 'x' }];
  const l = layout(s);
  const [c] = route(s.edges, l);
  assert.equal(c!.to.y, l.nodes.get('postgres')!.art.y);
  assert.deepEqual([c!.end.w, c!.end.h], [20, 11]);
});
test('a cable through an object fails', () => {
  const s = spec();
  s.edges.push({ from: 'client', to: 'redis', label: 'x' });
  s.layout.wide.redis = { col: 3, row: 1 };
  assert.throws(() => route(s.edges, layout(s)), { name: 'SpacingError', message: /edge client->redis.*"lb"/ });
});
test('a cable with no room fails', () => {
  const s = spec();
  assert.throws(() => route([{ from: 'app1', to: 'replicas', label: 'x' }], layout(s)), { name: 'SpacingError', message: /edge app1->replicas/ });
});
