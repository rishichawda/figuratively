import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleSkill } from '../scripts/bundle.ts';
import { drawing, names } from '../src/assets.ts';
import { openBrowser } from '../src/lint/browser.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const root = fileURLToPath(new URL('..', import.meta.url));
let temp: string, skill: string, project: string;

before(async () => {
  temp = mkdtempSync(join(tmpdir(), 'bundle-'));
  skill = join(temp, 'a skill é');
  project = mkdtempSync(join(temp, 'project-'));
  await bundleSkill(skill);
});
after(() => rmSync(temp, { recursive: true, force: true }));

const cli = (args: string[], at = skill) => spawnSync(process.execPath, [join(at, 'scripts/bin/figuratively.mjs'), ...args], { cwd: project, encoding: 'utf8' });
const example = (name: string) => join(skill, 'examples', `${name}.json`);
const files = (dir: string): string[] => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(e => e.isFile()).map(e => relative(dir, join(e.parentPath, e.name))).sort();

test('every example builds into the same SVG as the gallery', () => {
  for (const name of readdirSync(join(root, 'examples')).map(f => f.replace('.json', ''))) {
    const r = cli(['build', example(name), '--out', name]);
    assert.equal(r.status, 0, r.stderr);
    const svgs = readdirSync(join(project, name)).filter(f => f.endsWith('.svg'));
    assert.ok(svgs.length >= 2);
    // the gallery names its still copies the other way round
    const inGallery = (svg: string) => (svg.endsWith('.still.svg') ? `still-${svg.replace('.still.svg', '.svg')}` : svg);
    for (const svg of svgs) assert.equal(readFileSync(join(project, name, svg), 'utf8'), readFileSync(join(root, 'gallery', inGallery(svg)), 'utf8'), svg);
    assert.equal(cli(['lint', example(name)]).status, 0);
  }
});
test('check, pictures and video run with no packages installed', { skip: !chrome && 'no Chrome' }, () => {
  assert.ok(!files(skill).some(f => f.includes('node_modules')));
  for (const name of ['payment-retry', 'scale-out-lab']) assert.equal(cli(['check', example(name)]).status, 0, name);
  for (const format of ['png', 'gif', 'mp4']) {
    const r = cli(['build', example('payment-retry'), '--format', format, '--out', format]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(readdirSync(join(project, format)).some(f => f.endsWith(`.${format}`)));
  }
});
test('any object of the pack is drawn with no packages installed', () => {
  const spec = JSON.parse(readFileSync(example('payment-retry'), 'utf8'));
  spec.nodes[0].kind = 'truck';
  delete spec.nodes[0].detail;
  writeFileSync(join(project, 'truck.json'), JSON.stringify(spec));
  const r = cli(['build', 'truck.json', '--out', 'truck']);
  assert.equal(r.status, 0, r.stderr);
  const shape = / d="[^"]+"/.exec(drawing('truck')!.drawing)![0];
  assert.ok(readFileSync(join(project, 'truck', `${spec.meta.id}.light.svg`), 'utf8').includes(shape));
});
test('the skill carries the list of the pack as the pack wrote it', () => {
  const list = readFileSync(join(skill, 'references/objects.txt'));
  assert.ok(list.equals(readFileSync(join(root, 'node_modules/figuratively-icons/dist/llms.txt'))));
  // a name the list offers is a name the generator draws
  const offered = new Set([...list.toString('utf8').split('\n## Marks\n')[0]!.matchAll(/^ *- ([a-z0-9-]+): /gm)].map(m => m[1]!));
  assert.deepEqual([...offered].sort(), names().sort());
});
test('a name that every object of the language has is still unknown', () => {
  const spec = JSON.parse(readFileSync(new URL('./specs/parcel-journey.json', import.meta.url), 'utf8'));
  spec.nodes[0].kind = 'constructor';
  writeFileSync(join(project, 'bad.json'), JSON.stringify(spec));
  const r = cli(['build', 'bad.json']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /there is no object "constructor"/);
});
test('a linked skill folder works', () => {
  const link = join(temp, 'linked');
  symlinkSync(skill, link);
  const r = cli(['build', example('payment-retry'), '--out', 'linked'], link);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(project, 'linked/payment-retry.light.svg')));
});
test('the licence of everything copied in travels with the skill', () => {
  for (const file of ['LICENSE', 'NOTICE']) assert.equal(readFileSync(join(skill, file), 'utf8'), readFileSync(join(root, file), 'utf8'));
  const notices = readFileSync(join(skill, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  const sections = new Map(notices.split(/^## /m).slice(1).map(s => [s.split(' ')[0]!, s]));
  for (const name of ['ajv', 'fast-deep-equal', 'fast-uri', 'fontverter', 'gifenc', 'harfbuzzjs', 'json-schema-traverse', 'figuratively-icons',
    'mediabunny', 'p-limit', 'pako', 'playwright-core', 'pngjs', 'subset-font', 'wawoff2', 'woff2sfnt-sfnt2woff', 'yocto-queue', 'HarfBuzz', 'woff2', 'Brotli',
    'Emscripten', 'musl', 'Unicode'])
    assert.ok((sections.get(name)?.length ?? 0) > 400, name);
  assert.match(sections.get('playwright-core')!, /NOTICE[\s\S]*ThirdPartyNotices\.txt/);
  // the sidecar files that notice points to, for the packages inlined in its code
  assert.match(sections.get('playwright-core')!, /utilsBundle\.js\.LICENSE\n[\s\S]*\bws@/);
  assert.match(sections.get('mediabunny')!, /Source: https:/);
  // what the two WebAssembly builds carry besides their own source
  assert.match(sections.get('Emscripten')!, /MIT[\s\S]*Permission is hereby granted/);
  assert.match(sections.get('musl')!, /Rich Felker/);
  assert.match(sections.get('Unicode')!, /UNICODE LICENSE V3/);
});
test('a build leaves the pages written by hand alone', async () => {
  const dir = join(temp, 'by-hand');
  cpSync(join(root, 'skills/figuratively/references'), join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), 'by hand');
  await bundleSkill(dir);
  assert.equal(readFileSync(join(dir, 'references/spec.md'), 'utf8'), readFileSync(join(root, 'skills/figuratively/references/spec.md'), 'utf8'));
  assert.equal(readFileSync(join(dir, 'SKILL.md'), 'utf8'), 'by hand');
});
test('two builds give the same files', async () => {
  const again = join(temp, 'again');
  await bundleSkill(again);
  assert.deepEqual(files(again), files(skill));
  for (const f of files(skill)) assert.ok(readFileSync(join(again, f)).equals(readFileSync(join(skill, f))), f);
});
