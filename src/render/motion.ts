import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Cue, Timeline } from '../motion/timeline.ts';
import { fmt } from './xml.ts';

interface Window { start: number; end: number }
/** `rest` holds outside the window; `during` are (share of the window, style) points. */
interface Move { base?: string; rest: string; during: [number, string][] }

const scaled = (by: number) => `transform:scale(${by})`;
/** What an object does when its step comes: all of it swells a little around its middle and settles again. */
const SWELL: Move = { base: 'transform-box:fill-box;transform-origin:50% 50%', rest: scaled(1), during: [[0.35, scaled(tokens.motion.swell)], [0.7, scaled(1)]] };

const move = (cue: Cue): Move & { select: string } => {
  const id = (suffix = '') => `[id="${cue.id}${suffix}"]`;
  // a cable draws itself from its source and stays lit to the end of its window
  if (cue.kind === 'cable') return {
    select: id('.fill'), rest: 'opacity:0;stroke-dashoffset:100',
    during: [[0, 'opacity:1;stroke-dashoffset:100'], [0.75, 'opacity:1;stroke-dashoffset:0'], [1, 'opacity:1;stroke-dashoffset:0']],
  };
  if (cue.kind === 'caption') return { select: id('.highlight'), rest: 'opacity:0', during: [[0, 'opacity:.14'], [1, 'opacity:.14']] };
  return { ...SWELL, select: `${id()} .body` };
};

/** One set of keyframes for every window in which a thing moves. */
function keyframes(name: string, windows: Window[], { rest, during }: Move): string {
  const points = new Map<string, string>([['0', rest], ['100', rest]]);
  const set = (p: number, style: string) => points.set(fmt(p), style);
  for (const { start, end } of windows) {
    if (start > 0.1) set(start - 0.1, rest);
    if (end < 99.9) set(end + 0.1, rest);
  }
  // after the rests, so that back-to-back windows do not dip
  for (const { start, end } of windows)
    for (const [share, style] of during) set(start + share * (end - start), style);
  const frames = [...points].sort((a, b) => Number(a[0]) - Number(b[0])).map(([p, style]) => `${p}%{${style}}`);
  return `@keyframes ${name}{${frames.join('')}}`;
}

/** The figure's motion, only for readers who have not asked for less of it. */
export function motionCss({ seconds, cues }: Timeline): string {
  if (!cues.length) return '';
  const moves = new Map<string, { move: Move; windows: Window[] }>();
  for (const cue of cues) {
    const { select, ...m } = move(cue);
    const entry = moves.get(select) ?? { move: m, windows: [] };
    entry.windows.push(cue);
    moves.set(select, entry);
  }
  const css = [...moves].map(([select, { move: m, windows }], i) =>
    `${keyframes(`m${i}`, windows, m)}${select}{${m.base ? `${m.base};` : ''}animation:m${i} ${fmt(seconds)}s linear infinite}`);
  return `@media (prefers-reduced-motion: no-preference){${css.join('')}}`;
}
