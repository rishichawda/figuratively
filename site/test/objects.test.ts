import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import pack from 'figuratively-icons/icons.json' with { type: 'json' };
import site from '../package.json' with { type: 'json' };
import generator from '../../package.json' with { type: 'json' };
import { build, serve } from './serve.ts';

const names = Object.keys(pack.icons);
const dist = build();
const html = () => readFileSync(join(dist, 'reference/objects/index.html'), 'utf8');
const text = (fragment: string) => fragment.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const cards = () => new Map([...html().matchAll(/<li data-object="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)].map(m => [m[1]!, m[2]!]));

test('the page lists every object once, under the heading of its area', () => {
  assert.ok(existsSync(join(dist, 'reference/objects/index.html')), 'no page at /reference/objects/');
  const listed = [...html().matchAll(/<li data-object="([^"]+)"/g)].map(m => m[1]!);
  assert.deepEqual([...listed].sort(), [...names].sort());
  const headings = [...html().matchAll(/<h2[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)].map(m => [m[1]!, text(m[2]!)] as const);
  const areas = new Map<string, number>();
  for (const { area } of Object.values(pack.icons)) areas.set(area, (areas.get(area) ?? 0) + 1);
  assert.equal(areas.size, 19);
  assert.deepEqual(headings.filter(([id]) => areas.has(id)).map(([id, title]) => [id, title]),
    [...areas].map(([area, count]) => [area, `${area[0]!.toUpperCase()}${area.slice(1)} ${count}`]));
});

test('an object says what it stands for and how many texts fit inside', () => {
  assert.match(text(cards().get('database')!), /^database stored records Has room for 1 text$/);
  assert.match(text(cards().get('checklist')!), /^checklist steps to be done Has room for 3 texts$/);
  assert.match(text(cards().get('banana')!), /^banana [^.]+$/);
  assert.doesNotMatch(text(cards().get('banana')!), /room for/);
});

test('the pages name the number of objects there is, and link to the place to search them', () => {
  assert.match(text(html()), new RegExp(`These are the ${names.length} objects you can use in a figure`));
  assert.match(html(), /<a href="https:\/\/icons\.figuratively\.dev"[^>]*>icons\.figuratively\.dev<\/a>/);
  const guide = readFileSync(join(dist, 'write-a-spec/index.html'), 'utf8');
  assert.match(guide, new RegExp(`<a href="/reference/objects/">${names.length} objects</a>`));
});

test('the site shows the pack that the generator draws from', () => {
  assert.equal(site.dependencies['figuratively-icons'], generator.dependencies['figuratively-icons']);
});

test('the menu of the docs has it after the spec fields', () => {
  const links = [...readFileSync(join(dist, 'quickstart/index.html'), 'utf8').matchAll(/<a href="([^"]+)"[^>]*>\s*<span[^>]*>([^<]+)<\/span>/g)].map(m => m[1]);
  assert.equal(links[links.indexOf('/reference/spec/') + 1], '/reference/objects/');
});

test('the page itself is small: each drawing is a file that loads when it is near', () => {
  assert.ok(html().length < 700_000, `${html().length} bytes`);
  const pictures = [...html().matchAll(/<img[^>]*data-drawing[^>]*>/g)].map(m => m[0]);
  assert.equal(pictures.length, 2 * names.length);
  for (const picture of pictures) {
    assert.match(picture, / loading="lazy"/);
    const src = / src="([^"]+)"/.exec(picture)![1]!;
    assert.ok(!src.startsWith('data:'), 'a drawing is written into the page');
    assert.ok(existsSync(join(dist, src)), src);
  }
});

const chrome: Browser | undefined = await chromium.launch({ channel: 'chrome' }).catch(() => undefined);

describe('in a browser', { skip: chrome ? false : 'no installed Chrome' }, () => {
  let served: Awaited<ReturnType<typeof serve>>;
  before(async () => { served = await serve(dist); });
  after(async () => { served?.close(); await chrome!.close(); });
  const open = async (options: Parameters<Browser['newPage']>[0] = {}): Promise<Page> => {
    const page = await chrome!.newPage({ viewport: { width: 1280, height: 800 }, ...options });
    await page.goto(`${served.url}reference/objects/`, { waitUntil: 'networkidle' });
    return page;
  };

  test('never scrolls sideways, and no name is cut off', async () => {
    for (const width of [320, 390, 768, 1280]) {
      const page = await open({ viewport: { width, height: 800 } });
      assert.ok(await page.evaluate(() => (globalThis as any).document.documentElement.scrollWidth) <= width, `${width} px`);
      const cut = await page.$$eval('[data-object]', all => all.filter((card: any) => card.scrollWidth > card.clientWidth + 1).map((card: any) => card.dataset.object));
      assert.deepEqual(cut, [], `${width} px`);
      await page.close();
    }
  });

  test('a first look loads a part of the drawings, in the colours of the theme', async () => {
    for (const [colorScheme, folder] of [['light', 'on-light'], ['dark', 'on-dark']] as const) {
      const page = await chrome!.newPage({ viewport: { width: 1280, height: 800 }, colorScheme });
      let asked = 0;
      page.on('request', request => { if (request.url().endsWith('.svg')) asked++; });
      await page.goto(`${served.url}reference/objects/`, { waitUntil: 'networkidle' });
      assert.ok(asked < names.length / 2, `${asked} drawings`);
      const seen = await page.$$eval('[data-drawing]', all => [...new Set(all.filter((image: any) => image.checkVisibility()).map((image: any) => image.className))]);
      assert.equal(seen.length, 1);
      assert.match(seen[0]!, new RegExp(folder));
      assert.ok(await page.$eval(`[data-object="agent"] .${folder}`, (image: any) => image.complete && image.naturalWidth > 0));
      await page.close();
    }
  });
});
