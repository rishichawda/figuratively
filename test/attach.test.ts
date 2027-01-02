import { test } from 'node:test';
import assert from 'node:assert/strict';
import { names } from '../src/assets.ts';
import { layout } from '../src/layout/layout.ts';
import { openBrowser } from '../src/lint/browser.ts';
import { shapesOf } from '../src/objects/index.ts';
import { endOf } from '../src/route/ports.ts';
import { parseSpec } from '../src/spec/load.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };

/** How far a cable may stop from what is drawn, or run into it, in px. */
const NEAR = 8;
const HALF = tokens.plug.width / 2;

test('a cable to any of the objects ends at something drawn, with its line and with its plug', async t => {
  const browser = await openBrowser().catch(() => undefined);
  if (!browser) return t.skip('no installed Chrome');
  t.after(() => browser.close());
  const all = names().map(kind => {
    const l = layout(parseSpec({ meta: { id: 'a', title: 't', alt: 'a', themes: ['light'] }, nodes: [{ id: 'x', kind, title: 'X', lines: [] }], edges: [], layout: { wide: { x: { col: 0, row: 0 } } } }));
    const { art } = l.nodes.get('x')!;
    const ends = (['left', 'right', 'top'] as const).flatMap(side => [1 / 4, 1 / 3, 0.42, 1 / 2, 0.58, 2 / 3, 3 / 4].flatMap(fraction => [false, true].map(into => {
      const { x, y } = endOf(l, 'x', side, fraction, into);
      return { name: `${kind} ${side} ${fraction.toFixed(2)}${into ? ' into' : ''}`, side, x: x - art.x, y: y - art.y, half: into ? HALF : 0 };
    })));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * art.w}" height="${2 * art.h}" viewBox="0 0 ${art.w} ${art.h}">${shapesOf({ id: 'x', kind: kind as 'truck', title: 'X', lines: [] }, tokens.light)}</svg>`;
    return { svg, w: art.w, h: art.h, ends };
  });
  const page = await browser.newPage();
  const off: string[] = [];
  for (let i = 0; i < all.length; i += 100) off.push(...await page.evaluate(async ({ all, near }) => {
    const global = globalThis as any;
    return (await Promise.all(all.map(async ({ svg, w, h, ends }) => {
      const image = new global.Image();
      image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await image.decode();
      const [wide, high] = [Math.ceil(2 * w), Math.ceil(2 * h)];
      const context = new global.OffscreenCanvas(wide, high).getContext('2d');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, wide, high);
      return ends.flatMap(({ name, side, x, y, half }) => {
        /** Whether something is drawn `into` px past the end and `aside` px along the side. */
        const drawn = (into: number, aside: number) => {
          const [px, py] = side === 'left' ? [x + into, y + aside] : side === 'right' ? [x - into, y + aside] : [x + aside, y + into];
          const [column, row] = [Math.floor(2 * px), Math.floor(2 * py)];
          return column >= 0 && row >= 0 && column < wide && row < high && data[4 * (row * wide + column) + 3] > 127;
        };
        let gap = Infinity, over = 0;
        for (let into = -near; into <= near; into += 0.5) for (let aside = -half - near; aside <= half + near; aside += 0.5)
          if (drawn(into, aside)) gap = Math.min(gap, Math.hypot(into, Math.max(0, Math.abs(aside) - half)));
        // what the cable has already run over on its way in
        for (let back = 1; back <= Math.max(w, h); back += 0.5) for (let aside = -half; aside <= half; aside += 0.5) if (drawn(-back, aside)) over = back;
        return gap > near || over > near ? [`${name}: ${gap} px away, ${over} px over it`] : [];
      });
    }))).flat();
  }, { all: all.slice(i, i + 100), near: NEAR }));
  // nothing is drawn three quarters down a landing plane, between its belly and the runway
  assert.deepEqual(off.filter(end => !/^plane-landing (left|right) 0\.75 into/.test(end)), []);
});
