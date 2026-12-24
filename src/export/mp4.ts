import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../lint/browser.ts';
import { ExportError, type Frames } from './frames.ts';

const BITRATE = 1_000_000;
/** A made-up address: every request to it is answered here, nothing leaves the machine. */
const ORIGIN = 'https://figure.invalid';

function bundle(): string {
  for (let at = dirname(fileURLToPath(import.meta.resolve('mediabunny'))); at !== dirname(at); at = dirname(at)) {
    const file = join(at, 'dist/bundles/mediabunny.mjs');
    if (existsSync(file)) return file;
  }
  throw new ExportError('the mediabunny package has no browser bundle');
}

/** H.264 through the browser's own encoder. */
export async function encodeMp4({ width, height, pngs }: Frames, fps: number): Promise<Buffer> {
  const library = readFileSync(bundle());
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
    const out = await page.evaluate(async ({ width, height, count, fps, bitrate }) => {
      const page = globalThis as any;
      const M = page.mediabunny;
      // the library picks the H.264 level from the size
      if (!(await M.canEncodeVideo('avc', { width, height, bitrate }))) return undefined;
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
    if (out === undefined) throw new ExportError(`this Chrome cannot encode H.264 at ${width}x${height}; try --encoder ffmpeg`);
    return Buffer.from(out, 'base64');
  } finally {
    await browser.close();
  }
}
