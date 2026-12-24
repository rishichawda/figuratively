import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the skill has a name and a trigger description', () => {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(read('skills/guide-figure/SKILL.md'))![1]!;
  assert.match(front, /^name: guide-figure$/m);
  assert.match(front, /^description: Use when /m);
});
test('every spec field and node kind is in the reference', () => {
  const reference = read('skills/guide-figure/references/spec.md');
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
  const commands = [...read('skills/guide-figure/SKILL.md').matchAll(/^ *node "\$\{CLAUDE_SKILL_DIR\}\/scripts\/bin\/figure\.mjs" (\w+)([^\n]*)/gm)];
  assert.ok(commands.length >= 2);
  for (const [, command, rest] of commands) {
    assert.match(usage, new RegExp(`figure ${command} <spec\\.json>`), command);
    for (const flag of rest!.match(/--[a-z]+/g) ?? []) assert.ok(usage.includes(`[${flag} `), flag);
  }
});
test('the skill needs nothing installed and no checkout', () => {
  const skill = read('skills/guide-figure/SKILL.md');
  assert.doesNotMatch(skill, /npm (install|run)|dist\/cli|repository root|checkout/);
  assert.match(skill, /`scripts\/bin\/figure\.mjs` beside this file/);
  assert.match(skill, /downloads `playwright-core` the first time/);
});
test('the marketplace entry is the skill folder, whose manifest names the plugin', () => {
  const [plugin, ...rest] = JSON.parse(read('.claude-plugin/marketplace.json')).plugins;
  assert.equal(rest.length, 0);
  assert.equal(plugin.name, 'guide-figure');
  assert.equal(plugin.source, './skills/guide-figure');
  assert.equal(JSON.parse(read('skills/guide-figure/.claude-plugin/plugin.json')).name, plugin.name);
  assert.ok(!existsSync(new URL('../.claude-plugin/plugin.json', import.meta.url)));
});
test('the marketplace passes validation', { skip: spawnSync('claude', ['--version']).status !== 0 && 'no claude' }, () => {
  const r = spawnSync('claude', ['plugin', 'validate', '.'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /warning/i);
});
