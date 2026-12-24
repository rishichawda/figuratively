#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { SpacingError } from './layout/spacing.ts';
import { BrowserError, browserCheck } from './lint/browser.ts';
import { figureOf, formatFindings, lint } from './lint/lint.ts';
import { description, pictureSnippet } from './render/describe.ts';
import { renderSvg } from './render/svg.ts';
import { loadSpec, SpecError } from './spec/load.ts';

const VARIANTS = ['wide', 'narrow'] as const;
const USAGE = `usage: figure build <spec.json> [--out <dir>]
       figure lint <spec.json>
       figure check <spec.json>`;

function arguments_() {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: 'out' } } });
    const [command, path, ...rest] = positionals;
    return (command === 'build' || command === 'lint' || command === 'check') && path && rest.length === 0 ? { command, path, out: values.out } : undefined;
  } catch {
    return undefined;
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
          found.push(...await browserCheck(await renderSvg(spec, theme, variant), figure, [360, figure.layout.width]));
        }
    }
    if (found.length) {
      console.error(formatFindings(found));
      return 1;
    }
    if (args.command !== 'build') return 0;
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
    if (!(e instanceof SpecError || e instanceof SpacingError || e instanceof BrowserError || (e instanceof Error && 'syscall' in e))) throw e;
    console.error(e.message);
    return 1;
  }
}

process.exitCode = await main();
