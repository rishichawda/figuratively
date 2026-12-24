import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
test('package is ESM, Apache-2.0 and needs Node 22.18', () => {
  const p = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  assert.equal(p.type, 'module');
  assert.equal(p.license, 'Apache-2.0');
  assert.equal(p.engines.node, '>=22.18');
});
test('fonts and their licences are vendored', () => {
  for (const f of ['Inter-Medium.ttf', 'Inter-SemiBold.ttf', 'Inter-Bold.ttf', 'JetBrainsMono-Medium.ttf', 'JetBrainsMono-Bold.ttf', 'OFL-Inter.txt', 'OFL-JetBrainsMono.txt'])
    assert.ok(existsSync(new URL('assets/fonts/' + f, root)), f);
});
