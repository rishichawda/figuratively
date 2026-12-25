import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url), 'utf8');

test('a published release stages the package with no stored token', () => {
  assert.match(workflow, /on:\n\s+release:\n\s+types: \[published\]/);
  assert.match(workflow, /environment: npm\n/);
  assert.match(workflow, /id-token: write/);
  assert.match(workflow, /npm stage publish/);
  // a person approves every version: nothing here publishes directly or holds a token
  assert.doesNotMatch(workflow, /npm publish|NPM_TOKEN|NODE_AUTH_TOKEN/);
});

test('the publish workflow checks before it stages, on an npm that can, with every action pinned', () => {
  // staged publishing needs npm 11.15 or later, which comes with Node 24
  assert.match(workflow, /node-version: 24\n/);
  const at = (part: string) => workflow.indexOf(part);
  assert.ok(at('package.json') >= 0 && at('npm ci --ignore-scripts') > 0);
  assert.ok(at('npm run check') > 0 && at('npm run check') < at('npm stage publish'));
  for (const use of workflow.match(/uses: (?!\.\/).*/g)!) assert.match(use, /@[0-9a-f]{40} # v\d/);
});

test('the README is made ready for npm after the checks and before the package is staged', () => {
  const at = (part: string) => workflow.indexOf(part);
  assert.ok(at('npm run check') < at('node scripts/npm-readme.ts'));
  assert.ok(at('node scripts/npm-readme.ts') < at('npm stage publish'));
});

test('a release whose tag is not signed never reaches npm', () => {
  // `gh release create` makes a plain, unsigned tag when none was pushed first
  assert.match(workflow, /stage:\n\s+needs: \[tag, test\]\n/);
  const job = workflow.slice(workflow.indexOf('\n  tag:\n'), workflow.indexOf('\n  test:\n'));
  assert.match(job, /git\/ref\/tags\/\$TAG/);
  assert.match(job, /test "\$type" = tag/);
  assert.match(job, /verification\.verified/);
  assert.doesNotMatch(job, /continue-on-error|\n\s+(?:- )?if:/);
});
