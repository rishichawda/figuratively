/** Fails when the built files committed in the skill folder are not what the source builds now. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleSkill } from './bundle.ts';

/** Every built file under the folder; SKILL.md, references/spec.md and the manifest are written by hand. */
function built(dir: string): string[] {
  const under = (top: string) => existsSync(join(dir, top))
    ? readdirSync(join(dir, top), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => relative(dir, join(e.parentPath, e.name)).replaceAll(sep, '/'))
    : [];
  return [...['scripts', 'assets', 'examples', 'schema'].flatMap(under), ...['LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', 'references/objects.txt'].filter(f => existsSync(join(dir, f)))];
}

export async function differences(dir: string): Promise<string[]> {
  const fresh = mkdtempSync(join(tmpdir(), 'release-check-'));
  try {
    await bundleSkill(fresh);
    const read = (root: string, file: string) => existsSync(join(root, file)) ? readFileSync(join(root, file)) : undefined;
    return [...new Set([...built(fresh), ...built(dir)])].sort().filter(file => {
      const a = read(fresh, file), b = read(dir, file);
      return !a || !b || !a.equals(b);
    });
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stale = await differences(fileURLToPath(new URL('../skills/figuratively', import.meta.url)));
  if (stale.length) {
    console.error(`Built files do not match the source; run "npm run bundle":\n${stale.join('\n')}`);
    process.exitCode = 1;
  }
}
