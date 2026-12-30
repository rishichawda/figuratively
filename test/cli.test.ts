import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { example, spec } from './helpers.ts';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

const tmp = mkdtempSync(join(tmpdir(), 'figure-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

test('builds the lab', () => {
  const r = run('build', fileURLToPath(example), '--out', join(tmp, 'deep', 'out'));
  assert.equal(r.status, 0, r.stderr);
  const file = join(tmp, 'deep', 'out', 'scale-out-lab.light.svg');
  assert.ok(existsSync(file));
  assert.equal(r.stdout.trim().split('\n')[0], file);
});
test('a bad spec exits 1 without a stack', () => {
  const broken = spec();
  broken.edges[0].to = 'nope';
  const file = join(tmp, 'broken.json');
  writeFileSync(file, JSON.stringify(broken));
  const r = run('build', file, '--out', tmp);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /unknown id/);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});
test('a layout that cannot work exits 1 without a stack', () => {
  const s = spec();
  s.layout.wide.lb = { col: 2, row: 1.0001 };
  const file = join(tmp, 'tight.json');
  writeFileSync(file, JSON.stringify(s));
  const r = run('build', file, '--out', tmp);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /cannot keep/);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});
test('usage', () => {
  for (const args of [[], ['build'], ['draw', 'x.json'], ['build', 'x.json', '--nope']]) {
    const r = run(...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, /usage: figuratively place/);
  }
});
test('asking for help is not an error', () => {
  for (const flag of ['--help', '-h']) {
    const r = run(flag);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /^usage: figuratively place/);
  }
});
test('an option that would do nothing is a usage error naming it', () => {
  const lab = fileURLToPath(example);
  for (const [args, why] of [
    [['lint', lab, '--out', tmp], /^--out does nothing with lint\nusage: /],
    [['check', lab, '--format', 'gif'], /^--format does nothing with check\nusage: /],
    [['lint', lab, '--encoder', 'builtin'], /^--encoder does nothing with lint\nusage: /],
    [['build', lab, '--out', join(tmp, 'idle'), '--encoder', 'ffmpeg'], /^--encoder does nothing without --format gif or mp4\nusage: /],
    [['build', lab, '--out', join(tmp, 'idle'), '--format', 'png', '--encoder', 'ffmpeg'], /^--encoder does nothing without --format gif or mp4\nusage: /],
  ] as const) {
    const r = run(...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, why);
  }
  assert.ok(!existsSync(join(tmp, 'idle')));
});
