/**
 * Commits the built skill folder through GitHub's API. A commit a workflow's token makes there
 * with no author or committer is signed by GitHub, which one made with git on the runner is not.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Options {
  root: string; api: string; repository: string; branch: string; token: string; message: string;
  request?: (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<Response>;
}

/** The new commit's id, or nothing when the built files already match. */
export async function commitBuilt({ root, api, repository, branch, token, message, request = fetch }: Options): Promise<string | undefined> {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
  git('add', '-A', 'skills');
  const fields = git('diff', '--cached', '--name-status', '--no-renames', '-z').split('\0').filter(Boolean);
  if (!fields.length) return undefined;

  const call = async (method: string, path: string, body?: object): Promise<any> => {
    const answer = await request(`${api}/repos/${repository}/${path}`, {
      method, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body),
    });
    if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${await answer.text()}`);
    return answer.json();
  };
  const parent = git('rev-parse', 'HEAD').trim();
  const tree: { path: string; mode: string; type: 'blob'; sha: string | null }[] = [];
  for (let i = 0; i < fields.length; i += 2) {
    const path = fields[i + 1]!;
    const sha = fields[i] === 'D' ? null
      : (await call('POST', 'git/blobs', { content: readFileSync(join(root, path)).toString('base64'), encoding: 'base64' })).sha;
    tree.push({ path, mode: '100644', type: 'blob', sha });
  }
  const base = (await call('GET', `git/commits/${parent}`)).tree.sha;
  const made = await call('POST', 'git/trees', { base_tree: base, tree });
  const commit = await call('POST', 'git/commits', { message, tree: made.sha, parents: [parent] });
  await call('PATCH', `git/refs/heads/${branch}`, { sha: commit.sha });
  return commit.sha;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = (name: string) => process.env[name] ?? (() => { throw new Error(`${name} is not set`); })();
  const sha = await commitBuilt({
    root: fileURLToPath(new URL('..', import.meta.url)),
    api: env('GITHUB_API_URL'), repository: env('GITHUB_REPOSITORY'), branch: env('GITHUB_REF_NAME'), token: env('GITHUB_TOKEN'),
    message: 'Add the built skill files\n\nSigned-off-by: github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>',
  });
  console.log(sha ?? 'built files already match');
}
