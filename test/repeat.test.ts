import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { frames } from '../src/export/frames.ts';
import { encodeGif } from '../src/export/gif.ts';
import { encodeMp4 } from '../src/export/mp4.ts';
import { openBrowser } from '../src/lint/browser.ts';
import { timeline } from '../src/motion/timeline.ts';
import { renderSvg } from '../src/render/svg.ts';
import { loadSpec } from '../src/spec/load.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const FPS = 5;

/** The study loop, filmed coarsely: a real figure with moving cables and objects. */
async function film() {
  const spec = loadSpec(fileURLToPath(new URL('../examples/study-loop.json', import.meta.url)));
  return frames(await renderSvg(spec, 'light', 'narrow'), timeline(spec).seconds, FPS);
}

test('a real figure gives the same video every time', async (t: TestContext) => {
  if (!chrome) return t.skip('no installed Chrome');
  const [first, second] = [await film(), await film()];
  assert.equal(new Set(first.pngs.map(png => createHash('sha256').update(png).digest('hex'))).size > 5, true, 'the figure should move');
  assert.ok(encodeGif(first, FPS).equals(encodeGif(second, FPS)), 'the GIF differs');
  if (spawnSync('ffmpeg', ['-version']).status !== 0) return t.diagnostic('no ffmpeg to compare the MP4 frames with');
  // the container holds the time it was written, so the pictures are compared
  const pictures = (mp4: Buffer) => {
    const file = join(mkdtempSync(join(tmpdir(), 'repeat-')), 'a.mp4');
    writeFileSync(file, mp4);
    return spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'framemd5', '-'], { encoding: 'utf8' }).stdout;
  };
  const shown = pictures(await encodeMp4(first, FPS));
  assert.match(shown, /\n0,/);
  assert.equal(shown, pictures(await encodeMp4(second, FPS)));
});
