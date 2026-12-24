import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import config from '../astro.config.mjs';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('the site, the README and the package name one address', () => {
  assert.equal(config.site, 'https://figuratively.dev');
  assert.equal(config.base, undefined);
  assert.equal(JSON.parse(read('package.json')).homepage, 'https://figuratively.dev');
  assert.match(read('README.md'), /href="https:\/\/figuratively\.dev\/"/);
  assert.doesNotMatch(read('README.md'), /github\.io/);
});

test('only a push to main publishes the site, with every action pinned', () => {
  const workflow = read('.github/workflows/site.yml');
  assert.match(workflow, /deploy:\n\s+needs: build\n\s+if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /pages: write\n\s+id-token: write/);
  for (const use of workflow.match(/uses: .*/g)!) assert.match(use, /@[0-9a-f]{40} # v\d/);
});
