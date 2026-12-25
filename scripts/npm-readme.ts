/**
 * Rewrites README.md for the npm page, in the publish workflow only.
 * GitHub hides one of each light and dark pair by the fragment on its URL; npm shows both, on a white page.
 * npm also leaves a relative srcset as it is, so the phone figure would not load there.
 * Other relative addresses would follow the default branch, so they are tied to the release's own tag.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from '../package.json' with { type: 'json' };

const repository = pkg.repository.url.replace(/^git\+|\.git$/g, '');
const tag = `v${pkg.version}`;
const page = `${repository}/blob/${tag}/`;
const file = `${repository.replace('github.com', 'raw.githubusercontent.com')}/${tag}/`;

export function npmReadme(readme: string): string {
  const text = readme
    .replace(/<a href="[^"]*#gh-dark-mode-only">.*?<\/a>/g, '')
    .replace(/<picture><source [^>]*>(<img [^>]*>)<\/picture>/g, '$1')
    .replaceAll('#gh-light-mode-only', '')
    .replace(/( src=")(?!https?:)/g, `$1${file}`)
    .replace(/( href="|\]\()(?!https?:|#)/g, `$1${page}`);
  const left = /#gh-dark-mode-only|<source /.exec(text);
  if (left) throw new Error(`the npm README would still hold "${left[0].trim()}": write the picture like the others in README.md`);
  return text;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const readme = fileURLToPath(new URL('../README.md', import.meta.url));
  writeFileSync(readme, npmReadme(readFileSync(readme, 'utf8')));
}
