import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figureOf, lint } from '../src/lint/lint.ts';
import { parseSpec } from '../src/spec/load.ts';

const loop = () => JSON.parse(readFileSync(new URL('../examples/study-loop.json', import.meta.url), 'utf8'));

test('the loop passes every gate and fits a reading column', () => {
  assert.deepEqual(lint(parseSpec(loop())), []);
  assert.ok(figureOf(parseSpec(loop())).layout.width <= 720);
});
test('a turning cable leaves one side and enters the perpendicular one', () => {
  const cables = figureOf(parseSpec(loop())).cables;
  assert.deepEqual(cables.map(c => `${c.fromSide}-${c.toSide}`), ['right-top', 'bottom-right', 'left-bottom', 'top-left']);
});
test('the way back goes around the column when narrow', () => {
  const back = figureOf(parseSpec(loop()), 'light', 'narrow').cables.at(-1)!;
  assert.equal(back.fromSide, back.toSide);
});
test('a turn needs different rows and columns', () => {
  const s = loop();
  s.layout.wide.scope = { col: 2, row: 0 };
  s.layout.wide.run = { col: 1, row: 2 };
  assert.ok(lint(parseSpec(s)).some(f => /edge ask->scope.*different rows and columns/.test(f.message)));
});
