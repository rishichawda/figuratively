import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureOf, placing } from '../src/lint/lint.ts';
import { parseSpec } from '../src/spec/load.ts';

/** Two arrows between a sender above and an object inside a group, one each way. */
const made = (title: string, line: string, both = true) => parseSpec({
  meta: { id: 'group', title: 'Group', alt: 'A sender above a group.', themes: ['light'] },
  nodes: ['sender', 'worker'].map(id => ({ id, kind: 'browser', title: id, lines: [] })),
  edges: [{ from: 'sender', to: 'worker', label: 'asks', line }, ...(both ? [{ from: 'worker', to: 'sender', label: 'answers', line }] : [])],
  groups: [{ id: 'g', title, members: ['worker'] }],
  layout: { wide: { sender: { col: 0, row: 0 }, worker: { col: 0, row: 1 } }, narrow: { at: { sender: { col: 0, row: 0 }, worker: { col: 0, row: 1 } } } },
});

for (const variant of ['wide', 'narrow'] as const)
  for (const line of ['arrow', 'dashed', 'cable'])
    for (const both of [true, false])
      for (const title of ['Tools', 'Ways to help'])
        test(`${variant}: ${both ? 'two' : 'one'} ${line} into "${title}" stay clear of the title`, () => {
          const spec = made(title, line, both);
          const { layout, cables } = figureOf(spec, 'light', variant);
          const t = layout.groups.get('g')!.titleBox;
          for (const { samples, end } of cables) {
            for (const p of samples)
              if (p.y > t.y && p.y < t.y + t.h) assert.ok(p.x < t.x - 6 || p.x > t.x + t.w + 6, `a line at ${p.x}, the title from ${t.x} to ${t.x + t.w}`);
            const level = end.y < t.y + t.h && end.y + end.h > t.y;
            if (level) assert.ok(end.x + end.w < t.x - 3 || end.x > t.x + t.w + 3, `a head at ${end.x} to ${end.x + end.w}, the title from ${t.x} to ${t.x + t.w}`);
          }
          assert.deepEqual(placing(spec, variant), []);
        });

test('a head moved aside onto the title is refused', () => {
  const at = { a: { col: 0, row: 3 }, b: { col: 2, row: 3 }, c: { col: 1, row: 1 }, d: { col: 0, row: 2 } };
  const spec = parseSpec({
    meta: { id: 'aside', title: 'Aside', alt: 'One line into a group and one out of it.', themes: ['light'] },
    nodes: Object.keys(at).map(id => ({ id, kind: 'terminal', title: id, lines: [] })),
    edges: [{ from: 'c', to: 'b', label: 'asks', line: 'arrow', turn: 'across-down' }, { from: 'b', to: 'd', label: 'answers', line: 'arrow', turn: 'down-across' }],
    groups: [{ id: 'g', title: 'Tools', members: ['b'] }],
    layout: { wide: at, narrow: { at: Object.fromEntries(Object.keys(at).map((id, row) => [id, { col: 0, row }])) } },
  });
  assert.match(placing(spec, 'wide')[0]?.message ?? 'passes', /edge c->b would cross the title of "g"/);
});
