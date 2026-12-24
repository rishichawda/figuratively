import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the screenshot address works for a project folder with # % and spaces', () => {
  const skill = read('skills/figuratively/SKILL.md');
  const addresses = [...skill.matchAll(/"(\$\(node -p [^\n]*?\))"/g)].map(m => m[1]!);
  assert.equal(addresses.length, 2);
  assert.doesNotMatch(skill, /file:\/\/\$PWD/);
  const temp = mkdtempSync(join(tmpdir(), 'shot-')), dir = join(temp, 'my proj é#%');
  try {
    mkdirSync(join(dir, 'figures'), { recursive: true });
    const command = addresses[0]!.replace('<id>', 'a');
    writeFileSync(join(dir, 'figures/a.light.svg'), '<svg/>');
    const out = execFileSync('sh', ['-c', `printf %s "${command}"`], { cwd: dir, encoding: 'utf8' });
    assert.equal(out, pathToFileURL(execFileSync(process.execPath, ['-p', 'process.cwd()'], { cwd: dir, encoding: 'utf8' }).trim() + '/figures/a.light.svg').href);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
