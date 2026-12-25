import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('every push is tested on Linux, macOS and Windows', () => {
  const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
  assert.match(workflow, /on:\n  push:\n  pull_request:\n  workflow_call:\n/);
  assert.match(workflow, /fail-fast: false/);
  assert.match(workflow, /os: \[ubuntu-latest, macos-latest, windows-latest\]/);
  assert.match(workflow, /npm run check\n/);
  for (const use of workflow.match(/uses: .*/g)!) assert.match(use, /@[0-9a-f]{40} # v\d/);
});

for (const [name, job, needs] of [['release', 'built-files', 'test'], ['publish', 'stage', '\\[tag, test\\]']])
  test(`${name} waits for the tests on all three systems`, () => {
    const workflow = readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), 'utf8');
    assert.match(workflow, /\n  test:\n    uses: \.\/\.github\/workflows\/test\.yml\n/);
    assert.match(workflow, new RegExp(`\n  ${job}:\n    needs: ${needs}\n`));
  });
