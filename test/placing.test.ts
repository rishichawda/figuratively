import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometry } from '../src/lint/geometry.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import type { Box } from '../src/objects/index.ts';
import { outlineOf } from '../src/objects/outline.ts';
import type { NodeSpec } from '../src/spec/types.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec as lab } from './helpers.ts';

/** A column of nodes joined top to bottom; the same in both layouts. */
function column(kinds: Record<string, [kind: string, detail: string[]]>, extra: object = {}) {
  const ids = Object.keys(kinds);
  const grid = Object.fromEntries(ids.map((id, row) => [id, { col: 0, row }]));
  return parseSpec({
    meta: { id: 'c', title: 't', alt: 'a', themes: ['light'] },
    nodes: ids.map(id => ({ id, kind: kinds[id]![0], title: id.toUpperCase(), lines: [], detail: kinds[id]![1] })),
    edges: ids.slice(1).map((to, i) => ({ from: ids[i], to, label: 'next' })),
    layout: { wide: grid, narrow: { at: grid } }, ...extra,
  });
}
const db = (table: string): [string, string[]] => ['database', [table]];
const gap = (a: Box, b: Box) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
const { radius } = tokens.space.note;
const disc = (m: { x: number; y: number }): Box => ({ x: m.x - radius, y: m.y - radius, w: 2 * radius, h: 2 * radius });

const story = (kinds: Parameters<typeof column>[0], extra: object = {}) =>
  column(kinds, { steps: Object.keys(kinds).map(node => ({ node, caption: 'then this' })), ...extra });
test('a number sits on the corner of the drawn object', () => {
  const s = story({ a: ['timer', ['42 ms']], b: ['checklist', ['one']], c: ['person', ['nurse']] });
  for (const variant of ['wide', 'narrow'] as const) {
    const { markers, nodes } = figureOf(s, 'light', variant).layout;
    for (const [i, n] of s.nodes.entries()) {
      const { art } = nodes.get(n.id)!;
      // never so far in that it covers a face
      const at = Math.min(12, outlineOf(n.kind).corner + 4);
      assert.ok(Math.hypot(markers[i]!.x - art.x - at, markers[i]!.y - art.y - at) < 0.01, `${variant} ${n.id}`);
    }
  }
});
test('a number keeps off the canvas edge and off a wrapped title above it', () => {
  const s = story({ a: ['terminal', ['$ ls']], b: ['terminal', ['$ ls']] }, { groups: [{ id: 'g', title: 'A long name for a part', members: ['b'] }] });
  const { markers, groups, nodes } = figureOf(s, 'light', 'narrow').layout;
  assert.ok(markers[0]!.y - radius >= tokens.space.narrow.margin - 0.01, `${markers[0]!.y - radius} px from the top`);
  assert.equal(groups.get('g')!.titles.length, 2);
  assert.ok(gap(disc(markers[1]!), groups.get('g')!.titleBox) >= tokens.space.labelGap, `${gap(disc(markers[1]!), groups.get('g')!.titleBox)} px`);
  // the cable still reaches the object, not the room kept for the number
  assert.ok(Math.abs(figureOf(s, 'light', 'narrow').cables[0]!.to.y - nodes.get('b')!.art.y) < 0.01);
  assert.deepEqual(lint(s), []);
});
test('a number on a title, on a label or off the canvas is a finding', () => {
  const s = story({ a: db('one'), b: db('two') }, { groups: [{ id: 'g', title: 'Group', members: ['b'] }] });
  const messages = (move: (f: ReturnType<typeof figureOf>) => void) => { const f = figureOf(s); move(f); return geometry(f).map(x => x.message); };
  assert.deepEqual(messages(() => {}), []);
  assert.deepEqual(messages(f => { f.layout.markers[0]!.y = 5; }), ['the number 1 on "a" reaches the edge of the canvas']);
  assert.deepEqual(messages(f => { const { x, y } = f.layout.groups.get('g')!.titleBox; Object.assign(f.layout.markers[1]!, { x, y }); }), ['the number 2 on "b" covers other text']);
  assert.deepEqual(messages(f => { const { x, y } = f.layout.nodes.get('a')!.labels[0]!; Object.assign(f.layout.markers[1]!, { x, y }); }), ['the number 2 on "b" covers other text']);
});
test('a note keeps 16 px from the title of its group', () => {
  const s = column({ a: db('one'), b: db('two') }, { groups: [{ id: 'g', title: 'A group with a name', members: ['a', 'b'] }], notes: [{ node: 'a', text: 'every write lands here before anything else does' }] });
  const { notes, groups } = figureOf(s).layout;
  assert.ok(gap(notes[0]!.box, groups.get('g')!.titleBox) >= tokens.space.note.gap - 0.01, `${gap(notes[0]!.box, groups.get('g')!.titleBox)} px`);
  assert.deepEqual(lint(s), []);
});
test('a long note makes room beside its own row only', () => {
  const kinds = { a: db('one'), b: db('two'), c: db('three') };
  const steps = (s: ReturnType<typeof column>) => { const n = [...figureOf(s).layout.nodes.values()]; return [n[1]!.art.y - n[0]!.art.y, n[2]!.art.y - n[1]!.art.y]; };
  const [first, second] = steps(column(kinds));
  // below the last object, so it needs no room between any two rows
  const below = steps(column(kinds, { notes: [{ node: 'c', text: 'kept for a year and then dropped '.repeat(6) }] }));
  assert.deepEqual(below, [first, second]);
  const s = column(kinds, { edges: [{ from: 'a', to: 'b', label: 'next' }], notes: [{ node: 'c', text: 'kept for a year and then dropped '.repeat(6) }] });
  const [one, two] = steps(s);
  assert.equal(one, first);
  assert.ok(two! > second! + 100, `${two} px`);
  assert.deepEqual(lint(s), []);
});
test('a narrow figure with things side by side is told to use one column', () => {
  const s = column({ a: ['terminal', ['$ ls']], b: ['terminal', ['$ ls']] });
  s.layout.narrow!.at.b = { col: 1, row: 0 };
  assert.match(lint(s).find(f => f.gate === 'narrow')!.message, /has to fit 320 px\. Drawn objects seldom fit side by side there: give each a row of its own in layout\.narrow/);
});
test('walls that make a phone figure too wide are named, not a text that fits', () => {
  const s = lab();
  delete s.layout.narrow!.stacks;
  s.layout.narrow!.at = Object.fromEntries(s.nodes.map((n: NodeSpec, row: number) => [n.id, { col: 0, row }]));
  const { message } = lint(s).find(f => f.gate === 'narrow')!;
  assert.doesNotMatch(message, /shorten its text/);
  assert.match(message, /the groups around its objects/);
});
