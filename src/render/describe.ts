import tokens from '../theme/tokens.json' with { type: 'json' };
import { typeSizes } from '../lint/type.ts';
import type { Figure } from '../lint/lint.ts';
import { timeline } from '../motion/timeline.ts';
import type { Spec, Theme } from '../spec/types.ts';
import { clean, esc } from './xml.ts';

/** The narrowest width at which the wide figure's smallest text still reaches the minimum size. */
export function servedFrom(wide: Figure): number {
  const smallest = Math.min(...typeSizes(wide).map(t => t.size));
  return Math.ceil((wide.layout.width * tokens.lint.minType) / smallest - 1e-6);
}

/** The HTML that puts a figure in an article. A moving one comes with a still source: a browser may not pass the reader's wish for less motion on to an image. */
export function pictureSnippet(wide: Figure, narrow: Figure, theme: Theme): string {
  const { id, alt, column } = wide.spec.meta;
  const from = servedFrom(wide);
  // a column the wide figure never fits gets the narrow figure only
  const only = column !== undefined && from > column;
  const shown = only ? narrow : wide;
  const file = (variant: Figure, still = '') => `${id}.${theme}${variant === narrow ? '.narrow' : ''}${still}.svg`;
  const size = ({ layout }: Figure) => `width="${Math.round(layout.width)}" height="${Math.round(layout.height)}"`;
  const phone = `(max-width: ${from + tokens.space.narrow.gutter - 1}px)`;
  const calm = '(prefers-reduced-motion: reduce)';
  const source = (media: string, variant: Figure, still?: string) => `  <source media="${media}" srcset="${file(variant, still)}" ${size(variant)}>\n`;
  // the first source that fits is taken
  const sources = [
    ...(timeline(wide.spec).cues.length ? [...(only ? [] : [source(`${phone} and ${calm}`, narrow, '.still')]), source(calm, shown, '.still')] : []),
    ...(only ? [] : [source(phone, narrow)]),
  ].join('');
  const img = `<img src="${file(shown)}" ${size(shown)} alt="${esc(alt)}">`;
  return sources ? `<picture>\n${sources}  ${img}\n</picture>\n` : `${img}\n`;
}

/** Text as Markdown that reads the same once rendered. Characters that mean nothing where they stand are left alone, so the file stays readable as it is. */
const md = (text: string): string => clean(text).trim()
  .replace(/[\\`*~[]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])|(?<!\S)#|^>|^[-+](?=[\s-]|$)|(?<=^\d+)[.)](?=\s|$)/gu, '\\$&')
  .replace(/&(?=#?\w+;)/g, '&amp;')
  .replace(/</g, '&lt;');

/** Alt text, short description and long description, in Markdown. */
export function description(spec: Spec): string {
  const names = new Map<string, string>([...spec.nodes, ...(spec.groups ?? [])].map(x => [x.id, md(x.title)]));
  const name = (id: string) => names.get(id)!;
  const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const section = (title: string, lines: string[], mark = '-') => (lines.length ? `\n## ${title}\n\n${lines.map((l, i) => `${mark === '1.' ? `${i + 1}.` : mark} ${l}`).join('\n')}\n` : '');
  return `# ${md(spec.meta.title)}\n\nAlt: ${md(spec.meta.alt)}\n\nShort: ${count(spec.nodes.length, 'part')} and ${count(spec.edges.length, 'connection')}.\n`
    + section('Parts', spec.nodes.map(n => [n.title, ...n.lines].map(md).join(', ')))
    + section('Groups', (spec.groups ?? []).map(g => `${name(g.id)} holds ${g.members.map(name).join(', ')}`))
    + section('Connections', spec.edges.map(e => `${name(e.from)} to ${name(e.to)}: ${md(e.label)}`))
    + section('Steps', (spec.steps ?? []).map(s => `${md(s.caption)} (${name(s.node)})`), '1.')
    + section('Notes', (spec.notes ?? []).map(n => `${md(n.text)} (${name(n.node)})`), '1.');
}
