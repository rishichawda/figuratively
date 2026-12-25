import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

test('the packed package installs and runs as figuratively', () => {
  const temp = mkdtempSync(join(tmpdir(), 'pack-'));
  try {
    // on Windows npm and npx are .cmd files, which only a shell starts; it splits unquoted paths
    const shell = process.platform === 'win32';
    const run = (command: string, args: string[], cwd: string) =>
      execFileSync(command, shell ? args.map(a => `"${a}"`) : args, { cwd, shell, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    // built here: npm set to ignore scripts skips prepack
    run('npm', ['run', 'build'], root);
    // npm 12 keys this by package name, older versions list it
    const [packed] = Object.values<any>(JSON.parse(run('npm', ['pack', '--json', '--pack-destination', temp], root)));
    const tops = new Set(packed.files.map((f: { path: string }) => f.path.split('/')[0]));
    assert.deepEqual([...tops].sort(), ['LICENSE', 'NOTICE', 'README.md', 'assets', 'dist', 'examples', 'package.json', 'schema', 'skills']);
    const paths = packed.files.map((f: { path: string }) => f.path);
    assert.ok(paths.includes('skills/figuratively/references/spec.md'));
    assert.deepEqual(paths.filter((p: string) => /assets\.bundled|skills\/figuratively\/(scripts|assets|examples)\//.test(p)), []);
    assert.ok(!JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).private);
    run('npm', ['install', '--prefer-offline', '--no-audit', '--no-fund', join(temp, packed.filename)], temp);
    copyFileSync(join(root, 'examples/payment-retry.json'), join(temp, 's.json'));
    run('npx', ['--no-install', 'figuratively', 'build', 's.json', '--out', 'made'], temp);
    assert.equal(readFileSync(join(temp, 'made', 'payment-retry.light.svg'), 'utf8'), readFileSync(join(root, 'gallery/payment-retry.light.svg'), 'utf8'));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('the package says where it lives', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.repository.url, 'git+https://github.com/rishichawda/figuratively.git');
  assert.equal(pkg.homepage, 'https://figuratively.dev');
  assert.ok(pkg.keywords.length >= 4);
});
