import { textWidth, type Face } from './measure.ts';

/** Greedy line breaking at spaces; a single word wider than `max` keeps its own line. */
export function wrap(text: string, face: Face, size: number, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && textWidth(joined, face, size) <= max) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines.length ? lines : [''];
}
