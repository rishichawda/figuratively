import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromeError } from '../src/lint/browser.ts';

test('a Chrome that will not start says why', () => {
  const e = chromeError(new Error('browserType.launch: Failed to launch: no sandbox\n    at somewhere'));
  assert.match(e.message, /no sandbox/);
  assert.match(e.message, /npx playwright-core install chrome/);
  assert.doesNotMatch(e.message, /at somewhere/);
});
