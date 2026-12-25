import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the landing styles take every colour from the theme', () => {
  const read = (name: string) => readFileSync(new URL(`../src/styles/${name}`, import.meta.url), 'utf8');
  const landing = read('landing.css');
  assert.deepEqual(landing.match(/#[0-9A-Fa-f]{3,8}\b|\b(?:rgb|hsl|okl(?:ab|ch))a?\((?!from )[^)]*\)/g) ?? [], []);
  const theme = read('theme.css');
  const missing = new Set([...landing.matchAll(/var\((--fig-[a-z-]+)/g)].map(m => m[1]!).filter(name => !theme.includes(`${name}:`)));
  assert.deepEqual([...missing], []);
});
