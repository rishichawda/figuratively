import { openBrowser } from '../lint/browser.ts';

export class ExportError extends Error {
  override name = 'ExportError';
}

/** One cycle of a figure as PNG images of one even size. */
export interface Frames { width: number; height: number; pngs: Buffer[] }

/** A figure without a cycle cannot be filmed. */
export function mustMove(seconds: number): void {
  if (!seconds) throw new ExportError('the figure does not move; set meta.motion to film it ("flow" needs at least one edge)');
}

/** The size a figure is filmed at. */
export function frameSize(svg: string): { width: number; height: number } {
  const size = /<svg[^>]*?\swidth="([\d.]+)"[^>]*?\sheight="([\d.]+)"/.exec(svg)!;
  // H.264 needs even sides, and Chrome's encoder blurs sideways unless the width divides by four
  const [width, height] = ([[size[1]!, 4], [size[2]!, 2]] as const).map(([n, by]) => by * Math.ceil(Number(n) / by)) as [number, number];
  return { width, height };
}

export async function frames(svg: string, seconds: number, fps = 20): Promise<Frames> {
  mustMove(seconds);
  const { width, height } = frameSize(svg);
  const browser = await openBrowser();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // the padding added to the sides takes the figure's own background
    // paused from the first paint, or a busy machine captures a frame from before the pause
    await page.setContent(`<body style="margin:0"><style>*{animation-play-state:paused !important}</style>${svg}</body>`);
    await page.evaluate(async () => {
      const doc = (globalThis as any).document;
      await doc.fonts.ready;
      const paper = doc.querySelector('svg > rect');
      if (paper) doc.body.style.background = paper.getAttribute('fill');
    });
    // the first capture of a page is not always fully painted
    await page.screenshot({ type: 'png' });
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
    return { width, height, pngs };
  } finally {
    await browser.close();
  }
}
