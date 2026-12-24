import { readFileSync } from 'node:fs';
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
    const bytes = readFileSync(new URL(`../../assets/fonts/${FILES[face]}`, import.meta.url));
    const hb = new HbFace(new Blob(bytes), 0);
    entry = { bytes, font: new Font(hb), upem: hb.upem };
    loaded.set(face, entry);
  }
  return entry;
}

function shaped(text: string, face: Face) {
  const buffer = new ShapeBuffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  shape(load(face).font, buffer);
  return buffer;
}

export const fontBytes = (face: Face): Buffer => load(face).bytes;

export function textWidth(text: string, face: Face, size: number): number {
  if (!text) return 0;
  const units = shaped(text, face).getGlyphPositions().reduce((sum, p) => sum + p.xAdvance, 0);
  return (units * size) / load(face).upem;
}

/** Characters of `text` that the font has no glyph for, each once. */
export function missingGlyphs(text: string, face: Face): string[] {
  return [...new Set(text)].filter(char => shaped(char, face).getGlyphInfos().some(g => g.codepoint === 0));
}
