import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from '../src/index.ts';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const tmp = mkdtempSync(join(tmpdir(), 'place-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const unplaced = (name: string) => JSON.parse(readFileSync(new URL(`./specs/unplaced/${name}.json`, import.meta.url), 'utf8'));
let made = 0;
const write = (spec: object): string => {
  const file = join(tmp, `${made++}.json`);
  writeFileSync(file, JSON.stringify(spec));
  return file;
};
const browser = (id: string) => ({ id, kind: 'browser', title: id, lines: [] });
const figure = (ids: string[], edges: object[], more = {}) => ({
  meta: { id: 'made', title: 'Made', alt: 'Objects made for a test.', themes: ['light'] }, nodes: ids.map(browser), edges, ...more,
});

test('place fills in positions, and the result passes lint', () => {
  const file = write(unplaced('library-loan'));
  const r = run('place', file);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^placed 5 objects: \d+ x \d+ px, 0 crossings\n$/);
  assert.equal(run('lint', file).status, 0);
  const before = readFileSync(file, 'utf8');
  assert.equal(run('place', file).stdout, 'nothing to place: every object has a position\n');
  assert.equal(readFileSync(file, 'utf8'), before);
});
test('one object is one object', () => {
  assert.match(run('place', write(figure(['a'], []))).stdout, /^placed 1 object: \d+ x \d+ px, 0 crossings\n$/);
});
test('build says what to run when a position is missing', () => {
  const file = write(unplaced('library-loan'));
  const r = run('build', file, '--out', join(tmp, 'none'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr, `layout: no position for "reader"; run "figuratively place ${file}"\n`);
});
test('a fault that is not about placement is named and nothing is written', () => {
  const loan = unplaced('library-loan');
  loan.nodes[2].detail.value = 'twenty-one days';
  loan.edges[0].label = '';
  const file = write(loan);
  const before = readFileSync(file, 'utf8');
  const r = run('place', file);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /cues: edge reader->desk has no label/);
  assert.match(r.stderr, /type: node "loan": "twenty-one days" is too wide for its slot/);
  assert.equal(readFileSync(file, 'utf8'), before);
});
test('nothing is written when nothing passes', () => {
  const ids = ['a', 'b', 'd', 'e', 'f', 'g', 'h', 'i', 'k'];
  const file = write(figure([...ids, 'c'], ids.map(id => ({ from: 'c', to: id, label: 'a label', line: 'arrow', show: 'wide' })),
    { layout: { wide: Object.fromEntries(ids.map((id, i) => [id, { col: i % 3, row: Math.floor(i / 3) }])) } }));
  const before = readFileSync(file, 'utf8');
  const r = run('place', file);
  assert.deepEqual([r.status, r.stdout], [1, '']);
  assert.match(r.stderr, /^no free place for "c"/);
  assert.equal(readFileSync(file, 'utf8'), before);
});
test('place takes a file and nothing else', () => {
  const file = write(unplaced('library-loan'));
  const r = run('place', file, '--out', tmp);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^--out does nothing with place\nusage: figuratively place <spec\.json>/);
  assert.equal(run('place').status, 2);
  assert.equal(run('place', join(tmp, 'absent.json')).status, 1);
});
test('ids that mean something to JavaScript are placed and written', () => {
  const file = write(figure(['constructor', '__proto__', '1'], [{ from: 'constructor', to: '__proto__', label: 'x' }, { from: '__proto__', to: '1', label: 'y' }]));
  const r = run('place', file);
  assert.equal(r.status, 0, r.stderr);
  const { layout } = JSON.parse(readFileSync(file, 'utf8'));
  for (const grid of [layout.wide, layout.narrow.at]) assert.deepEqual(Object.keys(grid).toSorted(), ['1', '__proto__', 'constructor']);
  assert.equal(run('lint', file).status, 0);
});
test('placement can be used from code', () => {
  const placed = api.placeDraft(api.parseDraft(unplaced('plant-watering')));
  assert.deepEqual(api.lint(placed!.spec), []);
  assert.deepEqual(api.parseSpec(JSON.parse(api.formatSpec(placed!.spec))), placed!.spec);
  assert.equal(typeof api.loadDraft, 'function');
  assert.equal(new api.PlacingError('x').name, 'PlacingError');
});
test('nothing is written when the phone figure cannot be drawn', () => {
  const news = JSON.parse(readFileSync(new URL('../examples/news-tip.json', import.meta.url), 'utf8'));
  delete news.layout.wide.web;
  Object.keys(news.layout.narrow.at).forEach((id, i) => { news.layout.narrow.at[id] = { col: i % 3, row: Math.floor(i / 3) }; });
  const file = join(mkdtempSync(join(tmpdir(), 'figuratively-')), 'news.json');
  const before = JSON.stringify(news);
  writeFileSync(file, before);
  const { status, stdout, stderr } = spawnSync(process.execPath, [cli, 'place', file], { encoding: 'utf8' });
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.match(stderr, /layout\.narrow/);
  assert.equal(readFileSync(file, 'utf8'), before);
});
test('the size of the figure is named, its height too', () => {
  assert.match(run('place', write(unplaced('newsletter'))).stdout, /^placed \d+ objects: \d+ x \d+ px, 0 crossings\n$/);
});
test('text that is too wide says how much fits', () => {
  const loan = unplaced('library-loan');
  loan.nodes.find((n: any) => n.id === 'loan').detail.value = 'twenty-one days';
  assert.match(run('place', write(loan)).stderr, /"twenty-one days" is too wide for its slot; about \d+ characters fit/);
});
test('a spec changed while its positions are looked for is not written over', () => {
  const file = write(unplaced('support-desk'));
  const code = `
    import { syncBuiltinESMExports } from 'node:module'; import fs from 'node:fs';
    const read = fs.readFileSync; let times = 0;
    fs.readFileSync = (path, ...rest) => { const text = read(path, ...rest); return String(path) === ${JSON.stringify(file)} ? text + ' '.repeat(times++) : text; };
    syncBuiltinESMExports();`;
  const { status, stderr } = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(code)}`, cli, 'place', file], { encoding: 'utf8' });
  assert.equal(status, 1);
  assert.match(stderr, /changed while/);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).layout, undefined);
});
test('a linked spec stays a link, and nothing is left beside it', () => {
  const folder = mkdtempSync(join(tmp, 'link-'));
  writeFileSync(join(folder, 'real.json'), JSON.stringify(unplaced('newsletter')), { mode: 0o640 });
  // Windows has no such modes, so what counts is that it stays as it was
  const { mode } = statSync(join(folder, 'real.json'));
  symlinkSync('real.json', join(folder, 'link.json'));
  assert.equal(run('place', join(folder, 'link.json')).status, 0);
  assert.deepEqual(readdirSync(folder).toSorted(), ['link.json', 'real.json']);
  assert.ok(lstatSync(join(folder, 'link.json')).isSymbolicLink());
  assert.equal(statSync(join(folder, 'real.json')).mode, mode);
  assert.ok(JSON.parse(readFileSync(join(folder, 'real.json'), 'utf8')).layout.wide);
});
