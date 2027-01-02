import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawing, names } from '../src/assets.ts';
import { contrastPairs } from '../src/lint/contrast.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { drawObject, nodeBox, roleOf, wordsOf } from '../src/objects/index.ts';
import { outlineOf } from '../src/objects/outline.ts';
import { esc, fmt } from '../src/render/xml.ts';
import { parseSpec } from '../src/spec/load.ts';
import { textWidth } from '../src/text/measure.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { node, spec } from './helpers.ts';

const of = (own: object): any => ({ id: 'x', kind: 'truck', title: 'Title', lines: [], ...own });
const figure = (nodes: any[]) => parseSpec({
  meta: { id: 'f', title: 't', alt: 'a', themes: ['light', 'dusk', 'mono'] }, nodes, edges: [],
  layout: {
    wide: Object.fromEntries(nodes.map((n, i) => [n.id, { col: i % 4, row: Math.floor(i / 4) }])),
    narrow: { at: Object.fromEntries(nodes.map((n, row) => [n.id, { col: 0, row }])) },
  },
});

test('all 899 names are kinds and draw in light and dusk', () => {
  assert.equal(names().length, 899);
  for (const kind of names()) for (const p of [tokens.light, tokens.dusk]) {
    const svg = drawObject(of({ kind }), p);
    assert.ok(svg.length > 100 && !/undefined|NaN/.test(svg), kind);
  }
});
test('the two themes differ, and a role draws the object in its hue', () => {
  assert.notEqual(drawObject(of({ kind: 'truck' }), tokens.light), drawObject(of({ kind: 'truck' }), tokens.dusk));
  assert.notEqual(drawObject(of({ kind: 'truck' })), drawObject(of({ kind: 'truck', role: 'cache' })));
});
test('the role of a node comes before the main hue of its drawing', () => {
  assert.equal(roleOf(of({ kind: 'database' })), 'db');
  assert.equal(roleOf(of({ kind: 'database', role: 'app' })), 'app');
  assert.equal(roleOf(of({ kind: names().find(n => !outlineOf(n).role) })), undefined);
});

test('words stand inside when every one fits, else all stand under', () => {
  const at = (detail: string[]) => { const w = wordsOf(of({ kind: 'checklist', detail })); return [w.inside.map(s => s.text), w.under]; };
  assert.deepEqual(at(['goals', 'scope', 'limits']), [['goals', 'scope', 'limits'], []]);
  assert.deepEqual(at(['goals', 'scope']), [[], ['goals · scope']]);
  assert.deepEqual(at(['goals', 'scope', 'everything else']), [[], ['goals', 'scope', 'everything else']]); // joined they pass 180 px
  assert.deepEqual(wordsOf(of({ kind: 'truck', detail: ['12 t'] })).under, []);
  assert.deepEqual(wordsOf(of({ kind: 'truck', detail: ['12 tons'] })).under, ['12 tons']);
  assert.deepEqual(wordsOf(of({ kind: 'warehouse' })), { inside: [], under: [] });
});
test('a word that would run under a part of the drawing stands under it', () => {
  const [slot] = drawing('folder-locked')!.slots, word = 'ten letter';
  assert.ok(textWidth(word, 'mono500', tokens.type.mono.size) <= slot!.max);
  assert.deepEqual(wordsOf(of({ kind: 'folder-locked', detail: [word] })).under, [word]);
  assert.equal(wordsOf(of({ kind: 'folder', detail: [word] })).inside.length, 1);
});
test('the bars that stand for text are there only when no words are', () => {
  const bars = (detail?: string[]) => drawObject(of({ kind: 'checklist', ...(detail && { detail }) })).match(/data-slot=/g)?.length ?? 0;
  assert.deepEqual([bars(), bars(['goals', 'scope', 'limits']), bars(['goals'])], [3, 0, 3]);
});

test('the box holds the drawing at its own size, then words, title and lines', () => {
  const [, , w, h] = outlineOf('truck').box;
  const plain = nodeBox(of({ kind: 'truck', lines: ['one'] }));
  assert.deepEqual([plain.art.w, plain.art.h], [w, h]);
  assert.equal(plain.h, h + 8 + 26 + 19);
  const named = nodeBox(of({ kind: 'truck', lines: ['one'], detail: ['12 tons'] }));
  assert.equal(named.h, plain.h + tokens.space.detail.line);
  assert.deepEqual(named.labels.map(l => l.part), ['title', 'line-1', 'detail-1']);
  const y = Object.fromEntries(named.labels.map(l => [l.part, l.y]));
  assert.ok(h < y['detail-1']! && y['detail-1']! < y.title! && y.title! < y['line-1']!);
});
test('a long word under an object widens it, as a long title does', () => {
  const word = 'a-very-long-name-for-one-single-thing';
  const long = nodeBox(of({ detail: [word] }));
  assert.equal(long.w, textWidth(word, 'mono500', tokens.type.mono.size));
  assert.equal(long.art.x, (long.w - long.art.w) / 2);
});

test('words on an object with a role are checked on its own ground', () => {
  const ground = (role?: string) => {
    const f = figureOf(figure([of({ kind: 'checklist', detail: ['goals', 'scope', 'limits'], ...(role && { role }) })]));
    return contrastPairs(f).find(p => p.id === 'node-x.detail-1')!.bg;
  };
  assert.notEqual(ground(), ground('db'));
  const roles = Object.keys(tokens.roleHue);
  assert.deepEqual(lint(figure(roles.map(role => of({ id: role, kind: 'checklist', role, detail: ['goals', 'scope', 'limits'] })))), []);
});
test('objects with and without words pass every gate in every theme', () => {
  const kinds: [string, string[]?][] = [['question', ['how fast?']], ['person', ['reviewer']], ['document', ['PDF']], ['browser'], ['phone'], ['queue', ['jobs 4']],
    ['function', ['resize()', '128 MB', '41 ms']], ['agent'], ['timer', ['42 ms']], ['terminal', ['$ curl api', '200 OK', '12 ms']], ['cake'], ['parcel', ['#482']]];
  assert.deepEqual(lint(figure(kinds.map(([kind, detail]) => ({ id: kind, kind, title: kind, lines: [], ...(detail && { detail }) })))), []);
});

test('number format and escaping', () => {
  assert.equal(fmt(-0.001), '0');
  assert.equal(fmt(12.5), '12.5');
  assert.equal(esc('a<b & "c" ]]>\u0001'), 'a&lt;b &amp; &quot;c&quot; ]]&gt;');
});
test('control characters and newlines do not fail the build', () => {
  assert.equal(nodeBox({ ...node('lb'), title: 'a\u0001\nb' }).labels[0]!.text, 'a b');
});
test('a missing glyph names the node and the character, wherever the word stands', () => {
  assert.throws(() => nodeBox({ ...node('lb'), title: '均衡' }), { name: 'SpecError', message: /node "lb".*均/ });
  assert.throws(() => nodeBox(of({ kind: 'warehouse', detail: ['中'] })), /node "x".*中/);
  assert.throws(() => drawObject(of({ kind: 'database', detail: ['中'] })), /node "x".*中/);
  const s = spec();
  s.nodes[0].detail = ['中'];
  assert.ok(lint(parseSpec(s)).some(f => f.gate === 'type' && /no glyph/.test(f.message)));
});
