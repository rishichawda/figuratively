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
