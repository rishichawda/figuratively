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
