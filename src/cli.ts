#!/usr/bin/env node
import pkg from '../package.json' with { type: 'json' };
import tokens from './theme/tokens.json' with { type: 'json' };
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { encodeFfmpeg, type VideoFormat } from './export/ffmpeg.ts';
import { ExportError, frames } from './export/frames.ts';
import { encodeGif } from './export/gif.ts';
import { encodeMp4 } from './export/mp4.ts';
import { place } from './layout/variant.ts';
import { SpacingError } from './layout/spacing.ts';
import { timeline } from './motion/timeline.ts';
import { themePalette } from './theme/theme.ts';
import type { Spec } from './spec/types.ts';
import { BrowserError, browserCheck } from './lint/browser.ts';
import { figureOf, formatFindings, lint } from './lint/lint.ts';
import { description, pictureSnippet } from './render/describe.ts';
import { renderSvg } from './render/svg.ts';
import { loadSpec, SpecError } from './spec/load.ts';

const VARIANTS = ['wide', 'narrow'] as const;
const USAGE = `usage: figuratively build <spec.json> [--out <dir>] [--format svg|gif|mp4] [--encoder builtin|ffmpeg]
       figuratively lint <spec.json>
       figuratively check <spec.json>
       figuratively --version`;

if (process.argv[2] === '--version') {
  console.log(pkg.version);
  process.exit(0);
}

function arguments_() {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: {
      out: { type: 'string', default: 'out' }, format: { type: 'string', default: 'svg' }, encoder: { type: 'string', default: 'builtin' },
    } });
    const { format, encoder } = values;
    if (!(format === 'svg' || format === 'gif' || format === 'mp4') || !(encoder === 'builtin' || encoder === 'ffmpeg')) return undefined;
    const [command, path, ...rest] = positionals;
    return (command === 'build' || command === 'lint' || command === 'check') && path && rest.length === 0 ? { command, path, out: values.out, format: format as 'svg' | VideoFormat, encoder: encoder as 'builtin' | 'ffmpeg' } : undefined;
  } catch {
    return undefined;
  }
}

/** One video per theme and variant, from the moving SVG. */
async function film(spec: Spec, format: VideoFormat, encoder: 'builtin' | 'ffmpeg', out: string): Promise<void> {
  const fps = 20;
  for (const theme of spec.meta.themes)
    for (const variant of VARIANTS) {
      const { seconds } = timeline(place(spec, themePalette(theme), variant).spec);
      const shot = await frames(await renderSvg(spec, theme, variant), seconds, fps);
      const bytes = encoder === 'ffmpeg' ? encodeFfmpeg(shot, fps, format)
        : format === 'gif' ? encodeGif(shot, fps) : await encodeMp4(shot, fps);
      mkdirSync(out, { recursive: true });
      const file = join(out, `${spec.meta.id}.${theme}${variant === 'narrow' ? '.narrow' : ''}.${format}`);
      writeFileSync(file, bytes);
      console.log(file);
    }
}

async function main(): Promise<number> {
  const args = arguments_();
  if (!args) {
    console.error(USAGE);
    return 2;
  }
  try {
    const spec = loadSpec(args.path);
    const found = lint(spec);
    if (args.command === 'check' && !found.length) {
      for (const theme of spec.meta.themes)
        for (const variant of VARIANTS) {
          const figure = figureOf(spec, theme, variant);
          found.push(...await browserCheck(await renderSvg(spec, theme, variant), figure, [tokens.space.narrow.width, figure.layout.width]));
        }
    }
    if (found.length) {
      console.error(formatFindings(found));
      return 1;
    }
    if (args.command !== 'build') return 0;
    if (args.format !== 'svg') {
      await film(spec, args.format, args.encoder, args.out);
      return 0;
    }
    mkdirSync(args.out, { recursive: true });
    for (const theme of spec.meta.themes) {
      for (const variant of VARIANTS) {
        const file = join(args.out, `${spec.meta.id}.${theme}${variant === 'narrow' ? '.narrow' : ''}.svg`);
        writeFileSync(file, await renderSvg(spec, theme, variant));
        console.log(file);
      }
      const snippet = join(args.out, `${spec.meta.id}.${theme}.html`);
      writeFileSync(snippet, pictureSnippet(figureOf(spec, theme), figureOf(spec, theme, 'narrow'), theme));
      console.log(snippet);
    }
    const about = join(args.out, `${spec.meta.id}.md`);
    writeFileSync(about, description(spec));
    console.log(about);
    return 0;
  } catch (e) {
    // system errors carry `syscall`: an unwritable --out, a full disk
    if (!(e instanceof SpecError || e instanceof SpacingError || e instanceof BrowserError || e instanceof ExportError || (e instanceof Error && 'syscall' in e))) throw e;
    console.error(e.message);
    return 1;
  }
}

process.exitCode = await main();
