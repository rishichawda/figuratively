#!/usr/bin/env node
import pkg from '../package.json' with { type: 'json' };
import tokens from './theme/tokens.json' with { type: 'json' };
import { mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkFfmpeg, encodeFfmpeg, type VideoFormat } from './export/ffmpeg.ts';
import { ExportError, fitPicture, frames, frameSize, mustMove, picture } from './export/frames.ts';
import { encodeGif } from './export/gif.ts';
import { checkMp4, encodeMp4 } from './export/mp4.ts';
import { place, type Variant } from './layout/variant.ts';
import { placeDraft, PlacingError } from './place/place.ts';
import { SpacingError } from './layout/spacing.ts';
import { timeline } from './motion/timeline.ts';
import { themePalette } from './theme/theme.ts';
import type { Fit, Spec, Theme } from './spec/types.ts';
import { BrowserError, browserCheck } from './lint/browser.ts';
import { cues } from './lint/cues.ts';
import { figureOf, formatFindings, lint } from './lint/lint.ts';
import { slots } from './lint/slots.ts';
import { description, pictureSnippet } from './render/describe.ts';
import { choices, fitAdvice, tooWide } from './render/fit.ts';
import { unmoving } from './render/still.ts';
import { renderSvg } from './render/svg.ts';
import { loadDraft, loadSpec, SpecError } from './spec/load.ts';
import { formatSpec } from './spec/write.ts';

const VARIANTS = ['wide', 'narrow'] as const;
const USAGE = `usage: figuratively place <spec.json>
       figuratively build <spec.json> [--out <dir>] [--format svg|png|gif|mp4] [--encoder builtin|ffmpeg]
       figuratively lint <spec.json>
       figuratively check <spec.json>
       figuratively --version`;

if (process.argv[2] === '--help' || process.argv[2] === '-h') {
  console.log(USAGE);
  process.exit(0);
}
if (process.argv[2] === '--version') {
  console.log(pkg.version);
  process.exit(0);
}

interface Arguments { command: 'place' | 'build' | 'lint' | 'check'; path: string; out: string; format: 'svg' | 'png' | VideoFormat; encoder: 'builtin' | 'ffmpeg' }

/** What the command line asks for, or the text that says why it cannot be done. */
function arguments_(): Arguments | string {
  let parsed;
  try {
    parsed = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, format: { type: 'string' }, encoder: { type: 'string' } } });
  } catch {
    return USAGE;
  }
  const { values, positionals: [command, path, ...rest] } = parsed;
  const { out = 'out', format = 'svg', encoder = 'builtin' } = values;
  if (!(format === 'svg' || format === 'png' || format === 'gif' || format === 'mp4') || !(encoder === 'builtin' || encoder === 'ffmpeg')) return USAGE;
  if (!(command === 'place' || command === 'build' || command === 'lint' || command === 'check') || !path || rest.length) return USAGE;
  const [given] = Object.keys(values);
  if (command !== 'build' && given) return `--${given} does nothing with ${command}\n${USAGE}`;
  if ((format === 'svg' || format === 'png') && values.encoder) return `--encoder does nothing without --format gif or mp4\n${USAGE}`;
  return { command, path, out, format, encoder };
}

/** Makes one file per theme and variant from its SVG, and a picture of each of `fits`. They are written only when all of them are made. */
async function photograph(spec: Spec, format: 'png' | VideoFormat, out: string, make: (svg: string, theme: Theme, variant: Variant) => Promise<Buffer>, fits: Fit[] = []): Promise<void> {
  const made: { file: string; bytes: Buffer }[] = [];
  for (const theme of spec.meta.themes) {
    const named = (suffix: string) => join(out, `${spec.meta.id}.${theme}${suffix}.${format}`);
    for (const variant of VARIANTS)
      made.push({ file: named(variant === 'narrow' ? '.narrow' : ''), bytes: await make(await renderSvg(spec, theme, variant), theme, variant) });
    for (const fit of fits)
      made.push({ file: named(`.${fit}`), bytes: await fitPicture(await renderSvg(spec, theme, fit === 'phone' ? 'narrow' : 'wide'), fit, spec.meta.column!) });
  }
  mkdirSync(out, { recursive: true });
  for (const { file, bytes } of made) {
    writeFileSync(file, bytes);
    console.log(file);
  }
}

/** The moving figures as videos. */
async function film(spec: Spec, format: VideoFormat, encoder: 'builtin' | 'ffmpeg', out: string): Promise<void> {
  const fps = 20;
  const { seconds } = timeline(spec);
  mustMove(seconds);
  // filming takes a while, so what would stop the encoder is found first
  if (encoder === 'ffmpeg') checkFfmpeg();
  await photograph(spec, format, out, async (svg, theme, variant) => {
    if (encoder === 'builtin' && format === 'mp4') await checkMp4(frameSize(svg));
    const shot = await frames(svg, timeline(place(spec, themePalette(theme), variant).spec).seconds, fps);
    if (encoder === 'ffmpeg') return encodeFfmpeg(shot, fps, format);
    return format === 'gif' ? encodeGif(shot, fps) : encodeMp4(shot, fps);
  });
}

/** Says how a figure that is too wide for its column can be shown, while nothing is chosen. */
function advise(spec: Spec, pictured = false): void {
  const advice = adviceOn(spec, pictured);
  if (advice) console.error(advice);
}

function adviceOn(spec: Spec, pictured = false): string | undefined {
  const advice = fitAdvice(figureOf(spec), figureOf(spec, 'light', 'narrow'));
  return advice && !pictured ? `${advice}\n"build --format png" makes a picture of each` : advice;
}

/** What to picture for a figure that is too wide: the way chosen, or each there is. */
function fitsOf(spec: Spec): Fit[] {
  const wide = figureOf(spec);
  if (!tooWide(wide)) return [];
  return spec.meta.fit ? [spec.meta.fit] : choices(wide, figureOf(spec, 'light', 'narrow')).map(c => c.fit);
}

const counted = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

/** Writes a file whole or not at all: the spec may be the author's only copy. */
function replace(path: string, text: string): void {
  // a link stays one
  const file = realpathSync(path);
  const beside = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(beside, text, { mode: statSync(file).mode });
    renameSync(beside, file);
  } finally {
    rmSync(beside, { force: true });
  }
}

/** Writes the positions that are missing into the spec's own file. */
function fillIn(path: string): number {
  const draft = loadDraft(path);
  const before = readFileSync(path, 'utf8');
  // what no placement can mend comes first
  const found = [...cues({ spec: draft }), ...slots(draft)];
  if (found.length) {
    console.error(formatFindings(found));
    return 1;
  }
  const placed = placeDraft(draft);
  if (!placed) {
    console.log('nothing to place: every object has a position');
    return 0;
  }
  const { width, height } = figureOf(placed.spec).layout;
  // everything that can fail comes before the write
  const advice = adviceOn(placed.spec);
  if (readFileSync(path, 'utf8') !== before) {
    console.error(`${path} was changed while its positions were looked for, so it is left as it is; run place again`);
    return 1;
  }
  replace(path, formatSpec(placed.spec));
  console.log(`placed ${counted(placed.count, 'object')}: ${Math.round(width)} x ${Math.round(height)} px, ${counted(placed.crossings, 'crossing')}`);
  if (advice) console.error(advice);
  return 0;
}

async function main(): Promise<number> {
  const args = arguments_();
  if (typeof args === 'string') {
    console.error(args);
    return 2;
  }
  try {
    if (args.command === 'place') return fillIn(args.path);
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
    if (args.format === 'png') {
      await photograph(spec, 'png', args.out, picture, fitsOf(spec));
      advise(spec, true);
      return 0;
    }
    if (args.format !== 'svg') {
      await film(spec, args.format, args.encoder, args.out);
      advise(spec);
      return 0;
    }
    mkdirSync(args.out, { recursive: true });
    for (const theme of spec.meta.themes) {
      for (const variant of VARIANTS) {
        const name = `${spec.meta.id}.${theme}${variant === 'narrow' ? '.narrow' : ''}`;
        const svg = await renderSvg(spec, theme, variant);
        for (const [file, drawing] of [[`${name}.svg`, svg], [`${name}.still.svg`, unmoving(svg)]] as const) {
          if (!drawing) continue;
          writeFileSync(join(args.out, file), drawing);
          console.log(join(args.out, file));
        }
      }
      const snippet = join(args.out, `${spec.meta.id}.${theme}.html`);
      writeFileSync(snippet, pictureSnippet(figureOf(spec, theme), figureOf(spec, theme, 'narrow'), theme));
      console.log(snippet);
    }
    const about = join(args.out, `${spec.meta.id}.md`);
    writeFileSync(about, description(spec));
    console.log(about);
    advise(spec);
    return 0;
  } catch (e) {
    // system errors carry `syscall`: an unwritable --out, a full disk
    if (!(e instanceof SpecError || e instanceof SpacingError || e instanceof PlacingError || e instanceof BrowserError || e instanceof ExportError || (e instanceof Error && 'syscall' in e))) throw e;
    console.error(e.message);
    return 1;
  }
}

process.exitCode = await main();
