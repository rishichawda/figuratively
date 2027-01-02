import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BASE, build } from './serve.ts';

const dist = build();
const pages = () => (readdirSync(dist, { recursive: true }) as string[]).filter(name => name.endsWith('.html'));

test('every docs page is built', () => {
  for (const page of ['quickstart', 'write-a-spec', 'themes-and-motion', 'accessibility', 'reference/spec', 'reference/objects', 'command-line', 'use-from-code', 'check-findings'])
    assert.ok(existsSync(join(dist, page, 'index.html')), page);
});

test('every internal link, asset and fragment resolves under the base path', () => {
  const broken: string[] = [];
  for (const page of pages()) {
    // code samples show addresses that are not this page's own
    const html = readFileSync(join(dist, page), 'utf8').replace(/<(pre|script|style)\b[\s\S]*?<\/\1>/g, '');
    const urls = [...html.matchAll(/\s(href|src|srcset)="([^"]*)"/g)]
      .flatMap(([, name, value]) => (name === 'srcset' ? value!.split(',').map(part => part.trim().split(/\s+/)[0]!) : [value!]));
    for (const url of urls) {
      if (/^(https?:|mailto:|data:)/.test(url) || url === '' || url === '#' || url === '#_top') continue;
      const [path, fragment] = url.split('#') as [string, string?];
      let file = join(dist, page);
      if (path) {
        if (!path.startsWith(BASE)) { broken.push(`${page}: ${url} is outside ${BASE}`); continue; }
        file = join(dist, path.slice(BASE.length));
        if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
      }
      if (!existsSync(file)) { broken.push(`${page}: ${url}`); continue; }
      if (fragment && !readFileSync(file, 'utf8').includes(`id="${decodeURIComponent(fragment)}"`)) broken.push(`${page}: ${url} (no such id in ${relative(dist, file)})`);
    }
  }
  assert.deepEqual(broken, []);
});

test('every page names a preview picture that the site serves', () => {
  const png = readFileSync(join(dist, 'social-preview.png'));
  const size = { width: String(png.readUInt32BE(16)), height: String(png.readUInt32BE(20)) };
  for (const page of pages()) {
    const html = readFileSync(join(dist, page), 'utf8');
    if (html.includes('http-equiv="refresh"')) continue; // it only forwards
    const tag = (name: string) => [...html.matchAll(new RegExp(`<meta property="${name}" content="([^"]*)"`, 'g'))].map(m => m[1]);
    assert.deepEqual(tag('og:image'), ['https://figuratively.dev/social-preview.png'], page);
    assert.deepEqual({ width: tag('og:image:width')[0], height: tag('og:image:height')[0] }, size, page);
    assert.ok(tag('og:image:alt')[0], page);
  }
});

test('the menu leads to the icon site, and /icons/ forwards there', () => {
  const icons = 'https://icons.figuratively.dev';
  for (const page of ['index.html', 'quickstart/index.html']) {
    const menu = readFileSync(join(dist, page), 'utf8').match(/<nav aria-label="Site"[\s\S]*?<\/nav>/)![0];
    assert.match(menu, new RegExp(`<a href="${icons}"[^>]*>Icons</a>`), page);
  }
  assert.ok(existsSync(join(dist, 'icons/index.html')), 'no page at /icons/');
  assert.match(readFileSync(join(dist, 'icons/index.html'), 'utf8'), new RegExp(`<meta http-equiv="refresh" content="0;url=${icons}/">`));
  assert.doesNotMatch(readFileSync(join(dist, 'sitemap-0.xml'), 'utf8'), /\/icons\//);
});
