import { contrast, mix } from '../theme/color.ts';
import { missingGlyphs, type Face } from '../text/measure.ts';
import { clean } from '../render/xml.ts';
import { SpecError } from '../spec/load.ts';
import type { Palette } from '../theme/theme.ts';

/** A ground as text just below an object finds it: in the shadow, where that makes it harder to read on. Not quite 0.6 of the shadow reaches the tops of the letters. */
export function underObject(ground: string, p: Palette): string {
  const shaded = mix(ground, p.shadow, p.shadowAlpha * 0.6);
  return contrast(p.ink, shaded) < contrast(p.ink, ground) ? shaded : ground;
}

/** A character as a person can read it; invisible ones by code point. */
const name = (c: string): string =>
  /[\p{C}\p{Z}]/u.test(c) ? `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` : `"${c}"`;

/** `subject` names the thing in the error, for example `node "lb"`. */
export function checkText(subject: string, text: string, face: Face): string {
  const shown = clean(text);
  const missing = missingGlyphs(shown, face);
  if (missing.length) throw new SpecError(`${subject}: the font has no glyph for ${missing.map(name).join(', ')}`);
  return shown;
}
