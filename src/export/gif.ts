import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import type { Frames } from './frames.ts';

/** How many frames, spread over the cycle, the palette is taken from. */
const SAMPLES = 8;

export function encodeGif({ pngs }: Frames, fps: number): Buffer {
  const { GIFEncoder, quantize, applyPalette } = gifenc;
  // gifenc reads the whole ArrayBuffer behind what it is given, so each image needs its own
  const pixels = pngs.map(png => {
    const { data, width, height } = PNG.sync.read(png);
    return { data: new Uint8Array(data), width, height };
  });
  // a colour that only shows later, such as a filling cable, needs its place too
  const step = Math.max(1, Math.floor(pixels.length / SAMPLES));
  const colours = quantize(new Uint8Array(Buffer.concat(pixels.filter((_, i) => i % step === 0).map(p => p.data))), 255);
  const clear = colours.length;
  const gif = GIFEncoder();
  let last: Uint8Array | undefined;
  for (const { data, width, height } of pixels) {
    const index = applyPalette(data, colours);
    // pixels that did not change are left transparent, which compresses well
    const out = last ? index.map((colour, i) => (colour === last![i] ? clear : colour)) : index;
    gif.writeFrame(out, width, height, {
      ...(last ? {} : { palette: [...colours, [0, 0, 0]] }),
      delay: 1000 / fps, transparent: !!last, transparentIndex: clear, dispose: 1,
    });
    last = index;
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}
