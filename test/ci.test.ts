import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('every push is tested on Linux, macOS and Windows', () => {
  const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
  assert.match(workflow, /on: \[push, pull_request\]/);
  assert.match(workflow, /fail-fast: false/);
  assert.match(workflow, /os: \[ubuntu-latest, macos-latest, windows-latest\]/);
  assert.match(workflow, /npm run check\n/);
  for (const use of workflow.match(/uses: .*/g)!) assert.match(use, /@[0-9a-f]{40} # v\d/);
});
