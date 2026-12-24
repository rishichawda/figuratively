/** Two decimals at most, no trailing zeros, never "-0". */
export function fmt(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return String(rounded === 0 ? 0 : rounded);
}

/** Text as it will be drawn: line breaks and tabs become spaces, characters XML cannot hold are removed. */
export const clean = (text: string): string =>
  text.replace(/[\t\n\r]+/g, ' ').replace(/[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');

export const esc = (text: string): string =>
  clean(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
