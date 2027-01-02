/** Builds the skill folder's code and files, so the skill runs with nothing to install. */
import { build, type Plugin } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawing, names } from '../src/assets.ts';
import licences from './licences.json' with { type: 'json' };

const root = fileURLToPath(new URL('..', import.meta.url));
const fromRoot = (path: string) => join(root, path);
/** Code from CommonJS packages expects these three. */
const BANNER = "import{createRequire as __createRequire}from'node:module';import{fileURLToPath as __toPath}from'node:url';import{dirname as __toDir}from'node:path';"
  + 'const require=__createRequire(import.meta.url);const __filename=__toPath(import.meta.url);const __dirname=__toDir(__filename);';
/** subset-font finds its wasm by package name, which the bundle cannot. */
const WASM_LOOKUP = /require\.resolve\('harfbuzzjs[^']*subset\.wasm'\)/;

const swaps: Plugin = {
  name: 'bundled-files',
  setup(b) {
    b.onResolve({ filter: /\/assets\.ts$/ }, () => ({ path: join(root, 'src/assets.bundled.ts') }));
    b.onLoad({ filter: /subset-font[\\/]index\.js$/ }, args => {
      const source = readFileSync(args.path, 'utf8');
      if (!WASM_LOOKUP.test(source)) throw new Error('subset-font no longer looks up its wasm as it did');
      return { contents: source.replace(WASM_LOOKUP, "require('node:path').join(__dirname, 'harfbuzz-subset.wasm')"), loader: 'js' };
    });
  },
};

/** Packages copied beside the bundle, which its list of inputs does not show. */
const COPIED = ['figuratively-icons', 'mediabunny'];

/** One section per package and compiled library the skill folder carries, each with its licence text. */
function notices(inputs: string[]): string {
  const dirs = new Set(COPIED.map(name => `node_modules/${name}`));
  for (const input of inputs) {
    const dir = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(input)?.[1];
    if (dir) dirs.add(dir);
  }
  const sections = [...dirs].map(dir => {
    const { name, version, license, repository } = JSON.parse(readFileSync(fromRoot(`${dir}/package.json`), 'utf8'));
    const texts = readdirSync(fromRoot(dir)).filter(f => /^(licen[sc]e|notice|copying|thirdparty)/i.test(f)).sort()
      .map(f => `${dir}/${f}`);
    // a package that inlines others keeps their texts in a file beside the code
    for (const input of inputs.filter(i => i.startsWith(`${dir}/`)).sort())
      texts.push(...[`${input}.LICENSE`, input.replace(/\.js$/, '.LICENSE')].filter(f => f !== input && existsSync(fromRoot(f))));
    const missing = (licences.missing as Record<string, string>)[name];
    if (!texts.length && !missing) throw new Error(`no licence text for ${name}`);
    const source = String(repository?.url ?? repository ?? `https://www.npmjs.com/package/${name}`).replace(/^git\+/, '');
    return `## ${name} ${version} (${license})\n\nSource: ${source.startsWith('http') ? source : `https://www.npmjs.com/package/${name}`}\n\n${texts.map(f => `${f.slice(dir.length + 1)}\n\n${readFileSync(fromRoot(f), 'utf8').trim()}`).join('\n\n') || missing!.trim()}\n`;
  });
  sections.push(...licences.compiled.map(c => `## ${c.name} (compiled into ${c.inside})\n\nSource: ${c.source}\n\n${c.text.trim()}\n`));
  return `# Third-party notices\n\n${sections.sort().join('\n')}`;
}

export async function bundleSkill(out: string): Promise<void> {
  const scripts = join(out, 'scripts'), bin = join(scripts, 'bin');
  for (const made of ['scripts', 'assets', 'examples', 'schema']) rmSync(join(out, made), { recursive: true, force: true });
  mkdirSync(bin, { recursive: true });
  const { metafile } = await build({
    absWorkingDir: root, entryPoints: ['src/cli.ts'], outfile: join(bin, 'figuratively.mjs'),
    bundle: true, minify: true, platform: 'node', format: 'esm', target: 'node22',
    external: ['chromium-bidi/*'], plugins: [swaps], metafile: true, banner: { js: BANNER }, logLevel: 'error',
  });
  for (const wasm of ['harfbuzz.wasm', 'harfbuzz-subset.wasm']) cpSync(fromRoot(`node_modules/harfbuzzjs/dist/${wasm}`), join(bin, wasm));
  cpSync(fromRoot('node_modules/mediabunny/dist/bundles/mediabunny.mjs'), join(bin, 'mediabunny.mjs'));
  // playwright-core reads these two from the folder above its code
  for (const file of ['package.json', 'browsers.json']) cpSync(fromRoot(`node_modules/playwright-core/${file}`), join(scripts, file));
  writeFileSync(join(scripts, 'objects.json'), JSON.stringify(Object.fromEntries(names().map(name => [name, drawing(name)]))));
  // beside spec.md, which is written by hand
  cpSync(fromRoot('node_modules/figuratively-icons/dist/llms.txt'), join(out, 'references/objects.txt'));
  for (const file of ['LICENSE', 'NOTICE']) cpSync(fromRoot(file), join(out, file));
  writeFileSync(join(out, 'THIRD_PARTY_NOTICES.md'), notices(Object.keys(metafile.inputs)));
  // not cpSync: on Windows it mangles a destination with a non-ASCII letter when it copies a folder
  for (const dir of ['assets', 'examples', 'schema']) await cp(join(root, dir), join(out, dir), { recursive: true });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await bundleSkill(join(root, 'skills/figuratively'));
