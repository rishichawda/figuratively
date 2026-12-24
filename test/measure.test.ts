import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textWidth, missingGlyphs } from '../src/text/measure.ts';

test('width scales with size and uses shaping', () => {
  assert.ok(Math.abs(textWidth('Load balancer', 'sans700', 2048) - 14177) < 1); // Inter 4.1, upem 2048
  assert.equal(textWidth('', 'sans500', 14), 0);
});
test('reports characters the font lacks', () => assert.deepEqual(missingGlyphs('ok 中 😀', 'sans500'), ['中', '😀']));
test('a character is reported once', () => assert.deepEqual(missingGlyphs('中中', 'mono500'), ['中']));
