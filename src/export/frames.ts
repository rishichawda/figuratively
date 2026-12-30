import type { Page } from 'playwright-core';
import { openBrowser } from '../lint/browser.ts';
import { unmoving } from '../render/still.ts';
import type { Fit } from '../spec/types.ts';

export class ExportError extends Error {
  override name = 'ExportError';
}

/** One cycle of a figure as PNG images of one even size. */
export interface Frames { width: number; height: number; pngs: Buffer[] }

/** A figure without a cycle cannot be filmed. */
export function mustMove(seconds: number): void {
  if (!seconds) throw new ExportError('the figure does not move; set meta.motion to film it ("flow" needs at least one edge)');
}

interface Size { width: number; height: number }

/** A figure's size, with each side rounded up to a multiple of the number given for it. */
function sizeOf(svg: string, across: number, down: number): Size {
  const size = /<svg[^>]*?\swidth="([\d.]+)"[^>]*?\sheight="([\d.]+)"/.exec(svg)!;
  const up = (n: string, by: number) => by * Math.ceil(Number(n) / by);
  return { width: up(size[1]!, across), height: up(size[2]!, down) };
}

/** The size a figure is filmed at: H.264 needs even sides, and Chrome's encoder blurs sideways unless the width divides by four. */
export const frameSize = (svg: string): Size => sizeOf(svg, 4, 2);

/** Opens a figure in Chrome, alone on a page of the given size, and hands the page to `use`. */
async function onPage<T>(svg: string, viewport: Size, scale: number, use: (page: Page) => Promise<T>, css = ''): Promise<T> {
  const browser = await openBrowser();
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // the padding added to the sides takes the figure's own background
    // paused from the first paint, or a busy machine captures a frame from before the pause
    await page.setContent(`<body style="margin:0"><style>*{animation-play-state:paused !important}${css}</style>${svg}</body>`);
    await page.evaluate(async () => {
      const doc = (globalThis as any).document;
      await doc.fonts.ready;
      const paper = doc.querySelector('svg > rect');
      if (paper) doc.body.style.background = paper.getAttribute('fill');
    });
    // the first capture of a page is not always fully painted
    await page.screenshot({ type: 'png' });
    return await use(page);
  } finally {
    await browser.close();
  }
}

/** A figure at rest as one PNG image, at twice its size so that text stays sharp. */
export const picture = (svg: string): Promise<Buffer> =>
  onPage(unmoving(svg) ?? svg, sizeOf(svg, 1, 1), 2, page => page.screenshot({ type: 'png' }));

/** What a reader sees of a figure in a column it is too wide for. `svg` is the phone figure for `phone`, else the wide one. */
export function fitPicture(svg: string, fit: Fit, column: number): Promise<Buffer> {
  const figure = sizeOf(svg, 1, 1);
  const width = Math.round(column);
  const shrunk = fit === 'shrink';
  const height = shrunk ? Math.ceil((figure.height * width) / figure.width) : figure.height;
  // the page cuts off what the reader would have to scroll to
  const css = `body{overflow:hidden}${shrunk ? 'svg{display:block;width:100%;height:auto}' : ''}`;
  return onPage(unmoving(svg) ?? svg, { width, height }, 2, page => page.screenshot({ type: 'png' }), css);
}

export async function frames(svg: string, seconds: number, fps = 20): Promise<Frames> {
  mustMove(seconds);
  const size = frameSize(svg);
  return onPage(svg, size, 1, async page => {
    const pngs: Buffer[] = [];
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      // two animation frames: the new time is on screen before it is captured
      await page.evaluate(ms => new Promise<void>(done => {
        const global = globalThis as any;
        for (const a of global.document.getAnimations()) a.currentTime = ms;
        global.requestAnimationFrame(() => global.requestAnimationFrame(done));
      }), (i * 1000) / fps);
      pngs.push(await page.screenshot({ type: 'png' }));
    }
    return { ...size, pngs };
  });
}
