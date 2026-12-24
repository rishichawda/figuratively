import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserCheck, openBrowser } from '../src/lint/browser.ts';
import { figureOf } from '../src/lint/lint.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const skip = chrome ? false : 'no installed Chrome';
const lab = async () => ({ figure: figureOf(parseSpec(spec())), svg: await renderSvg(parseSpec(spec()), 'light') });

test('the lab passes the browser check', { skip }, async () => {
  const { figure, svg } = await lab();
  assert.deepEqual(await browserCheck(svg, figure, [360, figure.layout.width]), []);
});
test('a figure without its fonts is found', { skip }, async () => {
  const { figure, svg } = await lab();
  const found = await browserCheck(svg.replace(/<style>.*?<\/style>/s, ''), figure, [360]);
  assert.ok(found.some(f => f.gate === 'type' && /font/.test(f.message)));
});
test('a broken image is found', { skip }, async () => {
  const { figure } = await lab();
  const found = await browserCheck('<svg', figure, [360]);
  assert.ok(found.some(f => /load/.test(f.message)));
});
