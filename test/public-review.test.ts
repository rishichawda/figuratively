import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const skill = () => read('skills/guide-figure/SKILL.md');

test('the skill asks for a draft alt before the first check', () => {
  assert.match(skill(), /draft `meta\.alt`[\s\S]*node dist\/cli\.js check/);
});

test('the skill says what happens to a wide figure that does not fit', () => {
  assert.match(skill(), /no `<picture>`/);
  assert.match(skill(), /two columns/);
});
