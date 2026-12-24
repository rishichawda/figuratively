import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../src/lint/browser.ts';
import { example, spec } from './helpers.ts';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const tmp = mkdtempSync(join(tmpdir(), 'figure-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const blank = () => {
  const s = spec();
  s.edges[0].label = '';
  const file = join(tmp, 'blank.json');
  writeFileSync(file, JSON.stringify(s));
  return file;
};

test('lint is silent on the lab', () => {
  const r = run('lint', fileURLToPath(example));
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, '', '']);
});
test('lint and build refuse a finding', () => {
  const file = blank();
  const linted = run('lint', file);
  assert.equal(linted.status, 1);
  assert.match(linted.stderr, /^cues: edge client->lb has no label/);
  const built = run('build', file, '--out', join(tmp, 'no'));
  assert.equal(built.status, 1);
  assert.ok(!existsSync(join(tmp, 'no')));
});
test('check runs the browser', async t => {
  const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
  if (!chrome) return t.skip('no installed Chrome');
  const r = run('check', fileURLToPath(example));
  assert.equal(r.status, 0, r.stderr);
});
