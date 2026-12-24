/** Builds the skill folder's code and files, so the skill runs with nothing to install. */
import { build, type Plugin } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

export async function bundleSkill(out: string): Promise<void> {
  const scripts = join(out, 'scripts'), bin = join(scripts, 'bin');
  for (const made of ['scripts', 'assets', 'examples']) rmSync(join(out, made), { recursive: true, force: true });
  mkdirSync(bin, { recursive: true });
  await build({
    absWorkingDir: root, entryPoints: ['src/cli.ts'], outfile: join(bin, 'figure.mjs'),
    bundle: true, minify: true, platform: 'node', format: 'esm', target: 'node22',
    external: ['chromium-bidi/*'], plugins: [swaps], banner: { js: BANNER }, logLevel: 'error',
  });
  for (const wasm of ['harfbuzz.wasm', 'harfbuzz-subset.wasm']) cpSync(fromRoot(`node_modules/harfbuzzjs/dist/${wasm}`), join(bin, wasm));
  cpSync(fromRoot('node_modules/mediabunny/dist/bundles/mediabunny.mjs'), join(bin, 'mediabunny.mjs'));
  // playwright-core reads these two from the folder above its code
  for (const file of ['package.json', 'browsers.json']) cpSync(fromRoot(`node_modules/playwright-core/${file}`), join(scripts, file));
  const icons = fromRoot('node_modules/lucide-static/icons');
  writeFileSync(join(scripts, 'icons.json'), JSON.stringify(Object.fromEntries(
    readdirSync(icons).filter(f => f.endsWith('.svg')).sort().map(f => [f.slice(0, -4), readFileSync(join(icons, f), 'utf8')]),
  )));
  for (const dir of ['assets', 'examples']) cpSync(join(root, dir), join(out, dir), { recursive: true });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await bundleSkill(join(root, 'skills/guide-figure'));
