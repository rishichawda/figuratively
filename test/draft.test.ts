import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stacked } from '../src/layout/narrow.ts';
import { lint } from '../src/lint/lint.ts';
import { loadDraft, loadSpec, parseDraft, parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const folder = new URL('./specs/unplaced/', import.meta.url);
const flow = JSON.parse(readFileSync(new URL('library-loan.json', folder), 'utf8'));

test('a spec without positions can be read, but not drawn', () => {
  assert.equal(parseDraft(flow).layout, undefined);
  assert.throws(() => parseSpec(flow, 'loan.json'), { name: 'SpecError', message: 'layout: no position for "reader"; run "figuratively place loan.json"' });
  assert.throws(() => parseSpec(flow), { message: /run "figuratively place <spec\.json>"$/ });
});
test('the file named on the command line is the one to place', () => {
  const path = fileURLToPath(new URL('library-loan.json', folder));
  assert.equal(loadDraft(path).nodes.length, 5);
  assert.throws(() => loadSpec(path), { name: 'SpecError', message: `layout: no position for "reader"; run "figuratively place ${path}"` });
});
test('every unplaced diagram reads as a draft', () => {
  const files = readdirSync(folder);
  assert.equal(files.length, 8);
  for (const file of files) assert.equal(loadDraft(fileURLToPath(new URL(file, folder))).layout, undefined);
});
test('a position for something unknown and a shared cell are still refused in a draft', () => {
  const cell = { col: 0, row: 0 };
  assert.throws(() => parseDraft({ ...flow, layout: { wide: { nobody: cell } } }), { name: 'SpecError', message: /nobody/ });
  assert.throws(() => parseDraft({ ...flow, layout: { wide: { reader: cell, desk: cell } } }), { name: 'SpecError', message: /share/ });
  assert.throws(() => parseDraft({ ...flow, layout: { narrow: { at: { nobody: cell } } } }), { name: 'SpecError', message: /nobody/ });
  assert.throws(() => parseDraft({ ...flow, layout: { narrow: { at: { reader: cell, desk: cell } } } }), { name: 'SpecError', message: /share/ });
});
test('a missing phone position names the command too', () => {
  const s = spec();
  delete s.layout.narrow.at.redis;
  assert.throws(() => parseSpec(s, 'lab.json'), { name: 'SpecError', message: 'layout.narrow: no position for "redis"; run "figuratively place lab.json"' });
  delete s.layout.narrow.at;
  assert.throws(() => parseSpec(s, 'lab.json'), { name: 'SpecError', message: /^layout\.narrow: no position for "client"/ });
  assert.deepEqual([...stacked(parseDraft(s)).stacks], ['apps']);
  delete s.layout.narrow;
  assert.deepEqual(lint(parseSpec(s)).map(f => f.message), ['there is no narrow layout (layout.narrow); run "figuratively place <spec.json>"']);
});
test('a stack that cannot be is refused in a draft', () => {
  const s = spec();
  s.layout.narrow.stacks[0].members = ['app1', 'redis'];
  assert.throws(() => parseDraft(s), { name: 'SpecError', message: /same kind/ });
});
