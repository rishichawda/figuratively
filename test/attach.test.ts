import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/layout/layout.ts';
import { openBrowser } from '../src/lint/browser.ts';
import { shapesOf } from '../src/objects/index.ts';
import { target } from '../src/route/ports.ts';
import { parseSpec } from '../src/spec/load.ts';
import { themePalette } from '../src/theme/theme.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };

const DETAILS = {
  terminal: { lines: ['$ run'] }, switch: { ports: ['a'] }, app: { rows: ['GET'] }, chip: { label: 'hits', value: '1' }, database: { table: 't' },
  question: { text: 'why?' }, checklist: { rows: ['one'] }, timer: { value: '1 s' }, chart: { label: 'p95' }, icon: { name: 'package' },
  person: { badge: 'user' }, document: { type: 'PDF' }, browser: {}, phone: {}, queue: { label: 'jobs 4' }, bucket: { name: 'a' }, cloud: { region: 'eu' },
  function: { lines: ['run()'] }, agent: {}, mail: { count: '1' }, lock: { label: 'tls' }, parcel: { label: '#1' },
};

test('cables meet the sides of the drawn shape, not of an empty box around it', async t => {
  if (!(await openBrowser().then(async b => (await b.close(), true), () => false))) return t.skip('no installed Chrome');
  const nodes = Object.entries(DETAILS).map(([kind, detail]) => ({ id: kind, kind, title: kind, lines: [], detail }));
  const spec = parseSpec({ meta: { id: 'a', title: 't', alt: 'a', themes: ['light'] }, nodes, edges: [],
    layout: { wide: Object.fromEntries(nodes.map((n, col) => [n.id, { col, row: 0 }])) } });
  const placed = layout(spec);
  const palette = themePalette('light');
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    for (const node of spec.nodes) {
      await page.setContent(`<svg width="300" height="300"><g id="shapes">${shapesOf(node, palette)}</g></svg>`);
      // half way down, where a cable along a row arrives
      const [left, right] = await page.evaluate(() => {
        const doc = (globalThis as any).document;
        const group = doc.getElementById('shapes');
        const box = group.getBBox();
        const y = box.y + box.height / 2;
        const inside = (x: number) => [...group.querySelectorAll('rect,circle,ellipse,path')].some((e: any) => {
          const p = doc.querySelector('svg').createSVGPoint();
          p.x = x; p.y = y;
          return e.getAttribute('fill') !== 'none' && e.isPointInFill(p);
        });
        const xs = Array.from({ length: 600 }, (_, i) => i / 2).filter(inside);
        // pins stand out from the body, and a plug as wide as the cable lands on them
        return group.querySelectorAll("rect").length > 10 && group.querySelector("rect").getAttribute("width") === "6" ? [box.x, box.x + box.width] : [xs[0]!, xs.at(-1)!];
      });
      const { art } = placed.nodes.get(node.id)!;
      const port = target(placed, node.id);
      const size = tokens.objects[node.kind].scale;
      assert.ok(Math.abs(port.x - art.x - left * size) <= 3, `${node.id} left: ${port.x - art.x} vs ${left * size}`);
      assert.ok(Math.abs(port.x + port.w - art.x - right * size) <= 3, `${node.id} right: ${port.x + port.w - art.x} vs ${right * size}`);
    }
  } finally {
    await browser.close();
  }
});
