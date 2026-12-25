import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textWidth, missingGlyphs } from '../src/text/measure.ts';

test('width scales with size and uses shaping', () => {
  assert.ok(Math.abs(textWidth('Load balancer', 'sans700', 2048) - 14177) < 1); // Inter 4.1, upem 2048
  assert.equal(textWidth('', 'sans500', 14), 0);
});
test('reports characters the font lacks', () => assert.deepEqual(missingGlyphs('ok 中 😀', 'sans500'), ['中', '😀']));
test('a character is reported once', () => assert.deepEqual(missingGlyphs('中中', 'mono500'), ['中']));
test('measuring many texts in one go does not fill the memory', () => {
  const measure = (times: number) => { for (let i = 0; i < times; i++) textWidth(`Load balancer ${i}`, 'sans700', 19); };
  measure(2_000);
  const before = process.memoryUsage().rss;
  measure(200_000);
  const grown = (process.memoryUsage().rss - before) / 1e6;
  // a buffer kept for each text took over 400 MB
  assert.ok(grown < 150, `${Math.round(grown)} MB more`);
});
