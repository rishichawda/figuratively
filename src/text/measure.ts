import { fontBytes as readFont } from '../assets.ts';
import { Blob, Buffer as ShapeBuffer, Face as HbFace, Font, shape } from 'harfbuzzjs';

const FILES = {
  sans500: 'Inter-Medium.ttf',
  sans600: 'Inter-SemiBold.ttf',
  sans700: 'Inter-Bold.ttf',
  mono500: 'JetBrainsMono-Medium.ttf',
  mono700: 'JetBrainsMono-Bold.ttf',
};
export type Face = keyof typeof FILES;

const loaded = new Map<Face, { bytes: Buffer; font: Font; upem: number }>();

function load(face: Face) {
  let entry = loaded.get(face);
  if (!entry) {
    const bytes = readFont(FILES[face]);
    const hb = new HbFace(new Blob(bytes), 0);
    entry = { bytes, font: new Font(hb), upem: hb.upem };
    loaded.set(face, entry);
  }
  return entry;
}

/** One for every text: a buffer is freed only when the program rests, which a long loop never does. */
let buffer: ShapeBuffer | undefined;

/** The shaped text, to be read before the next one is shaped. */
function shaped(text: string, face: Face) {
  buffer ??= new ShapeBuffer();
  buffer.reset();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  shape(load(face).font, buffer);
  return buffer;
}

/** Answers already worked out, by face and text; `place` asks for the same texts thousands of times. */
function remembered<T>(answer: (text: string, face: Face) => T): (text: string, face: Face) => T {
  const known = new Map<string, T>();
  return (text, face) => {
    const key = `${face} ${text}`;
    let value = known.get(key);
    if (value === undefined) {
      // a program that draws figure after figure must not keep every text it ever saw
      if (known.size >= 10_000) known.clear();
      known.set(key, (value = answer(text, face)));
    }
    return value;
  };
}

const unitsWide = remembered((text, face) => shaped(text, face).getGlyphPositions().reduce((sum, p) => sum + p.xAdvance, 0));
const isMissing = remembered((char, face) => shaped(char, face).getGlyphInfos().some(g => g.codepoint === 0));

export const fontBytes = (face: Face): Buffer => load(face).bytes;

export function textWidth(text: string, face: Face, size: number): number {
  if (!text) return 0;
  return (unitsWide(text, face) * size) / load(face).upem;
}

/** Characters of `text` that the font has no glyph for, each once. */
export function missingGlyphs(text: string, face: Face): string[] {
  return [...new Set(text)].filter(char => isMissing(char, face));
}
