import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../src/lint/browser.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the skill has a name and a trigger description', () => {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(read('skills/figuratively/SKILL.md'))![1]!;
  assert.match(front, /^name: figuratively$/m);
  assert.match(front, /^description: Use when /m);
});
test('every spec field and node kind is in the reference', () => {
  const reference = read('skills/figuratively/references/spec.md');
  const words = new Set<string>();
  (function walk(part: any) {
    if (!part || typeof part !== 'object') return;
    for (const name of Object.keys(part.properties ?? {})) words.add(name);
    if (typeof part.properties?.kind?.const === 'string') words.add(part.properties.kind.const);
    Object.values(part).forEach(walk);
  })(JSON.parse(read('schema/figure.schema.json')));
  assert.ok(words.has('checklist') && words.has('stacks'));
  for (const word of words) assert.ok(reference.includes(`\`${word}\``), word);
});
test('every figure command in the skill exists', () => {
  const usage = read('src/cli.ts');
  const commands = [...read('skills/figuratively/SKILL.md').matchAll(/^ *node "\$\{CLAUDE_SKILL_DIR\}\/scripts\/bin\/figuratively\.mjs" (\w+)([^\n]*)/gm)];
  assert.ok(commands.length >= 2);
  for (const [, command, rest] of commands) {
    assert.match(usage, new RegExp(`figuratively ${command} <spec\\.json>`), command);
    for (const flag of rest!.match(/--[a-z]+/g) ?? []) assert.ok(usage.includes(`[${flag} `), flag);
  }
});
test('the skill needs nothing installed and no checkout', () => {
  const skill = read('skills/figuratively/SKILL.md');
  assert.doesNotMatch(skill, /npm (install|run)|dist\/cli|repository root|checkout/);
  assert.match(skill, /`scripts\/bin\/figuratively\.mjs` beside this file/);
  assert.match(skill, /downloads `playwright-core` the first time/);
});
test('the marketplace entry is the skill folder, whose manifest names the plugin', () => {
  const [plugin, ...rest] = JSON.parse(read('.claude-plugin/marketplace.json')).plugins;
  assert.equal(rest.length, 0);
  assert.equal(plugin.name, 'figuratively');
  assert.equal(plugin.source, './skills/figuratively');
  assert.equal(JSON.parse(read('skills/figuratively/.claude-plugin/plugin.json')).name, plugin.name);
  assert.ok(!existsSync(new URL('../.claude-plugin/plugin.json', import.meta.url)));
});
test('the plugin manifest points where the package does', () => {
  const plugin = JSON.parse(read('skills/figuratively/.claude-plugin/plugin.json'));
  const own = JSON.parse(read('package.json'));
  assert.equal(plugin.homepage, own.homepage);
  assert.equal(`git+${plugin.repository}.git`, own.repository.url);
  assert.equal(plugin.version, own.version);
});
test('the skill says what it is not for', () => {
  assert.match(read('skills/figuratively/SKILL.md'), /^Not for .*sequence.*class.*Gantt/m);
});
const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);
const noShell = process.platform === 'win32' && 'the commands are for a POSIX shell';
test('the screenshot commands in the skill give both pictures', { skip: noShell || (!chrome && 'no installed Chrome') }, async t => {
  const commands = [...read('skills/figuratively/SKILL.md').matchAll(/^ *npx (playwright-core screenshot .*)$/gm)].map(m => m[1]!);
  assert.equal(commands.length, 2);
  const folder = mkdtempSync(join(tmpdir(), 'a look '));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const figure = parseSpec(spec());
  writeFileSync(join(folder, 'x.light.svg'), await renderSvg(figure, 'light', 'wide'));
  writeFileSync(join(folder, 'x.light.narrow.svg'), await renderSvg(figure, 'light', 'narrow'));
  // the installed copy instead of the one npx would download
  const cli = fileURLToPath(new URL('../node_modules/playwright-core/cli.js', import.meta.url));
  const widths = commands.map(command => {
    const run = command.replace('playwright-core', '"$NODE" "$CLI"').replaceAll('figures/<id>', 'x').replaceAll('figures/', '');
    const r = spawnSync('sh', ['-c', run], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE: process.execPath, CLI: cli } });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    // the width in a PNG header
    return readFileSync(join(folder, run.split(' ').at(-1)!)).readUInt32BE(16);
  });
  assert.equal(widths[1], 320);
  assert.ok(widths[0]! > 320);
});
test('the marketplace passes validation', { skip: spawnSync('claude', ['--version']).status !== 0 && 'no claude' }, () => {
  const r = spawnSync('claude', ['plugin', 'validate', '.'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /warning/i);
});
