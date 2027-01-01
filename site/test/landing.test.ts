import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, type Browser, type Page } from 'playwright-core';
import landing from '../src/data/landing.json' with { type: 'json' };
import { build, serve } from './serve.ts';

const chrome: Browser | undefined = await chromium.launch({ channel: 'chrome' }).catch(() => undefined);

describe('the landing page', { skip: chrome ? false : 'no installed Chrome' }, () => {
  let site: Awaited<ReturnType<typeof serve>>;
  before(async () => { site = await serve(build()); });
  after(async () => { site?.close(); await chrome!.close(); });

  const open = async (options: Parameters<Browser['newPage']>[0] = {}): Promise<Page> => {
    const page = await chrome!.newPage({ viewport: { width: 1280, height: 800 }, ...options });
    await page.goto(site.url, { waitUntil: 'networkidle' });
    return page;
  };
  /** Lazy images load once they are scrolled to, as a reader would. */
  const loaded = (page: Page) => page.evaluate(async () => {
    const doc = (globalThis as any).document;
    for (const image of doc.querySelectorAll('.landing img[data-gallery]')) {
      if (!image.checkVisibility()) continue;
      image.scrollIntoView({ block: 'center' });
      await image.decode();
    }
    (globalThis as any).scrollTo(0, 0);
  });
  /** Gallery images the reader can see, by the address the browser chose. */
  const shown = (page: Page) => page.$$eval('img[data-gallery]', images => images
    .filter((image: any) => image.checkVisibility())
    .map((image: any) => image.currentSrc as string));

  test('says the headline and shows how to install on the first screen', async () => {
    const page = await open();
    assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), 'Describe it. Your agent draws it.');
    const box = await page.getByText('/plugin install figuratively@figuratively').first().boundingBox();
    assert.ok(box!.y + box!.height <= 800, `the install command ends at ${box!.y + box!.height}`);
    await page.close();
  });

  test('never scrolls sideways', async () => {
    for (const width of [320, 390, 1280]) {
      const page = await open({ viewport: { width, height: 800 } });
      assert.ok(await page.evaluate(() => (globalThis as any).document.documentElement.scrollWidth) <= width, `${width} px`);
      await page.close();
    }
  });

  test('shows the whole site name beside the menu at every width', async () => {
    for (const width of [320, 390, 416, 417, 801, 900, 1280]) {
      const page = await open({ viewport: { width, height: 800 } });
      const cut = await page.locator('.site-title span').evaluate((name: any) => name.scrollWidth - name.clientWidth);
      const box = await page.locator('.site-title span').boundingBox();
      const menu = await page.getByRole('navigation', { name: 'Site' }).boundingBox();
      assert.ok(cut <= 1, `${width} px: ${cut} px of the name is cut off`);
      assert.ok(box!.x + box!.width <= menu!.x, `${width} px: the name runs into the links`);
      assert.ok(menu!.x + menu!.width <= width, `${width} px: the links leave the screen`);
      assert.ok(await page.getByRole('link', { name: 'Icons', exact: true }).isVisible(), `${width} px: no link to the icons`);
      await page.close();
    }
  });

  test('moves nothing by itself for a reader who asked for less motion', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('video[autoplay]').count(), 0);
    assert.ok(await page.$$eval('video', videos => videos.every((video: any) => video.paused)));
    await page.locator('label[for="out-gif"]').click();
    await loaded(page);
    const gif = await page.locator('.pane-gif img[data-gallery]:visible').evaluate((image: any) => image.currentSrc);
    assert.match(gif, /\.svg$/);
    await page.close();
  });

  test('draws its figures in the theme the toggle picked, whatever the system says', async () => {
    const page = await open({ colorScheme: 'light' });
    await page.locator('starlight-theme-select select').first().selectOption('dark');
    for (const tab of ['svg', 'phone', 'gif']) {
      await page.locator(`label[for="out-${tab}"]`).click();
      await loaded(page);
      const sources = await shown(page);
      assert.ok(sources.length > 3, tab);
      for (const source of sources) assert.match(source, /\.dusk\./, source);
    }
    await page.close();
  });

  test('has output tabs a keyboard can reach and switch', async () => {
    const page = await open();
    await page.locator('#out-svg').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => (globalThis as any).document.activeElement.id), 'out-phone');
    assert.ok(await page.locator('.pane-phone').isVisible());
    assert.notEqual(await page.locator('label[for="out-phone"]').evaluate(label => (globalThis as any).getComputedStyle(label).outlineStyle), 'none');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    assert.match(await page.evaluate(() => (globalThis as any).document.activeElement.id), /^out-/);
    await page.close();
  });

  test('switches the hero figure from the pills under it', async () => {
    const page = await open();
    const demo = page.locator('.demo');
    const seen = () => demo.locator('img[data-gallery]:visible, video:visible').evaluateAll(
      (shown: any[]) => shown.map(element => (element.currentSrc || element.src).split('/').pop().replace(/\.[\w-]{8}(?=\.\w+$)/, '')));
    for (const [key, file] of [['svg', 'agent-tools.light.svg'], ['phone', 'agent-tools.light.narrow.svg'], ['mp4', 'agent-tools.light.mp4'], ['gif', 'agent-tools.light.gif']]) {
      const height = (await demo.boundingBox())!.height;
      await demo.locator(`label[for="hero-${key}"]`).click();
      await loaded(page);
      assert.deepEqual(await seen(), [file]);
      assert.equal((await demo.boundingBox())!.height, height, `the card jumps at ${key}`);
    }
    await page.close();
  });

  const sideParts = (page: Page) => page.$$eval('.backdrop .part', parts => parts.filter((part: any) => part.checkVisibility()).length);

  test('shows what it can draw first, then where it goes, phones and how it works', async () => {
    const page = await open();
    assert.deepEqual(await page.$$eval('.landing h2', (all: any[]) => all.map(h => h.textContent.trim())),
      [landing.examples, landing.outputs, landing.phones, landing.how, landing.closing].map(section => section.title));
    await page.close();
  });

  test('never cuts a side part off at the edge', async () => {
    for (const width of [1425, 1440, 1600]) {
      const page = await open({ viewport: { width, height: 900 } });
      const cut = await page.$$eval('.backdrop .part', (all: any[]) => all.filter(p => p.checkVisibility())
        .map(p => p.getBoundingClientRect()).filter(r => r.left < 0 || r.right > (globalThis as any).innerWidth).length);
      assert.equal(cut, 0, `${width} px`);
      await page.close();
    }
  });

  test('wires parts into the side margins of a wide screen, clear of the content', async () => {
    const page = await open({ viewport: { width: 1440, height: 900 } });
    assert.ok(await sideParts(page) > 20);
    const covered = await page.evaluate(() => {
      const doc = (globalThis as any).document;
      const boxes = (selector: string) => [...doc.querySelectorAll(selector)].map((e: any) => e.getBoundingClientRect()).filter((r: any) => r.width);
      const content = boxes('.landing .card, .landing .term, .landing .phone, .landing .install, .landing h2, .landing .title p');
      return boxes('.backdrop .part').flatMap((p: any) => content
        .filter((c: any) => p.left < c.right && p.right > c.left && p.top < c.bottom && p.bottom > c.top)
        .map((c: any) => `${Math.round(p.left)},${Math.round(p.top)} over ${Math.round(c.left)},${Math.round(c.top)}`));
    });
    assert.deepEqual(covered, []);
    await page.close();
  });

  test('keeps only the faint parts where there is no margin, and none on a phone', async () => {
    for (const [width, faint] of [[1280, true], [390, false]] as const) {
      const page = await open({ viewport: { width, height: 800 } });
      assert.equal(await sideParts(page), 0, `${width} px`);
      const shown = await page.$$eval('.backdrop .drift', parts => parts.filter((part: any) => part.checkVisibility()).length);
      assert.equal(shown > 0, faint, `${width} px: ${shown}`);
      await page.close();
    }
  });

  test('holds the whole backdrop still for a reader who asked for less motion', async () => {
    const running = async (reducedMotion: 'reduce' | 'no-preference') => {
      const page = await open({ viewport: { width: 1440, height: 900 }, reducedMotion });
      const count = await page.evaluate(() => (globalThis as any).document.getAnimations().filter((a: any) => a.effect.target.closest('.backdrop')).length);
      await page.close();
      return count;
    };
    assert.equal(await running('reduce'), 0);
    assert.ok(await running('no-preference') > 20);
  });

  test('lets a reader scroll a figure that is taller than its phone frame', async () => {
    const page = await open();
    await loaded(page);
    const frames = await page.$$eval('.phone > div', (all: any[]) => all.filter(f => f.checkVisibility() && f.scrollHeight > f.clientHeight + 1 && !f.closest('.bad'))
      .map(f => [(globalThis as any).getComputedStyle(f).overflowY, f.tabIndex]));
    assert.ok(frames.length >= 1);
    for (const frame of frames) assert.deepEqual(frame, ['auto', 0]);
    await page.close();
  });

  test('gives a phone the narrow drawing of every figure it shows', async () => {
    const page = await open({ viewport: { width: 390, height: 800 } });
    for (const key of ['svg', 'gif', 'mono']) {
      await page.locator(`label[for="out-${key}"]`).click();
      await loaded(page);
      const sources = await page.$$eval(`.pane-${key} img, .cards img, .hero-gif img`, (all: any[]) => all
        .filter(i => i.checkVisibility()).map(i => (i.scrollIntoView(), i.currentSrc || i.src)));
      for (const source of sources) assert.match(source, /\.narrow/, `${key}: ${source}`);
    }
    await page.close();
  });

  test('shows the examples in full rows, wide enough to read', async () => {
    const page = await open();
    await loaded(page);
    const cards = await page.$$eval('.cards .card', (all: any[]) => all.map(c => ({ top: Math.round(c.getBoundingClientRect().top), width: c.getBoundingClientRect().width })));
    const rows = Map.groupBy(cards, c => c.top);
    assert.ok([...rows.values()].every(row => row.length === rows.values().next().value!.length), JSON.stringify(cards));
    assert.ok(cards.every(c => c.width >= 480), JSON.stringify(cards));
    await page.close();
  });

  test('shows one example at a time on a phone, whole, and all of them on a wide screen', async () => {
    const cards = (page: Page) => page.$$eval('.cards .card', (all: any[]) => all.filter(c => c.checkVisibility())
      .map(c => c.querySelector('.words p').textContent));
    const prompts = landing.examples.items.map(item => item.prompt);
    for (const width of [390, 320]) {
      const phone = await open({ viewport: { width, height: 844 } });
      assert.deepEqual(await cards(phone), prompts.slice(0, 1));
      for (const item of landing.examples.items) {
        await phone.locator('#examples label', { hasText: item.kind }).click();
        await loaded(phone);
        assert.deepEqual(await cards(phone), [item.prompt]);
        const cut = await phone.$$eval('.cards .stage', (all: any[]) => all
          .filter(s => s.checkVisibility() && (s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1)).length);
        assert.equal(cut, 0, `${item.kind} is cut off at ${width} px`);
      }
      await phone.locator('#examples input:checked').focus();
      await phone.keyboard.press('ArrowLeft');
      assert.deepEqual(await cards(phone), [prompts.at(-2)]);
      await phone.close();
    }
    const wide = await open();
    assert.deepEqual(await cards(wide), prompts);
    assert.equal(await wide.$$eval('#examples label, #examples input', (all: any[]) => all.filter(e => e.checkVisibility()).length), 0);
    await wide.close();
  });

  test('fetches a hidden animation only when a reader opens it', async () => {
    const context = await chrome!.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const asked: string[] = [];
    page.on('request', request => asked.push(request.url().split('/').pop()!));
    await page.goto(site.url, { waitUntil: 'networkidle' });
    assert.deepEqual(asked.filter(name => /\.gif$/.test(name) && !/^agent-tools\.light\./.test(name)), []);
    await context.close();
  });

  test('stops everything that moves when the reader presses pause, and starts it again', async () => {
    const page = await open({ viewport: { width: 1600, height: 900 } });
    const moving = () => page.evaluate(() => {
      const doc = (globalThis as any).document;
      const images = [...doc.querySelectorAll('.landing img')].filter((i: any) => i.checkVisibility());
      return {
        running: doc.getAnimations().filter((a: any) => a.playState === 'running').length,
        gifs: images.filter((i: any) => /\.gif$/.test(i.currentSrc)).length,
        live: images.filter((i: any) => /\/(part-|agent-tools\.)[^/]*\.svg$/.test(i.currentSrc || i.src)).length,
      };
    });
    await loaded(page);
    const before = await moving();
    assert.ok(before.running > 0 && before.gifs > 0 && before.live > 0, JSON.stringify(before));
    await page.getByRole('button', { name: 'Pause motion' }).click();
    await page.waitForTimeout(300);
    assert.deepEqual(await moving(), { running: 0, gifs: 0, live: 0 });
    // and the screen itself holds still
    const frame = await page.screenshot();
    await page.waitForTimeout(1500);
    assert.ok(frame.equals(await page.screenshot()), 'something still moves');
    await page.getByRole('button', { name: 'Play motion' }).click();
    await page.waitForTimeout(300);
    assert.deepEqual(await moving(), before);
    await page.close();
  });

  test('gives a reader who asked for less motion the still copy of every moving drawing', async () => {
    // not every browser tells a drawing inside an image what the reader asked for
    const page = await open({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' });
    await loaded(page);
    const moving = await page.$$eval('.landing img', (all: any[]) => all.filter(i => i.checkVisibility())
      .map(i => i.currentSrc || i.src).filter(at => /\/(part-|agent-tools\.)[^/]*\.svg$/.test(at)));
    assert.deepEqual(moving, []);
    await page.close();
  });

  test('has no pause button for a reader who already asked for less motion', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('.landing .motion:visible').count(), 0);
    await page.close();
  });

  test('offers the theme switch on a phone', async () => {
    const page = await open({ viewport: { width: 320, height: 800 } });
    assert.ok(await page.locator('starlight-theme-select select:visible').count() === 1);
    await page.close();
  });

  test('names every figure and gives every video controls', async () => {
    const page = await open();
    assert.ok(await page.locator('img[data-gallery]').count() > 8);
    assert.equal(await page.locator('img[data-gallery]:not([alt]), img[data-gallery][alt=""]').count(), 0);
    assert.equal(await page.locator('video:not([controls])').count(), 0);
    await page.close();
  });
});
