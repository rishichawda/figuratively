import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { figureOf, lint } from '../src/lint/lint.ts';
import { parseSpec } from '../src/spec/load.ts';

const folder = new URL('../examples/', import.meta.url);
const read = (name: string) => parseSpec(JSON.parse(readFileSync(new URL(name, folder), 'utf8')));

test('every example passes every gate', () => {
  const names = readdirSync(folder).filter(n => n.endsWith('.json'));
  assert.ok(names.length >= 3);
  for (const name of names) assert.deepEqual(lint(read(name)), [], name);
});
test('the parcel example is a story that fits its column', () => {
  const spec = read('parcel-journey.json');
  assert.equal(spec.meta.motion, 'story');
  assert.ok(figureOf(spec).layout.width <= spec.meta.column!);
});
