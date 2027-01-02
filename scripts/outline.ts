/** Measures every drawing of the icon pack in Chrome and writes src/objects/outline.json. Run it after a change of the pack's version. */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { paint, shapes, type Hue, type PaintOptions } from 'figuratively-icons/draw';
import { drawing, names } from '../src/assets.ts';
import { openBrowser } from '../src/lint/browser.ts';
import { PLACES, type Outline } from '../src/objects/outline.ts';
import type { Role } from '../src/spec/types.ts';
import { contrast } from '../src/theme/color.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };

const CANVAS = 144;
/** Pixels to one px of the canvas. */
const SCALE = 2;
/** The height of the small letters of a 13 px word, from the baseline up. What lies above and below it, a tail may cross. */
const LETTERS = 8;
/** A hue that covers less of the drawing than this is a detail, not its colour. */
const MAIN = 0.1;

const roles = new Map(Object.entries(tokens.roleHue).map(([role, hue]) => [hue, role as Role]));
const familyOf = (name: string): string => name.split('.')[0]!;

type Place = { x0: number; x1: number; y0: number; y1: number };
interface Job { svg: string; places: typeof PLACES; slots: Place[]; scale: number; size: number }
interface Measured { box: Outline['box']; left: number[]; right: number[]; top: number[]; corner: number; drawn: number; colours: Record<string, number>; under: string[][][] }

/** Runs in the page, so it uses nothing from outside itself. */
async function measure({ svg, places, slots, scale, size }: Job): Promise<Measured> {
  const page = globalThis as any;
  const image = new page.Image();
  image.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  await image.decode();
  const N = size * scale;
  const context = new page.OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, N, N);
  const data: Uint8ClampedArray = context.getImageData(0, 0, N, N).data;
  const alpha = (x: number, y: number) => data[(y * N + x) * 4 + 3]!;
  const on = (x: number, y: number) => alpha(x, y) > 127;
  const hex = (x: number, y: number) => '#' + [0, 1, 2].map(i => data[(y * N + x) * 4 + i]!.toString(16).padStart(2, '0')).join('').toUpperCase();

  let l = N, t = N, r = -1, b = -1, drawn = 0;
  const colours: Record<string, number> = {};
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (on(x, y)) {
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
    drawn++;
    if (alpha(x, y) === 255) colours[hex(x, y)] = (colours[hex(x, y)] ?? 0) + 1;
  }
  const w = r - l + 1, h = b - t + 1;

  /** From one side inwards to what comes first on the stretch around each place, in whole px. An empty stretch takes the nearest line with something on it. */
  const inset = (length: number, depth: number, hit: (along: number, into: number) => boolean) => {
    const first = Array.from({ length }, (_, along) => {
      for (let into = 0; into < depth; into++) if (hit(along, into)) return into;
      return Infinity;
    });
    return Array.from({ length: places.count }, (_, i) => {
      const at = (length - 1) * (places.first + i * places.step), half = (length * places.step) / 2;
      for (let off = 0; off < length; off++) {
        const into = Math.min(...first.slice(Math.max(0, Math.round(at - half) - off), Math.round(at + half) + off + 1));
        if (into < Infinity) return Math.floor(into / scale);
      }
      throw new Error('nothing is drawn');
    });
  };
  // a drawing can leave its whole diagonal empty, such as a ring
  let corner = 0;
  while (corner < Math.min(w, h) - 1 && !on(l + corner, t + corner)) corner++;
  return {
    box: [l / scale, t / scale, w / scale, h / scale], drawn, colours, corner: corner / scale,
    left: inset(h, w, (along, into) => on(l + into, t + along)),
    right: inset(h, w, (along, into) => on(r - into, t + along)),
    top: inset(w, h, (along, into) => on(l + along, t + into)),
    // column by column, the colours behind the letters; an open one has no colour of its own
    under: slots.map(({ x0, x1, y0, y1 }) => {
      const columns: string[][] = [];
      for (let x = Math.ceil(x0 * scale); x < x1 * scale; x++) {
        const column: string[] = [];
        for (let y = Math.ceil(y0 * scale); y < y1 * scale; y++) column.push(alpha(x, y) === 255 ? hex(x, y) : '');
        columns.push(column);
      }
      return columns;
    }),
  };
}

/** How wide a word can be before a letter of it lies on a colour it cannot be read on. */
function room(columns: string[][], fill: string, middle: boolean): number {
  const readable = columns.map(column => column.every(colour => colour && contrast(fill, colour) >= tokens.lint.text));
  const half = middle ? Math.floor(columns.length / 2) : 0;
  let wide = 0;
  while (half + wide < columns.length && readable[half + wide] && (!middle || readable[half - 1 - wide])) wide++;
  return (middle ? 2 * wide : wide) / SCALE;
}

/** The colour that covers most of what lies behind the letters. */
function most(columns: string[][]): string {
  const counts = new Map<string, number>();
  for (const colour of columns.flat()) counts.set(colour, (counts.get(colour) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

const browser = await openBrowser();
const objects: Record<string, Outline> = {};
const wrong: string[] = [];
try {
  const page = await browser.newPage();
  for (const name of names()) {
    const { drawing: markup, slots } = drawing(name)!;
    const paints = [...new Set([...markup.matchAll(/ (?:fill|stroke)="([^"]+)"/g)].map(m => m[1]!))].filter(p => p !== 'none' && p !== 'page');
    const look = (options: PaintOptions) => page.evaluate(measure, {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS * SCALE}" height="${CANVAS * SCALE}" fill="none" stroke-width="${tokens.stroke.outline}" stroke-linecap="round" stroke-linejoin="round">${shapes({ canvas: CANVAS, drawing: markup, slots }, options)}</svg>`,
      places: PLACES, scale: SCALE, size: CANVAS,
      slots: slots.map(s => {
        const x0 = s.anchor === 'middle' ? s.x - s.max / 2 : s.x;
        return { x0, x1: x0 + s.max, y0: s.y - LETTERS, y1: s.y };
      }),
    } satisfies Job);

    const { box, left, right, top, corner, drawn, colours } = await look({ theme: 'light' });
    const covers = new Map<string, number>();
    for (const hue of roles.keys()) {
      const own = new Set(paints.filter(p => familyOf(p) === hue).map(p => paint(p)));
      covers.set(hue, [...own].reduce((sum, colour) => sum + (colours[colour] ?? 0), 0));
    }
    const [hue, covered] = [...covers].sort((a, b) => b[1] - a[1])[0]!;

    const ground: string[] = [], rooms: number[] = [];
    if (slots.length) {
      const looks: PaintOptions[] = (['light', 'dusk'] as const).flatMap(theme => [undefined, ...roles.keys()].map(hue => ({ theme, hue: hue as Hue })));
      const seen: { options: PaintOptions; under: string[][][] }[] = [];
      for (const options of looks) seen.push({ options, under: (await look(options)).under });
      slots.forEach((slot, i) => {
        const fits = paints.filter(p => seen.every(({ options, under }) => paint(p, options) === most(under[i]!)));
        rooms.push(Math.min(...seen.map(({ options, under }) => room(under[i]!, paint(slot.fill, options), slot.anchor === 'middle'))));
        if (!fits.length) wrong.push(`${name}, place ${i + 1}: no paint of the drawing is the one behind the words in every theme and hue`);
        ground.push(fits[0] ?? '');
      });
    }
    objects[name] = {
      box, left, right, top, corner,
      ...(ground.length && { ground, room: rooms }), ...(covered >= drawn * MAIN && { role: roles.get(hue)! }),
    };
  }
} finally {
  await browser.close();
}
if (wrong.length) throw new Error(wrong.join('\n'));

const { version, homepage } = createRequire(import.meta.url)('figuratively-icons/package.json') as { version: string; homepage: string };
const lines = Object.entries(objects).map(([name, o]) => `    ${JSON.stringify(name)}: ${JSON.stringify(o)}`);
writeFileSync(new URL('../src/objects/outline.json', import.meta.url), `{\n  "pack": ${JSON.stringify(version)},\n  "site": ${JSON.stringify(homepage)},\n  "objects": {\n${lines.join(',\n')}\n  }\n}\n`);
