import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs';
import { frames } from '../src/export/frames.ts';
import { encodeMp4 } from '../src/export/mp4.ts';
import { openBrowser } from '../src/lint/browser.ts';

test('an mp4 keeps upright lines sharp at any figure width', async (t: TestContext) => {
  if (!(await openBrowser().then(async b => (await b.close(), true), () => false))) return t.skip('no installed Chrome');
  // 1202 is what the widest example comes to
  const lines = Array.from({ length: 11 }, (_, i) => `<rect x="${100 * i + 100}" width="4" height="100" fill="#000"/>`).join('');
  const film = await frames(`<svg xmlns="http://www.w3.org/2000/svg" width="1202" height="100"><style>@keyframes m{to{opacity:.9}}#a{animation:m 1s linear infinite}</style><rect width="1202" height="100" fill="#fff"/>${lines}<rect id="a" width="1" height="1" fill="#fff"/></svg>`, 0.1);
  const mp4 = await encodeMp4(film, 20);
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    const row = await page.evaluate(data => new Promise<number[]>((done, fail) => {
      const doc = (globalThis as any).document;
      const video = doc.createElement('video');
      video.onerror = () => fail(new Error('not playable'));
      video.muted = true;
      // only now is there a picture to read
      video.requestVideoFrameCallback(() => {
        const canvas = doc.createElement('canvas');
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        context.drawImage(video, 0, 0);
        const pixels = context.getImageData(0, 50, canvas.width, 1).data;
        done(Array.from({ length: canvas.width }, (_, x) => pixels[4 * x]));
      });
      video.src = `data:video/mp4;base64,${data}`;
      video.play();
    }), mp4.toString('base64'));
    const source = PNG.sync.read(film.pngs[0]!);
    const dark = (values: number[]) => values.flatMap((v, x) => (v < 128 ? [x] : []));
    assert.deepEqual(dark(row), dark(Array.from({ length: source.width }, (_, x) => source.data[4 * (50 * source.width + x)]!)));
  } finally {
    await browser.close();
  }
});

test('a long gif is encoded without holding every decoded frame', () => {
  // 100 frames of a million pixels are 400 MB once decoded
  const script = `
    import { PNG } from 'pngjs';
    import { encodeGif } from './src/export/gif.ts';
    const png = new PNG({ width: 1000, height: 1000 });
    png.data.fill(200);
    const one = PNG.sync.write(png);
    encodeGif({ width: 1000, height: 1000, pngs: Array(100).fill(one) }, 20);
    console.log(process.resourceUsage().maxRSS);`;
  const peak = Number(execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: new URL('..', import.meta.url) })) / 1024;
  assert.ok(peak < 320, `${peak.toFixed(0)} MB`);
});
