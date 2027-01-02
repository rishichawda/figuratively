import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundleSkill } from '../scripts/bundle.ts';
import { differences } from '../scripts/release-check.ts';

test('the release check finds built files that do not match the source', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-'));
  try {
    await bundleSkill(dir);
    writeFileSync(join(dir, 'SKILL.md'), 'written by hand, not built');
    assert.deepEqual(await differences(dir), []);
    appendFileSync(join(dir, 'scripts/bin/figuratively.mjs'), ' ');
    writeFileSync(join(dir, 'assets/left-over.txt'), 'x');
    appendFileSync(join(dir, 'references/objects.txt'), ' ');
    writeFileSync(join(dir, 'references/spec.md'), 'written by hand too');
    rmSync(join(dir, 'NOTICE'));
    assert.deepEqual(await differences(dir), ['NOTICE', 'assets/left-over.txt', 'references/objects.txt', 'scripts/bin/figuratively.mjs']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
