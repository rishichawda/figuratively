import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commitBuilt } from '../scripts/commit-built.ts';

function repo(): string {
  const root = mkdtempSync(join(tmpdir(), 'built-'));
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
  mkdirSync(join(root, 'skills/x'), { recursive: true });
  writeFileSync(join(root, 'skills/x/old.txt'), 'old');
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'start');
  return root;
}
function fakeApi() {
  const calls: { method: string; path: string; body: any }[] = [];
  const request = async (url: string, init: { method: string; body?: string }) => {
    const path = url.replace('https://api.test/repos/o/r/', '');
    calls.push({ method: init.method, path, body: init.body && JSON.parse(init.body) });
    const answer = path === 'git/blobs' ? { sha: `blob${calls.length}` } : path.startsWith('git/commits/') ? { tree: { sha: 'base' } } : { sha: path === 'git/trees' ? 'tree' : 'commit' };
    return new Response(JSON.stringify(answer), { status: 200 });
  };
  return { calls, request };
}
const options = (root: string, request: any) => ({ root, request, api: 'https://api.test', repository: 'o/r', branch: 'main', token: 't', message: 'Add the built skill files' });

test('new and removed built files go into one commit with no author, so GitHub signs it', async () => {
  const root = repo(), { calls, request } = fakeApi();
  try {
    writeFileSync(join(root, 'skills/x/new.bin'), Buffer.from([0, 1, 255]));
    rmSync(join(root, 'skills/x/old.txt'));
    assert.equal(await commitBuilt(options(root, request)), 'commit');
    const of = (path: string) => calls.find(c => c.path === path && c.method !== 'GET')!.body;
    assert.deepEqual(Buffer.from(of('git/blobs').content, 'base64'), readFileSync(join(root, 'skills/x/new.bin')));
    assert.equal(of('git/trees').base_tree, 'base');
    assert.deepEqual(of('git/trees').tree.map((e: any) => [e.path, e.sha === null]), [['skills/x/new.bin', false], ['skills/x/old.txt', true]]);
    assert.deepEqual(Object.keys(of('git/commits')).sort(), ['message', 'parents', 'tree']);
    assert.deepEqual(of('git/refs/heads/main'), { sha: 'commit' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test('nothing to commit makes no request', async () => {
  const root = repo(), { calls, request } = fakeApi();
  try {
    assert.equal(await commitBuilt(options(root, request)), undefined);
    assert.equal(calls.length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
