import type { NodeSpec } from '../spec/types.ts';
import type { Cue, Timeline } from '../motion/timeline.ts';
import { fmt } from './xml.ts';

interface Window { start: number; end: number }
/** `rest` holds outside the window; `during` are (share of the window, style) points. */
interface Move { base?: string; rest: string; during: [number, string][] }

const PULSE: Move = { rest: 'opacity:1', during: [[0.25, 'opacity:.25'], [0.5, 'opacity:1'], [0.75, 'opacity:.25']] };
const scaled = (x: number, y = x) => `transform:scale(${x},${y})`;
const turned = (deg: number) => `transform:rotate(${deg}deg)`;

/** How each kind of object acts. The rest state is the still figure. */
const ACTS: Record<NodeSpec['kind'], Move> = {
  terminal: PULSE,
  switch: PULSE,
  chip: PULSE,
  database: PULSE,
  app: { base: 'transform-box:fill-box;transform-origin:0 50%', rest: scaled(1), during: [[0.3, scaled(0.4, 1)], [0.8, scaled(1)]] },
  question: { base: 'transform-box:fill-box;transform-origin:50% 100%', rest: turned(0), during: [[0.25, turned(-14)], [0.6, turned(10)]] },
  checklist: { rest: 'stroke-dashoffset:0', during: [[0.05, 'stroke-dashoffset:10'], [0.7, 'stroke-dashoffset:0']] },
  timer: { base: 'transform-origin:80px 62px', rest: turned(0), during: [[0.5, turned(180)], [0.99, turned(360)]] },
  chart: { base: 'transform-box:fill-box;transform-origin:50% 100%', rest: scaled(1), during: [[0.05, scaled(1, 0.1)], [0.7, scaled(1)]] },
  person: PULSE,
  document: { base: 'transform-box:fill-box;transform-origin:0 50%', rest: scaled(1), during: [[0.05, scaled(0.1, 1)], [0.7, scaled(1)]] },
  browser: PULSE,
  phone: PULSE,
  queue: PULSE,
  bucket: PULSE,
  cloud: PULSE,
  function: PULSE,
  agent: PULSE,
  mail: { base: 'transform-box:fill-box;transform-origin:50% 50%', rest: scaled(1), during: [[0.4, scaled(1.18)], [0.8, scaled(1)]] },
  lock: PULSE,
  parcel: PULSE,
  icon: { base: 'transform-box:fill-box;transform-origin:50% 50%', rest: scaled(1), during: [[0.4, scaled(1.18)], [0.8, scaled(1)]] },
};

const move = (cue: Cue, kind: NodeSpec['kind'] | undefined): Move & { select: string } => {
  const id = (suffix = '') => `[id="${cue.id}${suffix}"]`;
  // a cable draws itself from its source and stays lit to the end of its window
  if (cue.kind === 'cable') return {
    select: id('.fill'), rest: 'opacity:0;stroke-dashoffset:100',
    during: [[0, 'opacity:1;stroke-dashoffset:100'], [0.75, 'opacity:1;stroke-dashoffset:0'], [1, 'opacity:1;stroke-dashoffset:0']],
  };
  if (cue.kind === 'caption') return { select: id('.highlight'), rest: 'opacity:0', during: [[0, 'opacity:.14'], [1, 'opacity:.14']] };
  return { ...ACTS[kind!], select: `${id()} .act` };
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
export function motionCss({ seconds, cues }: Timeline, kinds: Map<string, NodeSpec['kind']>): string {
  if (!cues.length) return '';
  const moves = new Map<string, { move: Move; windows: Window[] }>();
  for (const cue of cues) {
    const { select, ...m } = move(cue, kinds.get(cue.id));
    const entry = moves.get(select) ?? { move: m, windows: [] };
    entry.windows.push(cue);
    moves.set(select, entry);
  }
  const css = [...moves].map(([select, { move: m, windows }], i) =>
    `${keyframes(`m${i}`, windows, m)}${select}{${m.base ? `${m.base};` : ''}animation:m${i} ${fmt(seconds)}s linear infinite}`);
  return `@media (prefers-reduced-motion: no-preference){${css.join('')}}`;
}
