import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { npmReadme } from '../scripts/npm-readme.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json'));
const at = 'https://github.com/rishichawda/figuratively';
const raw = `https://raw.githubusercontent.com/rishichawda/figuratively/v${version}/`;
const images = (text: string) => [...text.matchAll(/<img src="([^"]+)"/g)].map(m => m[1]!);

test('the README on npm shows each picture once, in its light version', () => {
  const readme = read('README.md');
  const shown = images(npmReadme(readme));
  const light = images(readme).filter(src => !src.endsWith('#gh-dark-mode-only')).map(src => src.replace('#gh-light-mode-only', ''));
  assert.ok(light.includes('brand/lockup-light.png'));
  assert.deepEqual(shown, light.map(src => (src.startsWith('https:') ? src : raw + src)));
  assert.equal(new Set(shown).size, shown.length);
  assert.doesNotMatch(npmReadme(readme), /mode-only|<source |lockup-dark|\.dusk\./);
});
test('the README on npm keeps every word of the one on GitHub', () => {
  const readme = read('README.md');
  const words = (text: string) => text.replace(/<[^>]*>/g, '').replace(/\]\([^)]*\)/g, ']');
  assert.equal(words(npmReadme(readme)), words(readme));
});
test('the README on npm points at the files of its own release', () => {
  // npm resolves a relative address against the default branch, which moves on
  const text = npmReadme(read('README.md'));
  assert.deepEqual([...text.matchAll(/(?:src="|href="|\]\()(?!https:|#)[^")]*/g)].map(m => m[0]), []);
  assert.ok(text.includes(`<a href="${at}/blob/v${version}/gallery/scale-out-lab.light.svg"><img src="${raw}gallery/scale-out-lab.light.svg"`));
  assert.ok(text.includes(`](${at}/blob/v${version}/examples/)`));
  assert.ok(text.includes('href="#install"'));
});
test('a picture that the npm README cannot show stops the publish', () => {
  assert.throws(() => npmReadme('![logo](logo.png#gh-dark-mode-only)'), /npm README/);
  assert.throws(() => npmReadme('<picture><source media="(prefers-color-scheme: dark)" srcset="a.png">\n<img src="b.png"></picture>'), /npm README/);
});
