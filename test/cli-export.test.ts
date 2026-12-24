import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { openBrowser } from '../src/lint/browser.ts';
import { spec } from './helpers.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

function run(args: string[], motion: string | undefined, env: Record<string, string> = {}, cli = 'src/cli.ts') {
  const dir = mkdtempSync(join(tmpdir(), 'figure-'));
  const s = spec();
  // one node, so the video is short
  s.nodes = [s.nodes[5]]; s.edges = []; s.groups = [];
  s.layout = { wide: { [s.nodes[0].id]: { col: 0, row: 0 } }, narrow: { at: { [s.nodes[0].id]: { col: 0, row: 0 } } } };
  if (motion) s.meta.motion = motion;
  writeFileSync(join(dir, 's.json'), JSON.stringify(s));
  const out = join(dir, 'out');
  const done = spawnSync(process.execPath, [cli, 'build', join(dir, 's.json'), '--out', out, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  let files: string[] = [];
  try { files = readdirSync(out).sort(); } catch {}
  return { ...done, out, files };
}

test('a still figure cannot be exported as video', () => {
  const r = run(['--format', 'gif'], undefined);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /does not move/);
  assert.deepEqual(r.files, []);
});
test('unknown format or encoder is a usage error', () => {
  for (const args of [['--format', 'webm'], ['--encoder', 'x264']]) assert.equal(run(args, 'ambient').status, 2);
});
test('the built-in encoder writes both variants', (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  for (const format of ['gif', 'mp4']) {
    const r = run(['--format', format], 'ambient');
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.files, [`scale-out-lab.light.${format}`, `scale-out-lab.light.narrow.${format}`]);
  }
});
test('ffmpeg missing from PATH is said plainly', (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  const r = run(['--format', 'mp4', '--encoder', 'ffmpeg'], 'ambient', { PATH: dirname(process.execPath) });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ffmpeg/);
  assert.doesNotMatch(r.stderr, /at /);
});
test('frame folders are removed when ffmpeg fails', (t: TestContext) => {
  if (!chrome || process.platform === 'win32') return t.skip('needs Chrome and a shell script');
  const dir = mkdtempSync(join(tmpdir(), 'fake-'));
  writeFileSync(join(dir, 'ffmpeg'), '#!/bin/sh\necho broken >&2\nexit 1\n');
  chmodSync(join(dir, 'ffmpeg'), 0o755);
  const temp = join(dir, 'tmp');
  mkdirSync(temp);
  const r = run(['--format', 'mp4', '--encoder', 'ffmpeg'], 'ambient', { PATH: `${dir}${delimiter}${process.env.PATH}`, TMPDIR: temp });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /broken/);
  assert.deepEqual(readdirSync(temp).filter(n => n.startsWith('figure-frames-')), []);
});
test('ffmpeg writes both formats', (t: TestContext) => {
  if (!chrome || !hasFfmpeg) return t.skip('needs Chrome and ffmpeg');
  for (const [format, magic] of [['gif', 'GIF89a'], ['mp4', 'ftyp']]) {
    const r = run(['--format', format!, '--encoder', 'ffmpeg'], 'ambient');
    assert.equal(r.status, 0, r.stderr);
    const bytes = readFileSync(join(r.out, r.files[0]!));
    assert.ok(bytes.subarray(0, 12).includes(magic!));
  }
});
test('the built command encodes too', (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  // compiling can change code that runs inside the browser page
  const built = spawnSync('npm', ['run', '-s', 'build'], { encoding: 'utf8', shell: process.platform === 'win32' });
  assert.equal(built.status, 0, built.stdout + built.stderr);
  for (const format of ['gif', 'mp4']) {
    const r = run(['--format', format], 'ambient', {}, 'dist/cli.js');
    assert.equal(r.status, 0, r.stderr);
  }
});
