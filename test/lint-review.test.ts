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
