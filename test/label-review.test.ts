import { test } from 'node:test';
import assert from 'node:assert/strict';
import { narrowSpec } from '../src/layout/narrow.ts';
import { place } from '../src/layout/variant.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { contrastPairs } from '../src/lint/contrast.ts';
import { typeSizes } from '../src/lint/type.ts';
import { pictureSnippet } from '../src/render/describe.ts';
import { servedFrom } from '../src/render/fit.ts';
import { parseSpec } from '../src/spec/load.ts';
import { themePalette } from '../src/theme/theme.ts';

type At = Record<string, [number, number]>;
const spec = (at: At, edges: object[], extra: object = {}) => parseSpec({
  meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
  nodes: Object.keys(at).map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: [], detail: { table: id } })),
  edges, layout: { wide: Object.fromEntries(Object.entries(at).map(([id, [col, row]]) => [id, { col, row }])) }, ...extra,
});
const edge = (from: string, to: string, more: object = {}) => ({ from, to, label: `${from} to ${to}`, ...more });
const wide = (s: ReturnType<typeof spec>) => place(s, themePalette('light'), 'wide');
const said = (s: ReturnType<typeof spec>) => { try { wide(s); return ''; } catch (e) { return (e as Error).message; } };

test('the narrow source of the snippet has its own size', () => {
  const s = spec({ a: [0, 0], b: [1, 0] }, []);
  const n = figureOf(s, 'light', 'wide');
  assert.match(pictureSnippet(n, n, 'light'), /<source [^>]*width="[\d.]+" height="[\d.]+">/);
});

test('the breakpoint counts the page padding beside the column', () => {
  const n = figureOf(spec({ a: [0, 0], b: [1, 0] }, []), 'light', 'wide');
  assert.ok(pictureSnippet(n, n, 'light').includes(`max-width: ${servedFrom(n) + 39}px`));
});

test('a label is never put over a long cable that crosses it', () => {
  for (let rows = 7; rows <= 13; rows++) {
    const fill = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`f${i}`, [0, i + 2] as [number, number]]));
    const s = spec({ c: [1, 0], d: [1, rows], a: [0, 1], b: [2, 1], ...fill }, [edge('c', 'd'), edge('a', 'b', { show: true, label: 'revise' })]);
    let f: ReturnType<typeof wide>;
    try { f = wide(s); } catch { continue; }
    const tag = f.cables[1]!.tag!.box;
    const long = f.cables[0]!;
    assert.ok(long.from.x < tag.x || long.from.x > tag.x + tag.w, `rows ${rows}: ${long.from.x} in ${tag.x}..${tag.x + tag.w}`);
  }
});

test('a label does not straddle the wall of a container', () => {
  for (const container of ['well', 'flat', 'platform']) {
    const s = spec({ a: [0, 0], b: [1, 0] }, [edge('a', 'b', { show: true, label: 'send it back again' })],
      { groups: [{ id: 'g', title: 'g', members: ['b'], container }] });
    let f: ReturnType<typeof wide>;
    try { f = wide(s); } catch { continue; }
    const tag = f.cables[0]!.tag!.box;
    const wall = f.layout.groups.get('g')!.box.x;
    assert.ok(tag.x + tag.w <= wall || tag.x >= wall, `${container}: ${tag.x}..${tag.x + tag.w} over ${wall}`);
  }
});

test('a label sits nearer its own cable than any other', () => {
  const f = wide(spec({ a: [0, 0], b: [0, 1] }, [edge('a', 'b', { show: true, label: 'ask' }), edge('b', 'a')]));
  const [own, other] = f.cables;
  const tag = own!.tag!.box;
  const gap = (x: number) => Math.max(tag.x - x, x - (tag.x + tag.w), 0);
  assert.ok(gap(other!.from.x) > gap(own!.from.x), `${gap(other!.from.x)} <= ${gap(own!.from.x)}`);
});

test('a drawn label gets the same text checks as a title', () => {
  assert.match(said(spec({ a: [0, 0], b: [1, 0] }, [edge('a', 'b', { show: true, label: '重试' })])), /edge a->b: the font has no glyph/);
  assert.equal(wide(spec({ a: [0, 0], b: [1, 0] }, [edge('a', 'b', { show: true, label: 'a\tb' })])).cables[0]!.tag!.run.text, 'a b');
});

test('the type and contrast gates see a drawn label', () => {
  const f = figureOf(spec({ a: [0, 0], b: [1, 0] }, [edge('a', 'b', { show: true })]), 'light', 'wide');
  assert.ok(typeSizes(f).some(t => t.id === 'edge-a.b.text'));
  assert.ok(contrastPairs(f).some(p => p.id === 'edge-a.b.text'));
});

test('a stack keeps a label any of its edges draws, and refuses two', () => {
  const at: At = { x: [0, 0], m1: [1, 0], m2: [1, 1] };
  const narrow = { stacks: [{ id: 'm', members: ['m1', 'm2'], title: 'M', lines: [] }], at: { x: { col: 0, row: 0 }, m: { col: 0, row: 1 } } };
  const of = (a: string, b: string) => {
    const s = spec(at, [edge('x', 'm1', { label: a }), edge('x', 'm2', { label: b, show: true })]);
    // both databases hold the same table, as a stack needs
    const nodes = s.nodes.map(n => ({ ...n, detail: { table: 'jobs' } })) as typeof s.nodes;
    return narrowSpec({ ...s, nodes, layout: { ...s.layout, narrow } });
  };
  assert.equal(of('go', 'go').spec.edges[0]!.show, true);
  assert.throws(() => of('one', 'two'), /show different labels/);
});
