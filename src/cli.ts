#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { SpacingError } from './layout/spacing.ts';
import { renderSvg } from './render/svg.ts';
import { loadSpec, SpecError } from './spec/load.ts';

const USAGE = 'usage: figure build <spec.json> [--out <dir>]';

function arguments_() {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: 'out' } } });
    const [command, path, ...rest] = positionals;
    return command === 'build' && path && rest.length === 0 ? { path, out: values.out } : undefined;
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
    mkdirSync(args.out, { recursive: true });
    for (const theme of spec.meta.themes) {
      const file = join(args.out, `${spec.meta.id}.${theme}.svg`);
      writeFileSync(file, await renderSvg(spec, theme));
      console.log(file);
    }
    return 0;
  } catch (e) {
    // system errors carry `syscall`: an unwritable --out, a full disk
    if (!(e instanceof SpecError || e instanceof SpacingError || (e instanceof Error && 'syscall' in e))) throw e;
    console.error(e.message);
    return 1;
  }
}

process.exitCode = await main();
