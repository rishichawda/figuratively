import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { partSvg } from '../scripts/site-parts.ts';
import { unmoving } from '../src/render/still.ts';
import { themePalette } from '../src/theme/theme.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseDraft, parseSpec } from '../src/spec/load.ts';
import { placeDraft } from '../src/place/place.ts';
import { figureOf, lint } from '../src/lint/lint.ts';

const at = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) => readFileSync(at(path), 'utf8');

test('every relative link and image in the public pages exists', () => {
  for (const page of ['README.md', 'CONTRIBUTING.md', 'NOTICE', 'CHANGELOG.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md']) {
    const text = read(page);
    const links = [...text.matchAll(/\]\(([^)#]+)[^)]*\)|src="([^"]+)"/g)].map(m => m[1] ?? m[2]!).filter(l => !/^https?:/.test(l));
    for (const link of links) assert.ok(existsSync(at(link)), `${page}: ${link}`);
  }
  assert.match(read('README.md'), /src="gallery\/|\]\(gallery\//);
});
test('credits and licences are listed', () => {
  const text = read('README.md') + read('NOTICE');
  for (const name of ['figuratively icons', 'figuratively-icons', 'Inter', 'JetBrains Mono', 'mediabunny', 'Open Font License'])
    assert.ok(text.includes(name), name);
});
test('the gallery shows what the generator draws now', async () => {
  const names = readdirSync(at('gallery')).filter(n => n.endsWith('.svg') && !n.startsWith('still-'));
  assert.ok(names.length >= 6);
  for (const name of names) {
    const [id, theme, narrow] = name.split('.');
    if (id!.startsWith('part-')) {
      assert.equal(read(`gallery/${name}`), await partSvg(id!.slice(5), themePalette(theme as 'light')), `${name}: run node scripts/gallery.ts`);
      continue;
    }
    const spec = parseSpec(JSON.parse(read(`examples/${id}.json`)));
    assert.equal(read(`gallery/${name}`), await renderSvg(spec, theme as 'light', narrow === 'narrow' ? 'narrow' : 'wide'), `${name}: run node scripts/gallery.ts`);
  }
});
test('every moving drawing has a still copy for the pause button, and no other', () => {
  const names = readdirSync(at('gallery')).filter(n => n.endsWith('.svg'));
  const moving = names.filter(n => !n.startsWith('still-'));
  for (const name of moving) {
    const still = unmoving(read(`gallery/${name}`));
    assert.equal(names.includes(`still-${name}`), still !== null, name);
    if (still) assert.equal(read(`gallery/still-${name}`), still, `still-${name}: run node scripts/gallery.ts`);
  }
  assert.equal(names.filter(n => n.startsWith('still-')).every(n => moving.includes(n.slice(6))), true);
});

test('the gallery holds what the pages show', () => {
  const names = new Set(readdirSync(at('gallery')));
  for (const id of ['agent-tools', 'scale-out-lab', 'payment-retry', 'sleep-study', 'news-tip'])
    for (const theme of ['light', 'dusk'])
      for (const end of ['svg', 'narrow.svg']) assert.ok(names.has(`${id}.${theme}.${end}`), `${id}.${theme}.${end}`);
  for (const theme of ['light', 'dusk'])
    for (const file of [`agent-tools.${theme}.gif`, `payment-retry.${theme}.gif`, `news-tip.${theme}.mp4`, `agent-tools.${theme}.mp4`]) assert.ok(names.has(file), file);
  assert.ok(names.has('scale-out-lab.mono.svg'));
});
test('the README opens with the logo in both themes and shows the examples at full size', () => {
  const readme = read('README.md');
  assert.ok(readme.indexOf('brand/lockup-light.png') > -1 && readme.indexOf('brand/lockup-light.png') < readme.indexOf('Describe it.'));
  // GitHub hides one of each pair by its own theme setting; the link and the image both carry the fragment
  const pairs = [
    ['brand/lockup-dark.png', 'brand/lockup-light.png', 254],
    ['gallery/scale-out-lab.dusk.svg', 'gallery/scale-out-lab.light.svg', 776],
    ['gallery/payment-retry.dusk.narrow.svg', 'gallery/payment-retry.light.narrow.svg', 320],
    ['gallery/agent-tools.dusk.narrow.svg', 'gallery/agent-tools.light.narrow.svg', 320],
  ] as const;
  for (const [dark, light, width] of pairs)
    for (const [file, mode] of [[dark, 'dark'], [light, 'light']]) {
      const src = `${file}#gh-${mode}-mode-only`;
      assert.match(readme, new RegExp(`<a href="${src}">(<picture><source [^>]*>)?<img src="${src}"`), src);
      assert.match(readme, new RegExp(`<img src="${src}"[^>]* width="${width}"`));
    }
});
test('the README shows a figure, then install, then what to ask', () => {
  const readme = read('README.md');
  const order = ['Describe it. Your agent draws it.', 'gallery/scale-out-lab.light.svg', '\n## Install', '/plugin marketplace add rishichawda/figuratively',
    '/plugin install figuratively@figuratively', 'npx skills add rishichawda/figuratively', '\n## Ask your agent', '\n## What you get', '<details>', 'npm install -g figuratively@alpha', '\n## Future scope'
  ].map(mark => readme.indexOf(mark));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), String(order));
  assert.doesNotMatch(readme, /not public|first release|not yet published/i);
});
test('the main figure of the README is the narrow one on a phone', () => {
  const readme = read('README.md');
  for (const [theme, mode] of [['dusk', 'dark'], ['light', 'light']]) {
    const src = `gallery/scale-out-lab.${theme}.svg#gh-${mode}-mode-only`;
    // the fragment on the link hides the whole picture in the other theme
    assert.ok(readme.includes(`<a href="${src}"><picture><source media="(max-width: 700px)" srcset="gallery/scale-out-lab.${theme}.narrow.svg" width="320"><img src="${src}"`), src);
  }
  for (const [, file] of readme.matchAll(/srcset="([^"]+)"/g)) assert.ok(existsSync(at(file!)), file);
});
test('CONTRIBUTING says that a stale gallery fails the tests', () => {
  assert.match(read('CONTRIBUTING.md'), /tests fail while `gallery\/` is out of date/);
});
test('the README explains placement with an example that works', () => {
  const readme = read('README.md');
  for (const word of ['figuratively place', '`meta.fit`', '`scroll`', '`shrink`', '`phone`']) assert.ok(readme.includes(word), word);
  assert.doesNotMatch(readme.split('\n## Future scope')[1]!, /placement|placed on a grid/i);
  const examples = [...readme.matchAll(/```json\n([\s\S]*?)```/g)].map(m => JSON.parse(m[1]!));
  assert.equal(examples.length, 1);
  assert.equal(examples[0].layout, undefined);
  const placed = placeDraft(parseDraft(examples[0]))!;
  assert.deepEqual([placed.count, placed.crossings, lint(placed.spec)], [examples[0].nodes.length, 0, []]);
});
test('the site names every command and every fit', () => {
  const page = (name: string) => read(`site/src/content/docs/${name}.md`);
  for (const [, command] of read('src/cli.ts').matchAll(/^(?:const USAGE = `usage:| {6}) figuratively (\w+) </gm)) assert.ok(page('command-line').includes(`| \`${command}\` |`), command);
  for (const fit of ['scroll', 'shrink', 'phone']) assert.ok(page('write-a-spec').includes(`| \`${fit}\` |`), fit);
  for (const name of ['placeDraft', 'parseDraft', 'loadDraft', 'formatSpec', 'PlacingError']) assert.ok(page('use-from-code').includes(`| \`${name}`), name);
  assert.match(page('write-a-spec'), /^## Place them$/m);
});
test('the landing page shows the size that place prints for the tip now', () => {
  const draft = JSON.parse(read('examples/news-tip.json'));
  delete draft.layout;
  for (const edge of draft.edges) delete edge.turn;
  const placed = placeDraft(parseDraft(draft))!;
  const { width, height } = figureOf(placed.spec).layout;
  assert.ok(read('site/src/data/landing.json').includes(`placed ${placed.count} objects: ${Math.round(width)} x ${Math.round(height)} px, ${placed.crossings} crossings`), `${width} x ${height}`);
});
