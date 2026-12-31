import { test } from 'node:test';
import assert from 'node:assert/strict';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { softEdge } from '../src/theme/color.ts';
import { textWidth } from '../src/text/measure.ts';
import { esc, fmt } from '../src/render/xml.ts';
import { detailRuns, drawObject, nodeBox } from '../src/objects/index.ts';
import { parseSpec } from '../src/spec/load.ts';
import { node, spec } from './helpers.ts';

test('box holds art and labels', () => {
  const b = nodeBox(node('lb'));
  assert.equal(b.art.w, 132 * 1.25);
  assert.equal(b.w, Math.max(b.art.w, ...b.labels.map(l => textWidth(l.text, l.face, l.size))));
  assert.equal(b.h, 100 * 1.25 + 8 + 26 + 19);
});
test('detail text comes from the spec', () => {
  assert.match(drawObject(node('redis')), />4821</);
  assert.deepEqual(detailRuns(node('redis')).map(r => r.text), ['hits', '4821']);
});
test('every outlined object uses a soft edge', () => {
  for (const n of spec().nodes.filter((n: any) => n.kind !== 'terminal')) {
    const role = (tokens.objects as any)[n.kind].role;
    const hue = (tokens.light.roles as any)[role][1];
    assert.ok(drawObject(n).includes(`stroke="${softEdge(hue, tokens.light.zone)}"`), n.id);
  }
});
test('number format and escaping', () => {
  assert.equal(fmt(-0.001), '0');
  assert.equal(fmt(12.5), '12.5');
  assert.equal(esc('a<b & "c" ]]>\u0001'), 'a&lt;b &amp; &quot;c&quot; ]]&gt;');
});
test('control characters and newlines do not fail the build', () => {
  assert.equal(nodeBox({ ...node('lb'), title: 'a\u0001\nb' }).labels[0]!.text, 'a b');
});
test('a missing glyph names the node and the character', () => {
  assert.throws(() => nodeBox({ ...node('lb'), title: '均衡' }), { name: 'SpecError', message: /node "lb".*均/ });
  assert.throws(() => drawObject({ ...node('redis'), detail: { label: '中', value: '1' } }), /node "redis".*中/);
});
test('detail text wider than its slot fails', () => {
  assert.throws(() => drawObject({ ...node('redis'), detail: { label: 'hits', value: '1234567890123' } }), { name: 'SpecError', message: /node "redis".*too wide/ });
});
test('a fourth detail row is rejected', () => {
  const s = spec();
  s.nodes[2].detail.rows = ['GET', 'GET', 'GET', 'GET'];
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /rows/ });
});
