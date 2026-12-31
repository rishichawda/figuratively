import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserCheck, openBrowser } from '../src/lint/browser.ts';
import { contrastPairs } from '../src/lint/contrast.ts';
import { cues } from '../src/lint/cues.ts';
import { geometry, spacing } from '../src/lint/geometry.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const lab = () => figureOf(parseSpec(spec()));

test('a switch inside a tinted group lints clean', () => {
  const s = spec();
  s.groups.find((g: any) => g.members.includes('lb')).role = 'app';
  assert.deepEqual(lint(parseSpec(s)).filter(f => f.gate === 'contrast'), []);
});
test('lint refuses what build would refuse', () => {
  for (const [value, message] of [['averyverylonglabel', /too wide/], ['日本', /no glyph/]] as const) {
    const s = spec();
    s.nodes[5].detail.label = value;
    s.edges[0].label = '';
    const found = lint(parseSpec(s));
    assert.ok(found.some(f => f.gate === 'type' && message.test(f.message)), value);
    assert.ok(found.some(f => f.gate === 'cues'), 'other findings are still listed');
  }
});
test('text that draws nothing is blank', () => {
  for (const blank of ['\u0001', '\u200B', '\u00AD', ' \u2060']) {
    const s = spec();
    s.nodes[0].title = blank; s.edges[0].label = blank;
    assert.equal(cues({ spec: parseSpec(s) }).length, 2, JSON.stringify(blank));
  }
  const s = spec();
  s.meta.alt = ' ';
  assert.ok(cues({ spec: parseSpec(s) }).some(f => /alt/.test(f.message)));
});
test('margin, container title, labels and plug are gated', () => {
  let f = lab();
  f.layout.nodes.get('client')!.box.x = 2;
  assert.ok(geometry(f).some(x => /margin/.test(x.message)));
  f = lab();
  f.layout.groups.get('replicas')!.titleBox.y += 40;
  assert.ok(spacing(f).some(x => /title of "replicas"/.test(x.message)));
  f = lab();
  f.layout.nodes.get('client')!.labels[0]!.y -= 60;
  assert.ok(geometry(f).some(x => /label of "client"/.test(x.message)));
  f = lab();
  f.cables[0]!.end.x -= 100;
  assert.ok(geometry(f).some(x => /plug/.test(x.message)));
});
test('every outline the figure draws has a contrast pair', () => {
  const s = spec();
  s.groups[0].container = 'brackets';
  const pairs = contrastPairs(figureOf(parseSpec(s)));
  assert.ok(pairs.some(p => p.id === 'outline-group-replicas'));
  assert.ok(pairs.some(p => p.id === 'outline-db'));
});
test('the browser check covers mono text and short labels', async t => {
  if (!(await openBrowser().then(async b => (await b.close(), true), () => false))) return t.skip('no installed Chrome');
  const svg = await renderSvg(parseSpec(spec()), 'light');
  for (const rule of [/@font-face\{font-family:GFMono;font-weight:500[^}]*\}/, /@font-face\{font-family:GFSans;font-weight:600[^}]*\}/]) {
    assert.match(svg, rule);
    const found = await browserCheck(svg.replace(rule, ''), lab(), [360]);
    assert.ok(found.some(f => f.gate === 'type' && /did not load/.test(f.message)), String(rule));
  }
  const long = svg.replace(/(<text id="node-redis\.detail-2"[^>]*>)[^<]*/, '$14821482148214821');
  assert.ok((await browserCheck(long, lab(), [360])).some(f => /slot/.test(f.message)));
});
/** Two databases in one group, linted wide. */
const pair = (container: string, role?: string, node: object = {}) => parseSpec({
  meta: { id: 'p', title: 't', alt: 'a', themes: ['light'] },
  nodes: ['a', 'b'].map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: ['kept'], detail: { table: id }, ...node })),
  edges: [{ from: 'a', to: 'b', label: 'copy', show: true }], groups: [{ id: 'g', title: 'Group', members: ['a', 'b'], container, ...(role ? { role } : {}) }],
  layout: { wide: { a: { col: 0, row: 0 }, b: { col: 1, row: 0 } } },
});
test('a group that paints nothing is no ground for a label', () => {
  const grounds = (container: string) => new Set(contrastPairs(figureOf(pair(container, 'app'))).filter(p => p.id === 'edge-a.b.text').map(p => p.bg));
  assert.deepEqual([...grounds('well')], [tokens.light.page, tokens.light.groupFill.app]);
  assert.deepEqual([...grounds('brackets')], [tokens.light.page]);
});
test('a group with uneven space at its sides is a finding', () => {
  const f = figureOf(pair('well'));
  assert.deepEqual(spacing(f), []);
  const { box } = f.layout.groups.get('g')!;
  box.w += 30;
  assert.deepEqual(spacing(f).map(x => x.message), ['"g" has 32 px left of its members and 62 px right']);
});
test('a group taller than the room its members need is a finding', () => {
  const f = figureOf(pair('well'));
  f.layout.groups.get('g')!.box.h += 30;
  assert.deepEqual(spacing(f).map(x => x.message), ['"g" has 32 px above its members and 62 px below']);
});
test('a member closer to its wall than 32 px is a finding', () => {
  const f = figureOf(pair('well'));
  const { box } = f.layout.groups.get('g')!;
  box.x += 20;
  box.w -= 20;
  assert.ok(spacing(f).some(x => x.message === '"g" and "a" are 12 px apart; 32 px is the minimum'));
});
test('a group title off its place or over a member is a finding', () => {
  const unclear = ['the title of "g" is not clear inside its wall'];
  let f = figureOf(pair('well'));
  f.layout.groups.get('g')!.titleBox.y -= 10;
  assert.deepEqual(spacing(f).map(x => x.message), unclear, 'above its place');
  f = figureOf(pair('well'));
  f.layout.groups.get('g')!.titleBox.x = f.layout.nodes.get('a')!.box.x + 20;
  assert.deepEqual(spacing(f).map(x => x.message), unclear, 'over a member');
});
test('a cable shorter than its minimum is a finding, straight or around a corner', () => {
  let f = figureOf(pair('well'));
  let [a, b] = [f.layout.nodes.get('a')!.shape, f.layout.nodes.get('b')!.shape];
  b.x = a.x + a.w + 30;
  assert.deepEqual(spacing(f).map(x => x.message), ['"a" and "b" are 30 px apart; 48 px is the minimum']);
  const corner = pair('well');
  corner.layout.wide.b = { col: 1, row: 1 };
  corner.edges[0] = { from: 'a', to: 'b', label: 'copy', turn: 'across-down' };
  f = figureOf(corner);
  [a, b] = [f.layout.nodes.get('a')!.shape, f.layout.nodes.get('b')!.shape];
  // the cable leaves the middle of a's side and comes down on b
  b.y = a.y + a.h / 2 + 10;
  assert.deepEqual(spacing(f).map(x => x.message), ['"a" and "b" are 10 px apart; 24 px is the minimum']);
});
test('blank text under a title or inside an object is a cue finding', () => {
  const messages = (node: object) => cues({ spec: pair('well', undefined, node) }).map(f => f.message);
  assert.deepEqual(messages({}), []);
  assert.deepEqual(messages({ lines: ['kept', ' '] }), ['line 2 under the title of "a" is empty', 'line 2 under the title of "b" is empty']);
  assert.deepEqual(messages({ detail: { table: '' } }), ['detail text 1 of "a" is empty', 'detail text 1 of "b" is empty']);
});
