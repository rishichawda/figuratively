import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { formatSpec } from '../src/spec/write.ts';

const folders = ['../examples/', './specs/', './specs/unplaced/'].map(f => new URL(f, import.meta.url));
const files = folders.flatMap(folder => readdirSync(folder).filter(f => f.endsWith('.json')).map(f => new URL(f, folder)));

for (const file of files)
  test(`${file.pathname.split('/').at(-1)} is written with nothing lost`, () => {
    const spec = JSON.parse(readFileSync(file, 'utf8'));
    const text = formatSpec(spec);
    // the order of the keys counts too
    assert.equal(JSON.stringify(JSON.parse(text)), JSON.stringify(spec));
    assert.equal(formatSpec(JSON.parse(text)), text);
    assert.ok(text.endsWith('}\n'));
    const lines = text.split('\n');
    for (const items of [spec.nodes, spec.edges, spec.groups, spec.notes, spec.steps])
      for (const item of items ?? [])
        assert.equal(lines.filter(line => line.startsWith('    { ') && JSON.stringify(JSON.parse(line.replace(/,$/, ''))) === JSON.stringify(item)).length, 1);
  });
test('a spec looks like the examples', () => {
  const file = new URL('../examples/news-tip.json', import.meta.url);
  const text = readFileSync(file, 'utf8');
  assert.equal(formatSpec(JSON.parse(text)).split('\n').slice(0, 5).join('\n'), text.split('\n').slice(0, 5).join('\n'));
});
test('ids that mean something to JavaScript are written', () => {
  const text = '{"layout": {"wide": {"1": {"col": 0, "row": 0}, "constructor": {"col": 1, "row": 0}, "__proto__": {"col": 2, "row": 0}}}}';
  assert.deepEqual(Object.keys(JSON.parse(formatSpec(JSON.parse(text))).layout.wide), ['1', 'constructor', '__proto__']);
});
