import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from 'playwright-core';
import { openBrowser } from '../src/lint/browser.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { description, pictureSnippet } from '../src/render/describe.ts';
import { servedFrom } from '../src/render/fit.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { textWidth } from '../src/text/measure.ts';
import { wrap } from '../src/text/wrap.ts';
import { spec } from './helpers.ts';

const NOTES = [{ node: 'client', text: 'curl sends one request after another.' }, { node: 'redis', text: 'Every app counts hits in one shared cache.' }];
const noted = (notes = NOTES) => parseSpec({ ...spec(), notes });
type B = { x: number; y: number; w: number; h: number };
const gap = (a: B, b: B) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);

test('wrapped lines fit', () => {
  for (const line of wrap(NOTES[1]!.text.repeat(4), 'sans500', 14, 200)) assert.ok(textWidth(line, 'sans500', 14) <= 200, line);
});
test('notes pass every gate and are numbered above their objects', () => {
  assert.deepEqual(lint(noted()), []);
  const { layout } = figureOf(noted());
  assert.deepEqual(layout.notes!.map(n => [n.number, n.node]), [[1, 'client'], [2, 'redis']]);
  for (const n of layout.notes!) assert.ok(n.box.y + n.box.h < layout.nodes.get(n.node)!.art.y);
});
test('a very long note keeps 16 px from everything', () => {
  const long = noted([{ node: 'client', text: 'one request after another '.repeat(12) }, NOTES[1]!]);
  assert.deepEqual(lint(long), []);
  const { layout } = figureOf(long);
  for (const note of layout.notes!)
    for (const node of layout.nodes.values()) {
      const others = node.id === note.node ? [node.art] : [node.box];
      for (const b of others) assert.ok(gap(note.box, b) >= 16 - 1e-6, `${note.number} and ${node.id}`);
    }
});
test('narrow figures list the notes and mark the objects', async () => {
  const { layout } = figureOf(noted(), 'light', 'narrow');
  assert.equal(layout.markers!.length, 2);
  const bottom = Math.max(...[...layout.nodes.values(), ...layout.groups.values()].map(v => v.box.y + v.box.h));
  for (const n of layout.notes!) assert.ok(n.box.y >= bottom + 16 - 1e-6);
  const svg = await renderSvg(noted(), 'light', 'narrow');
  assert.match(svg, /id="note-1"/);
  assert.match(svg, /id="note-2"/);
});
test('a note needs a real node and text', () => {
  assert.throws(() => noted([{ node: 'nope', text: 'x' }]), { name: 'SpecError', message: /nope/ });
  assert.throws(() => noted([NOTES[0]!, NOTES[0]!]), { name: 'SpecError', message: /two notes/ });
  assert.ok(lint(noted([{ node: 'client', text: ' ' }])).some(f => f.gate === 'cues'));
});
test('the picture snippet breaks where the wide text reaches 13 px', () => {
  const wide = figureOf(noted());
  const narrow = figureOf(noted(), 'light', 'narrow');
  const from = servedFrom(wide);
  assert.ok(from > 720 && from <= wide.layout.width);
  assert.match(pictureSnippet(wide, narrow, 'light'), new RegExp(`media="\\(max-width: ${from + 39}px\\)"`));
  // a column the wide figure never fits gets the narrow figure only
  const boxed = figureOf(parseSpec({ ...spec(), meta: { ...spec().meta, column: 720 } }));
  const only = pictureSnippet(boxed, narrow, 'light');
  assert.doesNotMatch(only, /max-width/);
  assert.match(only, /<img src="scale-out-lab\.light\.narrow\.svg"/);
});
test('the description names every node, edge and note', () => {
  const s = noted();
  const text = description(s);
  for (const n of s.nodes) assert.ok(text.includes(n.title), n.title);
  for (const e of s.edges) assert.ok(text.includes(e.label), e.label);
  for (const n of NOTES) assert.ok(text.includes(n.text));
  assert.ok(text.includes(s.meta.alt));
});
test('build writes the snippet and the description', () => {
  const dir = mkdtempSync(join(tmpdir(), 'figure-'));
  writeFileSync(join(dir, 's.json'), JSON.stringify({ ...spec(), notes: NOTES }));
  execFileSync('node', ['src/cli.ts', 'build', join(dir, 's.json'), '--out', dir]);
  assert.match(readFileSync(join(dir, 'scale-out-lab.light.html'), 'utf8'), /<picture>/);
  assert.match(readFileSync(join(dir, 'scale-out-lab.md'), 'utf8'), /^# /);
});
test('the snippet gives whole pixels', () => {
  const wide = figureOf(parseSpec(JSON.parse(readFileSync('test/specs/request-path.json', 'utf8'))));
  assert.notEqual(wide.layout.width, Math.round(wide.layout.width));
  const html = pictureSnippet(wide, figureOf(wide.spec, 'light', 'narrow'), 'light');
  for (const [, size] of html.matchAll(/(?:width|height)="([^"]*)"/g)) assert.match(size!, /^\d+$/);
});
test('a moving figure offers a still one to readers who ask for less motion', async (t: TestContext) => {
  const browser = await openBrowser().catch(() => undefined);
  if (!browser) return t.skip('no installed Chrome');
  t.after(() => browser.close());
  for (const [column, narrowOnly] of [[2000, false], [400, true]] as const) {
    const dir = mkdtempSync(join(tmpdir(), 'figure-'));
    const s = spec();
    writeFileSync(join(dir, 's.json'), JSON.stringify({ ...s, meta: { ...s.meta, motion: 'flow', column } }));
    execFileSync('node', ['src/cli.ts', 'build', join(dir, 's.json'), '--out', dir]);
    for (const [width, reducedMotion, file] of [
      [1600, 'no-preference', narrowOnly ? 'light.narrow.svg' : 'light.svg'], [1600, 'reduce', narrowOnly ? 'light.narrow.still.svg' : 'light.still.svg'],
      [390, 'no-preference', 'light.narrow.svg'], [390, 'reduce', 'light.narrow.still.svg'],
    ] as const) {
      const page: Page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion });
      await page.goto(pathToFileURL(join(dir, 'scale-out-lab.light.html')).href);
      const shown = await page.evaluate(() => { const img = (globalThis as any).document.querySelector('img'); return img.decode().then(() => img.currentSrc as string); });
      assert.ok(shown.endsWith(`/scale-out-lab.${file}`), `${width} px, ${reducedMotion}: ${shown}`);
      // an SVG inside an image follows the system's setting, not the page's, so the file is opened by itself
      await page.goto(shown);
      const pictures = [await page.screenshot(), (await page.waitForTimeout(700), await page.screenshot())];
      assert.equal(pictures[0]!.equals(pictures[1]!), reducedMotion === 'reduce', `${width} px, ${reducedMotion}`);
      await page.close();
    }
  }
});
test('a still figure has no second copy', () => {
  const dir = mkdtempSync(join(tmpdir(), 'figure-'));
  const s = spec();
  writeFileSync(join(dir, 's.json'), JSON.stringify({ ...s, meta: { ...s.meta, motion: 'none' } }));
  execFileSync('node', ['src/cli.ts', 'build', join(dir, 's.json'), '--out', dir]);
  assert.deepEqual(readdirSync(dir).filter(f => f.includes('still')), []);
  assert.doesNotMatch(readFileSync(join(dir, 'scale-out-lab.light.html'), 'utf8'), /reduced-motion/);
});
