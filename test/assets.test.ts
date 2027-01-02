import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { drawing, fontBytes, mediabunnyLibrary, names } from '../src/assets.ts';

test('an object is found by name, and an unknown one is not', () => {
  assert.match(drawing('truck')!.drawing, /<path/);
  assert.ok(names().includes('truck'));
  assert.equal(drawing('no-such-object'), undefined);
});
test('every vendored font can be read', () => {
  const fonts = readdirSync(new URL('../assets/fonts', import.meta.url)).filter(f => f.endsWith('.ttf'));
  assert.ok(fonts.length > 0);
  for (const file of fonts) assert.ok(fontBytes(file).length > 1000, file);
});
test('the video library is the browser build', () => {
  assert.match(mediabunnyLibrary().toString(), /Mp4OutputFormat/);
});
