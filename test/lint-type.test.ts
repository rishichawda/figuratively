import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastGate, contrastPairs } from '../src/lint/contrast.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { typeGate, typeSizes } from '../src/lint/type.ts';
import { parseSpec } from '../src/spec/load.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { spec } from './helpers.ts';

const lab = () => figureOf(parseSpec(spec()));

test('type is big enough at natural width', () => assert.deepEqual(typeGate(lab(), lab().layout.width), []));
test('type shrinks below the minimum at phone width', () => {
  const found = typeGate(lab(), 360);
  assert.ok(found.length > 0);
  assert.ok(found.every(f => f.gate === 'type' && f.ids.length === 1));
});
test('slot text counts at the scale of its object', () => {
  assert.equal(typeSizes(lab()).find(t => t.id === 'node-app1.detail-1')!.size, 13 * tokens.objects.app.scale);
});
test('the lab meets every contrast floor', () => {
  assert.deepEqual(contrastGate(lab()), []);
  const ids = contrastPairs(lab()).map(p => p.id);
  for (const id of ['node-client.title', 'node-lb.detail-1', 'group-replicas.title', 'cable', 'outline-app']) assert.ok(ids.includes(id), id);
});
test('a pale ink is found', () => {
  const sub = tokens.light.sub;
  tokens.light.sub = '#AAAAAA';
  try {
    const found = lint(parseSpec(spec()));
    assert.ok(found.some(f => f.gate === 'contrast' && /#AAAAAA/.test(f.message)));
  } finally {
    tokens.light.sub = sub;
  }
});
