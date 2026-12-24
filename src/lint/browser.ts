import { chromium, type Browser } from 'playwright-core';
import tokens from '../theme/tokens.json' with { type: 'json' };
import { slotsOf } from '../objects/index.ts';
import { textWidth, type Face } from '../text/measure.ts';
import type { Figure, Finding } from './lint.ts';

export class BrowserError extends Error {
  override name = 'BrowserError';
}

/** Chrome's own first line, which tells a missing browser from one that crashes. */
export function chromeError(cause: unknown): BrowserError {
  const reason = String((cause as Error)?.message ?? cause).split('\n')[0];
  return new BrowserError(`Chrome is needed for this and did not start: ${reason}\nInstall Google Chrome, or run "npx playwright-core install chrome". Building SVG and lint work without it.`);
}

/** The installed Chrome; nothing is downloaded. */
export async function openBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch (e) {
    throw chromeError(e);
  }
}

/** Widest gap allowed between the browser's text length and the generator's. */
const DRIFT = 1.5;

/** The labels as the generator measured them. */
function measured({ spec, layout, cables }: Figure): Map<string, { width: number; max?: number }> {
  const width = (l: { text: string; face: Face; size: number }) => textWidth(l.text, l.face, l.size);
  return new Map<string, { width: number; max?: number }>([
    ...cables.flatMap(c => (c.tag ? [[`${c.id}.text`, { width: width(c.tag.run) }] as const] : [])),
    ...[...layout.nodes.values()].flatMap(n => n.labels.map((l, i) => [`node-${n.id}.${i ? `line-${i}` : 'title'}`, { width: width(l) }] as const)),
    ...[...layout.groups.values()].flatMap(g => g.titles.map((t, i) => [`group-${g.id}.title${i ? `-${i + 1}` : ''}`, { width: width(t) }] as const)),
    ...spec.nodes.flatMap(node => slotsOf(node).map((slot, i) => [`node-${node.id}.detail-${i + 1}`,
      { width: textWidth(slot.text, slot.face, slot.size ?? tokens.type.mono.size), max: slot.max }] as const)),
    ...layout.notes.flatMap(n => n.lines.map((l, i) => [`note-${n.number}.line-${i + 1}`, { width: width(l) }] as const)),
  ]);
}

/** Loads the SVG the way a page does, then measures its text in the browser. */
export async function browserCheck(svg: string, figure: Figure, widths: number[]): Promise<Finding[]> {
  const browser = await openBrowser();
  const found: Finding[] = [];
  try {
    const page = await browser.newPage();
    const url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    for (const width of widths) {
      await page.setContent(`<img width="${Math.round(width)}" src="${url}">`);
      const loaded = await page.evaluate(() => {
        const img = (globalThis as any).document.querySelector('img');
        return img.decode().then(() => img.naturalWidth > 0, () => false);
      });
      if (!loaded) found.push({ gate: 'geometry', ids: [], message: `the SVG does not load as an image at ${Math.round(width)} px` });
    }
    if (found.length) return found;

    await page.goto(url);
    const { box, texts, unloaded } = await page.evaluate(async () => {
      const doc = (globalThis as any).document;
      await doc.fonts.ready;
      const view = doc.documentElement.viewBox.baseVal;
      // a face the figure names must be one it carries and the browser accepted
      const faces = new Set([...doc.fonts].filter((f: any) => f.status === 'loaded').map((f: any) => `${f.family.replace(/"/g, '')} ${f.weight}`));
      const used = [...doc.querySelectorAll('text')].map((t: any) => `${t.getAttribute('font-family')} ${t.getAttribute('font-weight')}`);
      return {
        unloaded: [...new Set(used.filter((u: string) => !faces.has(u)))],
        box: { w: view.width, h: view.height },
        texts: [...doc.querySelectorAll('text[id]')].map((t: any) => {
          const b = t.getBBox();
          // text inside a drawn object is in the object's own coordinates
          const m = t.getCTM();
          return {
            id: t.id as string, length: t.getComputedTextLength() as number,
            left: m.a * b.x + m.e, right: m.a * (b.x + b.width) + m.e, top: m.d * b.y + m.f, bottom: m.d * (b.y + b.height) + m.f,
          };
        }),
      };
    });
    for (const face of unloaded) found.push({ gate: 'type', ids: [], message: `the font ${face} is not embedded or did not load` });
    const expected = measured(figure);
    for (const t of texts) {
      const want = expected.get(t.id);
      if (want?.max !== undefined && t.length > want.max + DRIFT)
        found.push({ gate: 'type', ids: [t.id], message: `${t.id} overflows its slot` });
      else if (want && Math.abs(want.width - t.length) > DRIFT)
        found.push({ gate: 'type', ids: [t.id], message: `${t.id} is ${t.length.toFixed(1)} px wide, not ${want.width.toFixed(1)}: the embedded font is not used` });
      if (t.left < 0 || t.top < 0 || t.right > box.w || t.bottom > box.h)
        found.push({ gate: 'geometry', ids: [t.id], message: `${t.id} is clipped by the canvas` });
    }
    return found;
  } finally {
    await browser.close();
  }
}
