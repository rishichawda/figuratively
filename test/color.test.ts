import { test } from 'node:test';
import assert from 'node:assert/strict';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { contrast, hsl, softEdge } from '../src/theme/color.ts';

test('contrast', () => {
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
  assert.ok(Math.abs(contrast('#7F8BA1', '#F4F6FB') - 3.18) < 0.01);
});
test('hsl keeps the hue', () => {
  assert.equal(hsl('#FF0000', 0.25, 1), '#800000');
  assert.equal(hsl('#808080', 0.5, 0), '#808080');
});
test('soft edges reach the floor and no more than needed', () => {
  for (const [, deep] of Object.values(tokens.light.roles)) {
    const c = contrast(softEdge(deep, tokens.light.zone), tokens.light.zone);
    assert.ok(c >= 3.15 && c < 3.4, `${deep} ${c}`);
  }
});
test('cable and text colours pass on every light ground', () => {
  const { page, zone, cable, ink, sub, groupFill } = tokens.light;
  for (const g of [page, zone, ...Object.values(groupFill)]) {
    assert.ok(contrast(ink, g) >= 4.5 && contrast(sub, g) >= 4.5, g);
    assert.ok(contrast(cable, g) >= 3, `cable ${contrast(cable, g)} on ${g}`);
  }
});
