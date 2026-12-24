import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
  const commands = [...read('skills/guide-figure/SKILL.md').matchAll(/node dist\/cli\.js (\w+)([^\n]*)/g)];
  assert.ok(commands.length >= 2);
  for (const [, command, rest] of commands) {
    assert.match(usage, new RegExp(`figure ${command} <spec\\.json>`), command);
    for (const flag of rest!.match(/--[a-z]+/g) ?? []) assert.ok(usage.includes(`[${flag} `), flag);
  }
});
test('the plugin manifest names the plugin', () => {
  assert.equal(JSON.parse(read('.claude-plugin/plugin.json')).name, 'guide-figure');
});
