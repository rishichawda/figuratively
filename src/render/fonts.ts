import subsetFont from 'subset-font';
import { fontBytes, type Face } from '../text/measure.ts';

export const FAMILY: Record<Face, { family: 'GFSans' | 'GFMono'; weight: number }> = {
  sans500: { family: 'GFSans', weight: 500 },
  sans600: { family: 'GFSans', weight: 600 },
  sans700: { family: 'GFSans', weight: 700 },
  mono500: { family: 'GFMono', weight: 500 },
  mono700: { family: 'GFMono', weight: 700 },
};

/** `@font-face` rules holding only the characters the figure draws. */
export async function fontFaces(runs: { text: string; face: Face }[]): Promise<string> {
  const rules: string[] = [];
  for (const face of Object.keys(FAMILY) as Face[]) {
    const chars = [...new Set(runs.filter(r => r.face === face).map(r => r.text).join(''))].sort().join('');
    if (!chars) continue;
    const woff2 = await subsetFont(fontBytes(face), chars, { targetFormat: 'woff2', preserveNameIds: [0, 1, 2, 3, 4, 5, 6, 13, 14] });
    const { family, weight } = FAMILY[face];
    rules.push(`@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${woff2.toString('base64')}) format('woff2')}`);
  }
  return rules.join('');
}
