import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { frames, type Frames } from '../src/export/frames.ts';
import { encodeGif } from '../src/export/gif.ts';
import { encodeMp4 } from '../src/export/mp4.ts';
import { openBrowser } from '../src/lint/browser.ts';

const solid = (rgb: [number, number, number]): Buffer => {
  const png = new PNG({ width: 4, height: 4 });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([...rgb, 255], i);
  return PNG.sync.write(png);
};
const two: Frames = { width: 4, height: 4, pngs: [solid([255, 255, 255]), solid([255, 255, 255]), solid([22, 128, 92])] };

/** Image descriptors in a GIF, found by walking its blocks. */
function frameCount(gif: Buffer): number {
  const table = (flags: number) => (flags & 0x80 ? 3 * (2 << (flags & 7)) : 0);
  let at = 13 + table(gif[10]!), count = 0;
  const skip = () => { while (gif[at]) at += gif[at]! + 1; at++; };
  while (gif[at] !== 0x3b) {
    if (gif[at] === 0x21) { at += 2; skip(); continue; }
    count++;
    at += 10 + table(gif[at + 9]!) + 1;
    skip();
  }
  return count;
}

test('a gif keeps every frame, repeats exactly and holds colours of later frames', () => {
  const gif = encodeGif(two, 20);
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
  assert.equal(frameCount(gif), 3);
  assert.ok(gif.equals(encodeGif(two, 20)));
  const table = gif.subarray(13, 13 + 3 * (2 << (gif[10]! & 7)));
  assert.ok([...Array(table.length / 3).keys()].some(i => Math.abs(table[3 * i]! - 22) < 9 && Math.abs(table[3 * i + 1]! - 128) < 9));
});
test('an mp4 plays for one cycle', async (t: TestContext) => {
  if (!(await openBrowser().then(async b => (await b.close(), true), () => false))) return t.skip('no installed Chrome');
  const film = await frames(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><style>@keyframes m{to{opacity:0}}rect{animation:m 1s linear infinite}</style><rect width="64" height="64" fill="#333"/></svg>`, 1);
  const mp4 = await encodeMp4(film, 20);
  assert.equal(mp4.subarray(4, 8).toString(), 'ftyp');
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    const duration = await page.evaluate(data => new Promise<number>((done, fail) => {
      const video = (globalThis as any).document.createElement('video');
      video.onloadedmetadata = () => done(video.duration);
      video.onerror = () => fail(new Error('not playable'));
      video.src = `data:video/mp4;base64,${data}`;
    }), mp4.toString('base64'));
    assert.ok(Math.abs(duration - 1) < 0.1, String(duration));
  } finally {
    await browser.close();
  }
});
test('a gif keeps the near-white steps of a soft shadow apart', () => {
  const steps = [255, 252, 249, 246];
  const png = new PNG({ width: 8, height: 8 });
  for (let i = 0; i < 64; i++) png.data.set([steps[i % 4]!, steps[i % 4]!, steps[i % 4]!, 255], i * 4);
  const gif = encodeGif({ width: 8, height: 8, pngs: [PNG.sync.write(png)] }, 20);
  const table = gif.subarray(13, 13 + 3 * (2 << (gif[10]! & 7)));
  for (const step of steps)
    assert.ok([...Array(table.length / 3).keys()].some(i => [0, 1, 2].every(k => Math.abs(table[3 * i + k]! - step) <= 1)), `${step} is in the palette`);
});
