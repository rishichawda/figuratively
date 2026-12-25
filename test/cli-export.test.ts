import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { PNG } from 'pngjs';
import { picture } from '../src/export/frames.ts';
import { checkMp4 } from '../src/export/mp4.ts';
import { openBrowser } from '../src/lint/browser.ts';
import { spec } from './helpers.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

/** Node options under which starting any browser fails. */
const noBrowser = ['--import', `data:text/javascript,${encodeURIComponent('import cp from "node:child_process"; import { syncBuiltinESMExports } from "node:module"; const { spawn } = cp; cp.spawn = (file, ...rest) => { if (/chrome/i.test(file)) throw new Error("a browser was started"); return spawn(file, ...rest); }; syncBuiltinESMExports();')}`];

function run(args: string[], motion: string | undefined, env: Record<string, string> = {}, cli = 'src/cli.ts', node: string[] = []) {
  const dir = mkdtempSync(join(tmpdir(), 'figure-'));
  const s = spec();
  // one node, so the video is short
  s.nodes = [s.nodes[5]]; s.edges = []; s.groups = [];
  s.layout = { wide: { [s.nodes[0].id]: { col: 0, row: 0 } }, narrow: { at: { [s.nodes[0].id]: { col: 0, row: 0 } } } };
  if (motion) s.meta.motion = motion;
  writeFileSync(join(dir, 's.json'), JSON.stringify(s));
  const out = join(dir, 'out');
  const done = spawnSync(process.execPath, [...node, cli, 'build', join(dir, 's.json'), '--out', out, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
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
test('a still or moving figure becomes a picture of each variant, twice its size', (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  for (const motion of [undefined, 'ambient']) {
    const r = run(['--format', 'png'], motion);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.files, ['scale-out-lab.light.narrow.png', 'scale-out-lab.light.png']);
    assert.equal(PNG.sync.read(readFileSync(join(r.out, r.files[0]!))).width, 640);
  }
});
test('a picture shows the figure at rest', async (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  const moving = '<svg xmlns="http://www.w3.org/2000/svg" width="10.5" height="8"><rect width="10.5" height="8" fill="#0000FF"/>'
    + '<style>@keyframes red{from,to{fill:#FF0000}}rect{animation:red 1s infinite}</style></svg>';
  const { width, height, data } = PNG.sync.read(await picture(moving));
  assert.deepEqual([width, height], [22, 16]);
  for (const at of [0, data.length - 4]) assert.deepEqual([...data.subarray(at, at + 4)], [0, 0, 255, 255]);
});
/** A folder with nothing in it but, if asked, an `ffmpeg` that runs `script`. */
function toolFolder(script?: string, mode = 0o755): string {
  const dir = mkdtempSync(join(tmpdir(), 'tools-'));
  if (script === undefined) return dir;
  writeFileSync(join(dir, 'ffmpeg'), `#!/bin/sh\n${script}\n`);
  chmodSync(join(dir, 'ffmpeg'), mode);
  return dir;
}
test('ffmpeg missing from PATH is said plainly, before anything is filmed', () => {
  // no channel to a browser: filming would fail with a message about Chrome
  const r = run(['--format', 'mp4', '--encoder', 'ffmpeg'], 'ambient', { PATH: toolFolder(), Path: toolFolder() }, 'src/cli.ts', noBrowser);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^ffmpeg is not on PATH/);
  assert.doesNotMatch(r.stderr, /at /);
});
test('an ffmpeg that cannot be started is not called missing', (t: TestContext) => {
  if (process.platform === 'win32') return t.skip('needs file modes');
  const r = run(['--format', 'mp4', '--encoder', 'ffmpeg'], 'ambient', { PATH: toolFolder('exit 0', 0o644) }, 'src/cli.ts', noBrowser);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^ffmpeg did not start: .*EACCES/);
});
test('a size Chrome cannot encode is said before anything is filmed', async (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  await assert.rejects(checkMp4({ width: 40_000, height: 40_000 }), { name: 'ExportError', message: /cannot encode H\.264 at 40000x40000; try --encoder ffmpeg/ });
  await checkMp4({ width: 320, height: 240 });
});
test('no video is left behind when a later one fails', (t: TestContext) => {
  if (!chrome || process.platform === 'win32') return t.skip('needs Chrome and a shell script');
  const count = join(toolFolder(), 'count');
  // answers the version question and the first film, then breaks
  const dir = toolFolder(`[ "$1" = -version ] && exit 0\necho x >> "${count}"\n[ "$(wc -l < "${count}")" -gt 1 ] && { echo broken >&2; exit 1; }\nfor last; do :; done\necho film > "$last"`);
  const r = run(['--format', 'mp4', '--encoder', 'ffmpeg'], 'ambient', { PATH: `${dir}${delimiter}${process.env.PATH}` });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /broken/);
  assert.equal(readFileSync(count, 'utf8').trim().split('\n').length, 2);
  assert.deepEqual(r.files, []);
});
test('a flow with nothing to flow along says so', () => {
  const r = run(['--format', 'gif'], 'flow');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /does not move/);
  assert.match(r.stderr, /"flow" needs at least one edge/);
});
test('frame folders are removed when ffmpeg fails', (t: TestContext) => {
  if (!chrome || process.platform === 'win32') return t.skip('needs Chrome and a shell script');
  const dir = mkdtempSync(join(tmpdir(), 'fake-'));
  writeFileSync(join(dir, 'ffmpeg'), '#!/bin/sh\n[ "$1" = -version ] && exit 0\necho broken >&2\nexit 1\n');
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
    // the index comes first, so a page can play the film while it loads
    if (format === 'mp4') assert.ok(bytes.indexOf('moov') < bytes.indexOf('mdat'));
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
