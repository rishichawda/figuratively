import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import type { Frames } from './frames.ts';

/** How many frames, spread over the cycle, the palette is taken from. */
const SAMPLES = 8;
/** Palette places given to the commonest colours; the rest go to whatever those miss worst. */
const COMMON = 96;

const channels = (c: number) => [c >> 16, (c >> 8) & 255, c & 255] as const;
const far = (a: number, b: number) =>
  Math.max(Math.abs((a >> 16) - (b >> 16)), Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs((a & 255) - (b & 255)));
const colourAt = (data: Uint8Array, i: number) => (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;

/** Exact colours of the sampled images. Grouping by 5 or 6 bits a channel merges the steps of a soft shadow into rings. */
function palette(samples: Uint8Array[], size: number): number[] {
  const count = new Map<number, number>();
  for (const data of samples)
    for (let i = 0; i < data.length; i += 4) {
      const c = colourAt(data, i);
      count.set(c, (count.get(c) ?? 0) + 1);
    }
  const all = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a - b);
  const chosen: number[] = [];
  for (const c of all) {
    if (chosen.length === COMMON) break;
    if (chosen.every(p => far(c, p) > 1)) chosen.push(c);
  }
  const weight = all.map(c => Math.sqrt(count.get(c)!));
  const miss = all.map(c => chosen.reduce((d, p) => Math.min(d, far(c, p)), 255));
  while (chosen.length < size) {
    let best = -1, score = 0;
    for (let i = 0; i < all.length; i++)
      if (miss[i]! * weight[i]! > score) [best, score] = [i, miss[i]! * weight[i]!];
    if (best < 0) break;
    const added = all[best]!;
    chosen.push(added);
    for (let i = 0; i < all.length; i++) miss[i] = Math.min(miss[i]!, far(all[i]!, added));
  }
  return chosen;
}

/** Each pixel as the place of the nearest palette colour. */
function indexer(colours: number[]): (data: Uint8Array) => Uint8Array {
  const known = new Map<number, number>();
  return data => {
    const out = new Uint8Array(data.length / 4);
    for (let i = 0; i < out.length; i++) {
      const c = colourAt(data, i * 4);
      let at = known.get(c);
      if (at === undefined) {
        const [r, g, b] = channels(c);
        let least = Infinity;
        at = 0;
        for (let p = 0; p < colours.length; p++) {
          const [pr, pg, pb] = channels(colours[p]!);
          const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
          if (d < least) [least, at] = [d, p];
        }
        known.set(c, at);
      }
      out[i] = at;
    }
    return out;
  };
}

export function encodeGif({ pngs }: Frames, fps: number): Buffer {
  const { GIFEncoder } = gifenc;
  // gifenc reads the whole ArrayBuffer behind what it is given, so each image needs its own.
  // One image at a time: decoded frames are large.
  const decode = (png: Buffer) => {
    const { data, width, height } = PNG.sync.read(png);
    return { data: new Uint8Array(data), width, height };
  };
  // a colour that only shows later, such as a filling cable, needs its place too
  const step = Math.max(1, Math.floor(pngs.length / SAMPLES));
  const colours = palette(pngs.filter((_, i) => i % step === 0).map(png => decode(png).data), 255);
  const place = indexer(colours);
  const clear = colours.length;
  const gif = GIFEncoder();
  let last: Uint8Array | undefined;
  for (const png of pngs) {
    const { data, width, height } = decode(png);
    const index = place(data);
    // pixels that did not change are left transparent, which compresses well
    const out = last ? index.map((colour, i) => (colour === last![i] ? clear : colour)) : index;
    gif.writeFrame(out, width, height, {
      ...(last ? {} : { palette: [...colours.map(c => [...channels(c)]), [0, 0, 0]] }),
      delay: 1000 / fps, transparent: !!last, transparentIndex: clear, dispose: 1,
    });
    last = index;
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}
