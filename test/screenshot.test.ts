import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../src/lint/browser.ts';
import { example } from './helpers.ts';

const chrome = await openBrowser().then(async b => (await b.close(), true), () => false);

test('pictures are made in a project folder with # % and spaces', { skip: !chrome && 'no installed Chrome' }, t => {
  const temp = mkdtempSync(join(tmpdir(), 'shot-')), dir = join(temp, 'my proj é#%');
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  mkdirSync(join(dir, 'figures'), { recursive: true });
  copyFileSync(example, join(dir, 'figures/figure.json'));
  const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  const r = spawnSync(process.execPath, [cli, 'build', 'figures/figure.json', '--format', 'png', '--out', 'figures'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const pictures = readdirSync(join(dir, 'figures')).filter(f => f.endsWith('.png'));
  assert.ok(pictures.includes('scale-out-lab.light.png') && pictures.includes('scale-out-lab.light.narrow.png'), pictures.join(' '));
});
