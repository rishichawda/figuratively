import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureOf, lint } from '../src/lint/lint.ts';
import { textBox } from '../src/objects/index.ts';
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
test('a label keeps air between itself and other text', () => {
  const node = (id: string, kind: string, detail: object, title: string, line: string) => ({ id, kind, title, lines: [line], detail });
  const at = { a: { col: 0, row: 0 }, s: { col: 0, row: 1 }, t: { col: 0, row: 2 }, d: { col: 0, row: 3 } };
  const f = figureOf(parseSpec({
    meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
    nodes: [node('a', 'question', { text: 'who?' }, 'Ask', 'who, how well, how much'), node('s', 'checklist', { rows: ['goals', 'non-goals'] }, 'Scope', 'goals and non-goals'),
      node('t', 'timer', { value: 'p95' }, 'Write it testable', 'number, condition, measure'), node('d', 'icon', { name: 'pencil-ruler' }, 'Sketch a design', 'see what it teaches you')],
    edges: [{ from: 'a', to: 's', label: 'x' }, { from: 's', to: 't', label: 'y' }, { from: 't', to: 'd', label: 'z' }, { from: 'd', to: 'a', label: 'revise', show: true }],
    layout: { wide: { a: { col: 0, row: 0 }, s: { col: 1, row: 0 }, t: { col: 1, row: 1 }, d: { col: 0, row: 1 } }, narrow: { at } },
  }), 'light', 'narrow');
  const tag = f.cables[3]!.tag!.box;
  for (const run of [...f.layout.nodes.values()].flatMap(n => n.labels)) {
    const text = textBox(run);
    const gap = Math.hypot(Math.max(text.x - (tag.x + tag.w), tag.x - (text.x + text.w), 0), Math.max(text.y - (tag.y + tag.h), tag.y - (text.y + text.h), 0));
    assert.ok(gap >= 16, `${gap.toFixed(1)} px from "${run.text}"`);
  }
});
