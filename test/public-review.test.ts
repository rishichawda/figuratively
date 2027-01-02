import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const skill = () => read('skills/figuratively/SKILL.md');

test('the skill asks for a draft alt before the first check', () => {
  assert.match(skill(), /draft `meta\.alt`[\s\S]*figuratively\.mjs" check/);
});

test('the skill says what happens to a wide figure that does not fit', () => {
  assert.match(skill(), /snippet shows only the narrow figure \| .*`meta\.fit`/);
  assert.match(skill(), /fewer objects, or split it into two figures/);
});

test('the objects are credited to their pack, and nothing names the one before', () => {
  assert.match(read('NOTICE'), /^- figuratively-icons, Apache-2\.0: /m);
  const root = fileURLToPath(new URL('..', import.meta.url));
  // the changelog tells what was; the release writes the built files of the skill
  const builtOrPast = /^(CHANGELOG\.md|skills\/figuratively\/(scripts\/|assets\/|examples\/|schema\/|NOTICE|THIRD_PARTY_NOTICES\.md))/;
  const before = new RegExp(['luc', 'ide'].join(''), 'i');
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  assert.deepEqual(tracked.filter(f => !builtOrPast.test(f) && existsSync(join(root, f)) && before.test(readFileSync(join(root, f), 'latin1'))), []);
});

test('the skill sends the agent to the list of objects, and to no table of its own', () => {
  assert.match(skill(), /references\/objects\.txt/);
  const reference = read('skills/figuratively/references/spec.md');
  assert.match(reference, /objects\.txt/);
  assert.match(reference, /`role`/);
  assert.doesNotMatch(skill() + reference, /`(icon|switch|chip|timer)`/);
  assert.doesNotMatch(skill(), /too wide for its slot/);
});

test('the README never shows a figure smaller than it was drawn, the hero apart', () => {
  // the hero is the author's pick and wider than a README column; a click opens it at full size
  const hero = 'gallery/scale-out-lab.';
  const images = [...read('README.md').matchAll(/<img src="(gallery\/[^"#]+)[^"]*"([^>]*)>/g)].filter(m => !m[1]!.startsWith(hero));
  assert.ok(images.length >= 2);
  for (const [, file, attributes] of images) {
    const natural = Number(/width="([\d.]+)"/.exec(read(file!))![1]);
    const shown = Number(/ width="(\d+)"/.exec(attributes!)?.[1] ?? natural);
    // 720 px is about what a README column holds
    assert.ok(shown >= natural && natural <= 720, `${file}: ${natural} shown at ${shown}`);
  }
});

test('the example alt text reads as a sentence', () => {
  assert.match(read('test/specs/parcel-journey.json'), /slower than the step before it\./);
});

test('following the README writes nothing into the checkout', () => {
  for (const [, out] of read('README.md').matchAll(/--out (\S+)/g)) assert.ok(out!.startsWith('../'), out);
  assert.doesNotMatch(read('README.md'), /(check|build) figure\.json/);
});

test('the skill never writes into its own folder', () => {
  for (const [, out] of skill().matchAll(/--out (\S+)/g)) assert.equal(out, 'figures');
});
