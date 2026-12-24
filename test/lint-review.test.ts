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
  f.cables[0]!.plug.x -= 100;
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
    assert.ok(found.some(f => f.gate === 'type' && /font/.test(f.message)), String(rule));
  }
  const long = svg.replace(/(<text id="node-redis\.detail-2"[^>]*>)[^<]*/, '$14821482148214821');
  assert.ok((await browserCheck(long, lab(), [360])).some(f => /slot/.test(f.message)));
});
