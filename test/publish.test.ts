import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url), 'utf8');

/** The text of one job, up to the next one. */
const job = (name: string) => workflow.slice(workflow.indexOf(`\n  ${name}:\n`)).split(/\n(?=  [a-z]+:\n)/)[1]!;

test('a version tag stages the package with no stored token', () => {
  assert.match(workflow, /on:\n\s+push:\n\s+tags: \['v\*'\]\n/);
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

test('a tag that is not signed, or has no notes, never reaches npm', () => {
  assert.match(job('stage'), /needs: \[tag, test\]\n/);
  assert.match(job('tag'), /git\/ref\/tags\/\$GITHUB_REF_NAME/);
  assert.match(job('tag'), /test "\$type" = tag/);
  assert.match(job('tag'), /verification\.verified/);
  assert.match(job('tag'), /contents:body/);
  assert.doesNotMatch(job('tag'), /continue-on-error|\n\s+(?:- )?if:/);
});

test('the GitHub release comes last: after npm serves the version and main holds it', () => {
  const release = job('release');
  assert.match(release, /needs: stage\n/);
  const at = (part: string) => release.indexOf(part);
  assert.ok(at('registry.npmjs.org') > 0 && at('registry.npmjs.org') < at('gh release create'));
  assert.ok(at('...main') > 0 && at('...main') < at('gh release create'));
  assert.match(release, /gh release create .*--verify-tag/);
  // no other job may write to the repository
  assert.equal(workflow.match(/contents: write/g)!.length, 1);
  assert.match(release, /contents: write/);
});
