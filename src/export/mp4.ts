import type { Page } from 'playwright-core';
import { mediabunnyLibrary } from '../assets.ts';
import { openBrowser } from '../lint/browser.ts';
import { ExportError, type Frames } from './frames.ts';

const BITRATE = 1_000_000;
/** A made-up address: every request to it is answered here, nothing leaves the machine. */
const ORIGIN = 'https://figure.invalid';

type Size = Pick<Frames, 'width' | 'height'>;

/** Runs `work` on a page that holds the library and answers for the images. */
async function onPage<T>(pngs: Buffer[], work: (page: Page) => Promise<T>): Promise<T> {
  let library: Buffer;
  try {
    library = mediabunnyLibrary();
  } catch (e) {
    throw new ExportError((e as Error).message);
  }
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    await page.route(`${ORIGIN}/**`, route => {
      const { pathname } = new URL(route.request().url());
      // loaded by the page itself: an import() written here would be rewritten by the compiler
      if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<script type="module">import * as library from "/mediabunny.mjs"; globalThis.mediabunny = library;</script>' });
      if (pathname === '/mediabunny.mjs') return route.fulfill({ contentType: 'text/javascript', body: library });
      return route.fulfill({ contentType: 'image/png', body: pngs[Number(pathname.slice(1))]! });
    });
    await page.goto(`${ORIGIN}/`);
    return await work(page);
  } finally {
    await browser.close();
  }
}

/** Finds out whether this Chrome can encode the size, before any work is done for it. */
export async function checkMp4({ width, height }: Size): Promise<void> {
  // the library picks the H.264 level from the size
  const able = await onPage([], page => page.evaluate(
    size => (globalThis as any).mediabunny.canEncodeVideo('avc', size) as Promise<boolean>, { width, height, bitrate: BITRATE }));
  if (!able) throw new ExportError(`this Chrome cannot encode H.264 at ${width}x${height}; try --encoder ffmpeg`);
}

/** H.264 through the browser's own encoder. */
export async function encodeMp4({ width, height, pngs }: Frames, fps: number): Promise<Buffer> {
  return onPage(pngs, async tab => {
    const out = await tab.evaluate(async ({ width, height, count, fps, bitrate }) => {
      const page = globalThis as any;
      const M = page.mediabunny;
      const canvas = new page.OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      const output = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() });
      const track = new M.CanvasSource(canvas, { codec: 'avc', bitrate });
      output.addVideoTrack(track, { frameRate: fps });
      await output.start();
      for (let i = 0; i < count; i++) {
        context.drawImage(await page.createImageBitmap(await (await fetch(`/${i}`)).blob()), 0, 0);
        await track.add(i / fps, 1 / fps);
      }
      await output.finalize();
      const bytes = new Uint8Array(output.target.buffer);
      let text = '';
      for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
      return btoa(text);
    }, { width, height, count: pngs.length, fps, bitrate: BITRATE });
    return Buffer.from(out, 'base64');
  });
}
