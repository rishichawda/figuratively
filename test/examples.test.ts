import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { lint } from '../src/lint/lint.ts';
import { parseSpec } from '../src/spec/load.ts';

const folder = new URL('../examples/', import.meta.url);
const read = (name: string) => parseSpec(JSON.parse(readFileSync(new URL(name, folder), 'utf8')));

test('every example passes every gate', () => {
  const names = readdirSync(folder).filter(n => n.endsWith('.json'));
  assert.ok(names.length >= 5);
  for (const name of names) assert.deepEqual(lint(read(name)), [], name);
});
test('every example also passes in light and dusk, which the site draws', () => {
  for (const name of readdirSync(folder).filter(n => n.endsWith('.json'))) {
    const spec = read(name);
    spec.meta.themes = ['light', 'dusk'];
    assert.deepEqual(lint(spec), [], name);
  }
});
test('the examples show every line, a story and a loop', () => {
  const lines = readdirSync(folder).filter(n => n.endsWith('.json')).flatMap(n => read(n).edges.map(e => e.line ?? 'cable'));
  assert.deepEqual([...new Set(lines)].sort(), ['arrow', 'cable', 'dashed']);
  assert.equal(read('news-tip.json').meta.motion, 'story');
  const { edges } = read('payment-retry.json');
  const next = (id: string): string[] => edges.filter(e => e.from === id).map(e => e.to);
  assert.ok(next('charge').flatMap(next).flatMap(next).includes('charge'), 'the charge is tried again');
});
test('specs that only tests use still pass every gate', () => {
  const specs = new URL('./specs/', import.meta.url);
  for (const name of readdirSync(specs).filter(n => n.endsWith('.json'))) assert.deepEqual(lint(parseSpec(JSON.parse(readFileSync(new URL(name, specs), 'utf8')))), [], name);
});
