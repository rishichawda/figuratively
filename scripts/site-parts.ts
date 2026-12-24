/**
 * The loose parts the site scatters behind its pages: every object the site uses, drawn without its labels,
 * and two drawings that are not figure kinds.
 */
import { detailRuns, drawObject } from '../src/objects/index.ts';
import { outline, palette, slotSvg, type Slot } from '../src/objects/shared.ts';
import { objectShadow } from '../src/render/filters.ts';
import { fontFaces } from '../src/render/fonts.ts';
import type { NodeSpec } from '../src/spec/types.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import type { Palette } from '../src/theme/theme.ts';

const DETAILS = {
  terminal: { lines: ['$ curl api', '200 OK', '12 ms'] }, switch: { ports: ['a1', 'a2', 'a3'] }, app: { rows: ['GET', 'POST', 'GET'] },
  chip: { label: 'hits', value: '4821' }, database: { table: 'users' }, checklist: { rows: ['picked', 'boxed', 'labelled'] },
  chart: { label: 'p95' }, timer: { value: '42 ms' }, person: { badge: 'user' }, document: { type: 'PDF' }, browser: undefined, phone: undefined,
  queue: { label: 'jobs 4' }, bucket: { name: 'assets' }, cloud: { region: 'eu-west' }, function: { lines: ['resize()', '128 MB', '41 ms'] },
  agent: undefined, mail: { count: '1' }, lock: { label: 'tls' }, parcel: { label: '#482' },
} as const;

interface Art { w: number; h: number; shapes: string; slots: Slot[] }

/**
 * Drawn for the site only, neither is a figure kind. A globe is reach (the public internet, a CDN), not hosting like a cloud.
 * A clock is a schedule with hour ticks, not a measured duration like a timer.
 */
function extra(name: 'globe' | 'clock', p: Palette): Art {
  const role = name === 'globe' ? 'client' : 'app';
  const { deep, tint, edge } = palette(role, p);
  const line = (d: string, stroke = edge, width = 1.75) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
  if (name === 'globe') return {
    w: 132, h: 106,
    shapes: `<circle cx="66" cy="52" r="50" fill="${tint}" ${outline(edge)}/>`
      + line('M16 52h100M66 2c-30 28-30 72 0 100 30-28 30-72 0-100M25 24c26 13 56 13 82 0M25 80c26-13 56-13 82 0')
      + `<g class="act">${[[38, 34], [96, 46], [58, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${deep}" stroke="#FFFFFF" stroke-width="2"/>`).join('')}</g>`
      + `<rect x="88" y="82" width="42" height="20" rx="6" fill="${p.terminal.body}"/>`,
    slots: [{ text: 'cdn', face: 'mono700', x: 109, y: 97, anchor: 'middle', fill: p.terminal.ok, max: 36 }],
  };
  return {
    w: 132, h: 108,
    shapes: `<rect x="55" width="22" height="12" rx="4" fill="${deep}"/><circle cx="66" cy="58" r="48" fill="${tint}" ${outline(edge)}/>`
      + `<circle cx="66" cy="58" r="38" fill="${p.screen}" ${outline(edge)}/>` + line('M66 25v7M99 58h-7M33 58h7M66 91v-7')
      + `<g class="act">${line('M66 58l17-17', p.ink, 4)}</g>` + line('M66 58V36', p.ink, 3) + `<circle cx="66" cy="58" r="5" fill="${p.ink}"/>`,
    slots: [{ text: '*/5', face: 'mono700', x: 66, y: 80, anchor: 'middle', fill: p.ink, max: 40 }],
  };
}

export const PART_NAMES = [...Object.keys(DETAILS), 'globe', 'clock'];

/** One part as a whole SVG file. */
export async function partSvg(name: string, p: Palette): Promise<string> {
  let art: Art;
  let runs: { text: string; face: Slot['face'] }[];
  let body: string;
  if (name === 'globe' || name === 'clock') {
    art = extra(name, p);
    runs = art.slots;
    body = art.shapes + art.slots.map((s, i) => slotSvg(name, s, i)).join('');
  } else {
    const detail = DETAILS[name as keyof typeof DETAILS];
    const node = { id: name, kind: name, title: name, lines: [], ...(detail && { detail }) } as unknown as NodeSpec;
    art = { ...tokens.objects[node.kind], shapes: '', slots: [] };
    runs = detailRuns(node);
    body = drawObject(node, p);
  }
  const still = '@media (prefers-reduced-motion:no-preference){.act{animation:blink 2.4s ease-in-out infinite}@keyframes blink{50%{opacity:.35}}}';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${art.w + 24}" height="${art.h + 24}" viewBox="-12 -8 ${art.w + 24} ${art.h + 24}">`
    + `<style>${await fontFaces(runs)}${still}</style><defs>${objectShadow(p)}</defs><g filter="url(#object-shadow)">${body}</g></svg>\n`;
}
