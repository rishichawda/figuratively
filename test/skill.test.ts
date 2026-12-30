import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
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
test('the skill places, then checks, then builds', () => {
  const skill = read('skills/figuratively/SKILL.md');
  const at = ['place', 'check', 'build'].map(command => skill.indexOf(`figuratively.mjs" ${command} figures/figure.json`));
  assert.ok(at[0]! > 0 && at[0]! < at[1]! && at[1]! < at[2]!, String(at));
  // positions are found, not asked for
  assert.match(skill, /Leave out `layout`/);
});
test('the skill says how to choose for a figure that is too wide', () => {
  const [, section = ''] = read('skills/figuratively/SKILL.md').split('\n## When it is too wide\n');
  const [text = ''] = section.split('\n## ');
  const order = ['What the user said wins', '1. ', '2. ', 'fewer objects, or two figures'].map(mark => text.indexOf(mark));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), String(order));
  for (const fit of ['scroll', 'shrink', 'phone']) assert.ok(text.includes(`\`${fit}\``), fit);
});
test('the skill needs nothing installed and no checkout', () => {
  const skill = read('skills/figuratively/SKILL.md');
  assert.doesNotMatch(skill, /npm (install|run)|npx|dist\/cli|repository root|checkout/);
  assert.match(skill, /`scripts\/bin\/figuratively\.mjs` beside this file/);
  assert.match(skill, /build figures\/figure\.json --format png --out figures/);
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
test('the marketplace passes validation', { skip: spawnSync('claude', ['--version']).status !== 0 && 'no claude' }, () => {
  const r = spawnSync('claude', ['plugin', 'validate', '.'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /warning/i);
});
