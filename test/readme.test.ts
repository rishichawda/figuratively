import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';

const at = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) => readFileSync(at(path), 'utf8');

test('every relative link and image in the public pages exists', () => {
  for (const page of ['README.md', 'CONTRIBUTING.md', 'NOTICE']) {
    const text = read(page);
    const links = [...text.matchAll(/\]\(([^)#]+)[^)]*\)|src="([^"]+)"/g)].map(m => m[1] ?? m[2]!).filter(l => !/^https?:/.test(l));
    for (const link of links) assert.ok(existsSync(at(link)), `${page}: ${link}`);
  }
  assert.match(read('README.md'), /src="gallery\/|\]\(gallery\//);
});
test('credits and licences are listed', () => {
  const text = read('README.md') + read('NOTICE');
  for (const name of ['Lucide', 'Inter', 'JetBrains Mono', 'mediabunny', 'Open Font License', 'ISC'])
    assert.ok(text.includes(name), name);
});
test('the gallery shows what the generator draws now', async () => {
  const names = readdirSync(at('gallery')).filter(n => n.endsWith('.svg'));
  assert.ok(names.length >= 6);
  for (const name of names) {
    const [id, theme, narrow] = name.split('.');
    const spec = parseSpec(JSON.parse(read(`examples/${id}.json`)));
    assert.equal(read(`gallery/${name}`), await renderSvg(spec, theme as 'light', narrow === 'narrow' ? 'narrow' : 'wide'), `${name}: run node scripts/gallery.ts`);
  }
});
test('the gallery holds what the pages show', () => {
  const names = new Set(readdirSync(at('gallery')));
  for (const id of ['request-path', 'scale-out-lab', 'study-loop', 'parcel-journey'])
    for (const theme of ['light', 'dusk'])
      for (const end of ['svg', 'narrow.svg']) assert.ok(names.has(`${id}.${theme}.${end}`), `${id}.${theme}.${end}`);
  for (const end of ['light.gif', 'dusk.gif', 'light.mp4', 'dusk.mp4']) assert.ok(names.has(`request-path.${end}`), end);
  assert.ok(names.has('request-path.mono.svg'));
});
test('the README starts with asking the agent, then installing, before any command or JSON', () => {
  const readme = read('README.md');
  const order = ['> ', '/plugin marketplace add rishichawda/figuratively', '/plugin install figuratively@figuratively', 'npx skills add rishichawda/figuratively', '.json'].map(mark => readme.indexOf(mark));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), String(order));
  assert.ok(order[0]! < readme.indexOf('\n## '), 'the request comes before any section');
  assert.match(readme.slice(0, order[4]), /from the first release/i);
});
