import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/layout/layout.ts';
import { openBrowser } from '../src/lint/browser.ts';
import { shapesOf } from '../src/objects/index.ts';
import { target } from '../src/route/ports.ts';
import { parseSpec } from '../src/spec/load.ts';
import { themePalette } from '../src/theme/theme.ts';

const KINDS = ['terminal', 'load-balancer', 'service', 'cache', 'database', 'question', 'checklist', 'timer', 'chart', 'parcel', 'person', 'document',
  'browser', 'phone', 'queue', 'storage-bucket', 'cloud', 'function', 'mail', 'lock'];

test('cables meet the sides of the drawn shape, not of an empty box around it', async t => {
  const browser = await openBrowser().catch(() => undefined);
  if (!browser) return t.skip('no installed Chrome');
  t.after(() => browser.close());
  const nodes = KINDS.map(kind => ({ id: kind, kind, title: kind, lines: [] }));
  const spec = parseSpec({ meta: { id: 'a', title: 't', alt: 'a', themes: ['light'] }, nodes, edges: [],
    layout: { wide: Object.fromEntries(nodes.map((n, col) => [n.id, { col, row: 0 }])) } });
  const placed = layout(spec);
  const page = await browser.newPage();
  for (const node of spec.nodes) {
    await page.setContent(`<svg width="300" height="300"><g id="shapes">${shapesOf(node, themePalette('light'))}</g></svg>`);
    const { art } = placed.nodes.get(node.id)!;
    const port = target(placed, node.id);
    const [left, right] = await page.evaluate(h => {
      const doc = (globalThis as any).document;
      const svg = doc.querySelector('svg');
      const inside = (x: number, y: number) => [...svg.querySelectorAll('rect,circle,ellipse,path')].some((e: any) => {
        const p = svg.createSVGPoint();
        p.x = x; p.y = y;
        const own = p.matrixTransform(svg.getScreenCTM()).matrixTransform(e.getScreenCTM().inverse());
        return (e.getAttribute('fill') ?? 'none') !== 'none' && e.isPointInFill(own) || e.hasAttribute('stroke') && e.isPointInStroke(own);
      });
      // around the middle, where a cable along a row arrives
      const xs = [0.4, 0.5, 0.6].flatMap(part => Array.from({ length: 600 }, (_, i) => i / 2).filter(x => inside(x, part * h)));
      return [Math.min(...xs), Math.max(...xs)];
    }, art.h);
    assert.ok(Math.abs(port.x - art.x - left) <= 1, `${node.id} left: ${port.x - art.x} vs ${left}`);
    assert.ok(Math.abs(port.x + port.w - art.x - right) <= 1, `${node.id} right: ${port.x + port.w - art.x} vs ${right}`);
  }
});
