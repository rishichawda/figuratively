import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastGate } from '../src/lint/contrast.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { contrast, softEdge } from '../src/theme/color.ts';
import { grey } from '../src/theme/theme.ts';
import { spec } from './helpers.ts';

const themed = (themes: string[]) => { const s = spec(); s.meta.themes = themes; return parseSpec(s); };
const colours = (svg: string) => [...svg.matchAll(/(?:fill|stroke|flood-color)="(#[0-9A-Fa-f]{6})"/g)].map(m => m[1]!);

test('grey keeps the contrast of a colour', () => {
  for (const c of ['#6D4BD0', '#F6C453', '#16805C']) assert.ok(Math.abs(contrast(grey(c), '#FFFFFF') - contrast(c, '#FFFFFF')) < 0.05, c);
});
test('the monotone figure has only greys', async () => {
  const all = colours(await renderSvg(themed(['mono']), 'mono'));
  assert.ok(all.length > 20);
  for (const c of all) assert.equal(new Set([c.slice(1, 3), c.slice(3, 5), c.slice(5, 7)]).size, 1, c);
});
test('dusk is dark and passes contrast, as do the others', async () => {
  const s = themed(['light', 'dusk', 'mono']);
  assert.match(await renderSvg(s, 'dusk'), /fill="#1B2233"/);
  for (const theme of s.meta.themes) assert.deepEqual(contrastGate(figureOf(s, theme)), [], theme);
  assert.deepEqual(lint(s), []);
});
test('a soft edge on a dark ground is muted, not white', () => {
  const edge = softEdge('#6D4BD0', '#222A40', 3.6);
  assert.ok(contrast(edge, '#222A40') >= 3.6 && contrast(edge, '#222A40') < 4, edge);
});
test('a theme listed twice is rejected', () => assert.throws(() => themed(['light', 'light']), { name: 'SpecError', message: /themes/ }));
