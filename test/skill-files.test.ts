import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundleSkill } from '../scripts/bundle.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every file the skill pages name exists in the built folder', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'named-'));
  try {
    await bundleSkill(dir);
    const pages = read('skills/figuratively/SKILL.md') + read('skills/figuratively/references/spec.md');
    const named = [...pages.matchAll(/`((?:scripts|schema|assets|examples|references)\/[\w./-]+)`/g)].map(m => m[1]!);
    assert.ok(named.includes('schema/figure.schema.json'));
    for (const file of named) assert.ok(existsSync(join(dir, file)), file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
