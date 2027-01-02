import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { openBrowser } from '../src/lint/browser.ts';
import { figureOf } from '../src/lint/lint.ts';
import { placeDraft } from '../src/place/place.ts';
import { fitAdvice } from '../src/render/fit.ts';
import { parseDraft, parseSpec } from '../src/spec/load.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const tmp = mkdtempSync(join(tmpdir(), 'fit-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const read = () => JSON.parse(readFileSync(new URL('./specs/unplaced/support-desk.json', import.meta.url), 'utf8'));
// placed once, without a column, so that the figure is as wide as it likes to be
const placed = placeDraft(parseDraft(read()))!.spec;
/** Too narrow for the figure at full size, wide enough to shrink it into. */
const COLUMN = 800;
let made = 0;
const write = (meta: object, more: object = {}): { file: string; out: string } => {
  const dir = join(tmp, String(made++));
  const file = `${dir}.json`;
  writeFileSync(file, JSON.stringify({ ...placed, ...more, meta: { ...placed.meta, themes: ['light'], ...meta } }));
  return { file, out: dir };
};
const adviceFor = (file: string): string => {
  const spec = parseSpec(JSON.parse(readFileSync(file, 'utf8')));
  return fitAdvice(figureOf(spec), figureOf(spec, 'light', 'narrow'))!;
};
const HINT = '\n"build --format png" makes a picture of each\n';
const pictures = (out: string) => readdirSync(out).filter(f => /\.(scroll|shrink|phone)\.png$/.test(f)).sort();

test('build tells the choices for a figure that is too wide', () => {
  const { file, out } = write({ column: COLUMN });
  const r = run('build', file, '--out', out);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, adviceFor(file) + HINT);
  assert.match(r.stderr, /^the wide figure is \d+ px and the column is 800 px\. Choose with meta\.fit:\n  scroll  .*\n  shrink  .*\n  phone   .*\n"build/);
  assert.ok(existsSync(join(out, 'support-desk.light.svg')));
});
test('place tells them too, after the positions are written', () => {
  const { file } = write({ column: COLUMN }, { layout: { wide: placed.layout.wide } });
  const r = run('place', file);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^placed 12 objects: /);
  assert.equal(r.stderr, adviceFor(file) + HINT);
});
test('nothing is said without a column, or once the choice is made', () => {
  for (const meta of [{}, { column: COLUMN, fit: 'shrink' }, { column: COLUMN, fit: 'phone' }]) {
    const { file, out } = write(meta);
    const r = run('build', file, '--out', out);
    assert.deepEqual([r.status, r.stderr], [0, '']);
  }
});
test('a picture of each choice', { skip: !chrome && 'no installed Chrome' }, () => {
  const { file, out } = write({ column: COLUMN });
  const r = run('build', file, '--out', out, '--format', 'png');
  assert.equal(r.status, 0, r.stderr);
  // the pictures are there, so there is no hint how to get them
  assert.equal(r.stderr, `${adviceFor(file)}\n`);
  assert.deepEqual(pictures(out), ['phone', 'scroll', 'shrink'].map(fit => `support-desk.light.${fit}.png`));
  const spec = parseSpec(JSON.parse(readFileSync(file, 'utf8')));
  const [wide, narrow] = [figureOf(spec).layout, figureOf(spec, 'light', 'narrow').layout];
  const tall = { scroll: wide.height, shrink: (wide.height * COLUMN) / wide.width, phone: narrow.height };
  for (const [fit, height] of Object.entries(tall)) {
    const png = PNG.sync.read(readFileSync(join(out, `support-desk.light.${fit}.png`)));
    assert.equal(png.width, 2 * COLUMN, fit);
    assert.ok(Math.abs(png.height - 2 * height) <= 2, `${fit}: ${png.height}`);
  }
  assert.ok(r.stdout.includes('support-desk.light.scroll.png'));
});
test('the choice made is the one picture', { skip: !chrome && 'no installed Chrome' }, () => {
  const { file, out } = write({ column: COLUMN, fit: 'shrink' });
  const r = run('build', file, '--out', out, '--format', 'png');
  assert.deepEqual([r.status, r.stderr], [0, '']);
  assert.deepEqual(readdirSync(out).sort(), ['support-desk.light.narrow.png', 'support-desk.light.png', 'support-desk.light.shrink.png']);
});
test('a figure without a column gets no extra picture', { skip: !chrome && 'no installed Chrome' }, () => {
  const { file, out } = write({});
  const r = run('build', file, '--out', out, '--format', 'png');
  assert.deepEqual([r.status, r.stderr, pictures(out)], [0, '', []]);
});
