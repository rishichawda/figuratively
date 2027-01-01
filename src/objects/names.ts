import { drawing, names } from '../assets.ts';

/** The name the pack uses today, also for one it used before. */
export const known = (name: string): string | undefined =>
  drawing(name) ? name : names().find(current => drawing(current)!.formerly.includes(name));

const MOST = 3;
/** From this length on, two wrong letters still leave the word recognisable. */
const LONG = 8;

const wordsOf = (name: string): string[] => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** How many letters have to be added, dropped or changed to get from one word to the other. */
function letters(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row.at(-1)!;
}

/** Up to three objects somebody who wrote `name` may have meant, the likeliest first. */
export function closest(name: string): string[] {
  const words = wordsOf(name), wanted = words.join(' '), all = names();
  const tagged = all.filter(n => drawing(n)!.tags.some(tag => wordsOf(tag).join(' ') === wanted));
  const shared = all.filter(n => wordsOf(n).some(word => words.includes(word)))
    .map(n => ({ n, other: wordsOf(n).filter(word => !words.includes(word)).length }))
    .sort((a, b) => a.other - b.other || a.n.length - b.n.length).map(({ n }) => n);
  const found = [...new Set([...tagged, ...shared])];
  const typed = words.join('-'), reach = typed.length >= LONG ? 2 : 1;
  const near = found.length ? [] : all.map(n => ({ n, off: letters(typed, n) })).filter(({ off }) => off <= reach).sort((a, b) => a.off - b.off).map(({ n }) => n);
  return [...found, ...near].slice(0, MOST);
}
