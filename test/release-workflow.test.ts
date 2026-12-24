import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the release workflow pins its actions, keeps the token out of the install and checks what it committed', () => {
  const flow = read('.github/workflows/release.yml');
  for (const [, ref] of flow.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref!, /^[0-9a-f]{40}$/);
  assert.match(flow, /persist-credentials: false/);
  assert.match(flow, /npm ci --ignore-scripts/);
  assert.match(flow, /node scripts\/commit-built\.ts[\s\S]*npm run release:check/);
  assert.doesNotMatch(flow, /git (commit|push)/);
});
