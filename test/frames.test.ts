import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { frames } from '../src/export/frames.ts';
import { openBrowser } from '../src/lint/browser.ts';

const chrome = async (t: TestContext) => {
  if (await openBrowser().then(async b => (await b.close(), true), () => false)) return true;
  t.skip('no installed Chrome');
  return false;
};
// odd sizes on purpose: video needs even ones
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="101" height="51.4" viewBox="0 0 101 51.4"><style>@media (prefers-reduced-motion: no-preference){@keyframes m{0%{transform:translateX(0)}100%{transform:translateX(80px)}}rect.a{animation:m 1s linear infinite}}</style><rect width="101" height="51.4" fill="#fff"/><rect class="a" width="10" height="10" fill="#000"/></svg>`;

test('a cycle becomes even-sized frames that move and repeat exactly', async t => {
  if (!(await chrome(t))) return;
  const [a, b] = [await frames(SVG, 1), await frames(SVG, 1)];
  assert.equal(a.pngs.length, 20);
  assert.deepEqual([a.width, a.height], [102, 52]);
  assert.equal(a.pngs[0]!.readUInt32BE(16), 102);
  assert.equal(a.pngs[0]!.readUInt32BE(20), 52);
  assert.ok(!a.pngs[0]!.equals(a.pngs[10]!));
  assert.ok(a.pngs.every((png, i) => png.equals(b.pngs[i]!)));
});
test('a still figure cannot be filmed', async () => {
  await assert.rejects(frames(SVG, 0), { name: 'ExportError', message: /does not move/ });
});
