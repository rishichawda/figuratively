import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openBrowser } from '../src/lint/browser.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { pictureSnippet } from '../src/render/describe.ts';
import { choices, fitAdvice, servedFrom, shrunkType, tooWide } from '../src/render/fit.ts';
import { renderSvg } from '../src/render/svg.ts';
import { unmoving } from '../src/render/still.ts';
import { parseSpec } from '../src/spec/load.ts';
import type { Fit, Spec } from '../src/spec/types.ts';
import { spec as lab } from './helpers.ts';

const made = (meta: object = {}): Spec => parseSpec({ ...lab(), meta: { ...lab().meta, motion: 'none', ...meta } });
const both = (spec: Spec) => [figureOf(spec), figureOf(spec, 'light', 'narrow')] as const;
const snippet = (meta?: object) => pictureSnippet(...both(made(meta)), 'light');
const FITS: Fit[] = ['scroll', 'shrink', 'phone'];

test('a figure is too wide when its text would be too small in the column', () => {
  const [wide] = both(made());
  assert.equal(tooWide(wide), false);
  assert.equal(tooWide(figureOf(made({ column: servedFrom(wide) }))), false);
  assert.equal(tooWide(figureOf(made({ column: servedFrom(wide) - 1 }))), true);
});
test('fit changes nothing where the figure fits', () => {
  for (const fit of FITS) {
    assert.equal(snippet({ fit }), snippet());
    assert.equal(snippet({ fit, column: 2000 }), snippet({ column: 2000 }));
  }
});
test('a figure that is too wide is served as its fit says', () => {
  const { width, height } = figureOf(made()).layout;
  const size = `width="${Math.round(width)}" height="${Math.round(height)}"`;
  const phone = `width="320" height="${Math.round(both(made())[1].layout.height)}"`;
  const alt = lab().meta.alt.replaceAll('&', '&amp;');
  const picture = (style: string) => `<a href="scale-out-lab.light.svg"><picture>
  <source media="(max-width: 759px)" srcset="scale-out-lab.light.narrow.svg" ${phone}>
  <img src="scale-out-lab.light.svg" ${size} alt="${alt}" style="${style}">
</picture></a>`;
  assert.equal(snippet({ column: 720, fit: 'scroll', title: 'One "big" <lab>' }),
    `<div style="overflow-x: auto" tabindex="0" role="region" aria-label="One &quot;big&quot; &lt;lab&gt;, scrolls sideways">${picture('max-width: none')}</div>\n`);
  assert.equal(snippet({ column: 720, fit: 'shrink' }), `${picture('max-width: 100%; height: auto')}\n`);
  assert.equal(snippet({ column: 720, fit: 'phone' }), `<a href="scale-out-lab.light.svg"><img src="scale-out-lab.light.narrow.svg" ${phone} alt="${alt}"></a>\n`);
});
test('a moving figure keeps its still sources with every fit', () => {
  for (const fit of FITS) {
    const html = snippet({ column: 720, fit, motion: 'flow' });
    assert.match(html, /<source media="\(prefers-reduced-motion: reduce\)" srcset="[^"]*\.still\.svg"/);
    assert.equal(/max-width: 759px\) and \(prefers-reduced-motion: reduce\)/.test(html), fit !== 'phone');
  }
});

test('the choices come with their numbers', () => {
  const [wide, narrow] = both(made({ column: 720 }));
  const { width } = wide.layout;
  assert.deepEqual(choices(wide, narrow), [
    { fit: 'scroll', says: `full size in a box that scrolls sideways; ${Math.round((720 / width) * 100)}% is visible at first` },
    { fit: 'shrink', says: `the whole figure, made smaller; the smallest text shows at ${shrunkType(wide).toFixed(1)} px` },
    { fit: 'phone', says: `the phone figure, ${Math.round(narrow.layout.height)} px tall` },
  ]);
  assert.equal(fitAdvice(wide, narrow), `the wide figure is ${Math.round(width)} px and the column is 720 px. Choose with meta.fit:
${choices(wide, narrow).map(({ fit, says }) => `  ${fit.padEnd(6)}  ${says}`).join('\n')}`);
});
test('there is no advice when the figure fits or the choice is made', () => {
  assert.equal(fitAdvice(...both(made())), undefined);
  assert.equal(fitAdvice(...both(made({ column: 2000 }))), undefined);
  for (const fit of FITS) assert.equal(fitAdvice(...both(made({ column: 720, fit }))), undefined);
});
test('shrink is offered down to 7.5 px and refused below', () => {
  const free = figureOf(made());
  // the column in which the smallest text is just 7.5 px
  const column = Math.ceil((7.5 * servedFrom(free)) / 13);
  const [enough, below] = [made({ column, fit: 'shrink' }), made({ column: column - 2, fit: 'shrink' })];
  assert.ok(shrunkType(figureOf(enough)) >= 7.5 && shrunkType(figureOf(below)) < 7.5);
  assert.ok(choices(...both(enough)).some(c => c.fit === 'shrink'));
  assert.deepEqual(lint(enough), []);
  assert.ok(!choices(...both(below)).some(c => c.fit === 'shrink'));
  assert.deepEqual(lint(below).map(f => [f.gate, /7\.4 px.*7\.5 px is the minimum/.test(f.message)]), [['type', true]]);
  assert.deepEqual(lint(made({ column: column - 2, fit: 'scroll' })), []);
});

test('every fit keeps the page as wide as the window', async (t: TestContext) => {
  const browser = await openBrowser().catch(() => undefined);
  if (!browser) return t.skip('no installed Chrome');
  t.after(() => browser.close());
  const dir = mkdtempSync(join(tmpdir(), 'fit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const spec = made({ column: 720 });
  for (const [name, variant] of [['', 'wide'], ['.narrow', 'narrow']] as const) {
    const svg = await renderSvg(spec, 'light', variant);
    writeFileSync(join(dir, `scale-out-lab.light${name}.svg`), svg);
    writeFileSync(join(dir, `scale-out-lab.light${name}.still.svg`), unmoving(svg) ?? svg);
  }
  const width = Math.round(figureOf(spec).layout.width);
  for (const fit of FITS) {
    const file = join(dir, `${fit}.html`);
    writeFileSync(file, `<!doctype html><style>img { max-width: 100% } main { max-width: 720px; margin: 0 auto; padding: 0 16px }</style><main><p>Text.</p>${snippet({ column: 720, fit })}</main>`);
    for (const window of [1200, 390]) {
      const page = await browser.newPage({ viewport: { width: window, height: 800 } });
      await page.goto(pathToFileURL(file).href);
      const seen = await page.evaluate(async () => {
        const doc = (globalThis as any).document;
        const img = doc.querySelector('img');
        await img.decode();
        return { page: doc.documentElement.scrollWidth, src: img.currentSrc as string, img: Math.round(img.getBoundingClientRect().width) };
      });
      assert.ok(seen.page <= window, `${fit} at ${window}: the page is ${seen.page} px wide`);
      const wide = window === 1200 && fit !== 'phone';
      assert.ok(seen.src.endsWith(wide ? 'lab.light.svg' : 'lab.light.narrow.svg'), `${fit} at ${window}: ${seen.src}`);
      assert.equal(seen.img, !wide ? 320 : fit === 'scroll' ? width : 720);
      if (wide && fit === 'scroll') {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => (globalThis as any).document.activeElement.getAttribute('role')), 'region');
        for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight', { delay: 60 });
        await page.waitForFunction(() => (globalThis as any).document.querySelector('[role=region]').scrollLeft > 40, undefined, { timeout: 5000 });
      }
      await page.close();
    }
  }
});
