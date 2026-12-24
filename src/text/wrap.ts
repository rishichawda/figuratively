import { textWidth, type Face } from './measure.ts';

/** A word wider than the line, cut after punctuation where it can be, else between letters. */
function pieces(word: string, face: Face, size: number, max: number): string[] {
  const out: string[] = [];
  let rest = word;
  while (textWidth(rest, face, size) > max) {
    let end = rest.length - 1;
    while (end > 1 && textWidth(rest.slice(0, end), face, size) > max) end--;
    const mark = /^.*[\/\-=_.,:;?&](?=.)/.exec(rest.slice(0, end))?.[0].length ?? 0;
    // a break very early in the line wastes more than it helps
    const cut = mark > end / 2 ? mark : end;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  return [...out, rest];
}

/** Greedy line breaking at spaces; a word wider than `max` is cut into pieces. */
export function wrap(text: string, face: Face, size: number, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    pieces(word, face, size, max).forEach((piece, i) => {
      const joined = lines.length ? `${lines.at(-1)} ${piece}` : piece;
      // the pieces of one word never share a line with each other
      if (i === 0 && lines.length && textWidth(joined, face, size) <= max) lines[lines.length - 1] = joined;
      else lines.push(piece);
    });
  }
  return lines.length ? lines : [''];
}
