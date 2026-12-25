import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { openBrowser } from '../src/lint/browser.ts';
import { contrastPairs } from '../src/lint/contrast.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { contrast } from '../src/theme/color.ts';
import { grey } from '../src/theme/theme.ts';

const roles = ['client', 'lb', 'app', 'cache', 'db'];
/** One object on the page and one in a container of each role. */
const figure = (kind: string, detail: object) => parseSpec({
  meta: { id: 'shade', title: 'Shade', alt: 'Objects.', themes: ['light', 'dusk', 'mono'] },
  nodes: ['page', ...roles].map(id => ({ id: `s-${id}`, kind, title: id, lines: [], detail })),
  edges: [],
  groups: roles.map(role => ({ id: `g-${role}`, title: role, container: 'well', role, members: [`s-${role}`] })),
  layout: {
    wide: Object.fromEntries(['page', ...roles].map((id, i) => [`s-${id}`, { col: i % 3, row: Math.floor(i / 3) }])),
    narrow: { at: Object.fromEntries(['page', ...roles].map((id, i) => [`s-${id}`, { col: 0, row: i }])) },
  },
});

/** The kinds whose own text stands below the drawing, in its shadow. */
const below = { switch: { ports: ['a1', 'a2', 'a3'] }, cloud: { region: 'eu-west-1' }, queue: { label: 'orders' } };
for (const [kind, detail] of Object.entries(below)) test(`the text under a ${kind} reads on the pixels behind it, shadow included`, async t => {
  const browser = await openBrowser().catch(() => undefined);
  if (!browser) return t.skip('no installed Chrome');
  t.after(() => browser.close());
  const s = figure(kind, detail);
  assert.deepEqual(lint(s), []);
  for (const theme of s.meta.themes) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
    await page.setContent(`<body style="margin:0">${await renderSvg(s, theme)}<style>text{visibility:hidden}</style>`);
    const boxes: { id: string; fill: string; x: number; y: number; w: number; h: number }[] = await page.evaluate(() =>
      [...(globalThis as any).document.querySelectorAll('text[id$=".detail-1"]')].map((label: any) => {
        const { x, y, width: w, height: h } = label.getBoundingClientRect();
        return { id: label.id, fill: label.getAttribute('fill'), x, y, w, h };
      }));
    const { width, data } = PNG.sync.read(await page.screenshot({ fullPage: true }));
    assert.equal(boxes.length, 6);
    const pairs = new Map(contrastPairs(figureOf(s, theme)).map(p => [p.id, p.bg]));
    for (const { id, fill, x, y, w, h } of boxes) {
      let worst = Infinity;
      // the letters themselves: without the room above and below them
      for (let row = Math.round(y + h * 0.25); row < y + h * 0.8; row++)
        for (let column = Math.round(x); column < x + w; column++) {
          const at = (row * width + column) * 4;
          worst = Math.min(worst, contrast(fill, `#${data.subarray(at, at + 3).toString('hex')}`));
        }
      assert.ok(worst >= 4.5, `${theme} ${id}: ${worst.toFixed(2)}`);
      const flat = pairs.get(id)!;
      assert.ok(contrast(fill, theme === 'mono' ? grey(flat) : flat) <= worst + 0.05, `${theme} ${id}: the gate counts on more than ${worst.toFixed(2)}`);
    }
    await page.close();
  }
});
