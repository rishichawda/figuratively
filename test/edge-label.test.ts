import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint } from '../src/lint/lint.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';

const two = (edge: object, at = { b: { col: 0, row: 1 } }) => parseSpec({
  meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
  nodes: ['a', 'b'].map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: [], detail: { table: id } })),
  edges: [{ from: 'a', to: 'b', label: 'revise', ...edge }],
  layout: { wide: { a: { col: 0, row: 0 }, ...at } },
});

test('an edge label is drawn on its cable only when the spec asks', async () => {
  assert.doesNotMatch(await renderSvg(two({}), 'light'), />revise</);
  const spec = two({ show: true });
  const svg = await renderSvg(spec, 'light');
  assert.match(svg, /<g id="edge-a.b.label">.*>revise<\/text>/);
  assert.deepEqual(lint(spec).filter(f => f.gate !== 'narrow'), []);
});
test('a label with no room on its cable is refused, not drawn over things', () => {
  const spec = two({ show: true, label: 'send it back to the very beginning once more' }, { b: { col: 1, row: 0 } });
  assert.match(lint(spec).map(f => f.message).join(), /no room to show the label of edge a->b/);
});
