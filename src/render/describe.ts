import tokens from '../theme/tokens.json' with { type: 'json' };
import { typeSizes } from '../lint/type.ts';
import type { Figure } from '../lint/lint.ts';
import type { Spec, Theme } from '../spec/types.ts';
import { esc } from './xml.ts';

/** The narrowest width at which the wide figure's smallest text still reaches the minimum size. */
export function servedFrom(wide: Figure): number {
  const smallest = Math.min(...typeSizes(wide).map(t => t.size));
  return Math.ceil((wide.layout.width * tokens.lint.minType) / smallest - 1e-6);
}

/** The HTML that puts a figure in an article. */
export function pictureSnippet(wide: Figure, narrow: Figure, theme: Theme): string {
  const { id, alt, column } = wide.spec.meta;
  const from = servedFrom(wide);
  // a column the wide figure never fits gets the narrow figure only
  const only = column !== undefined && from > column;
  const shown = only ? narrow : wide;
  const img = `<img src="${id}.${theme}${only ? '.narrow' : ''}.svg" width="${Math.round(shown.layout.width)}" height="${Math.round(shown.layout.height)}" alt="${esc(alt)}">`;
  if (only) return `${img}\n`;
  return `<picture>\n  <source media="(max-width: ${from + tokens.space.narrow.gutter - 1}px)" srcset="${id}.${theme}.narrow.svg" width="${Math.round(narrow.layout.width)}" height="${Math.round(narrow.layout.height)}">\n  ${img}\n</picture>\n`;
}

/** Alt text, short description and long description, in Markdown. */
export function description(spec: Spec): string {
  const names = new Map<string, string>([...spec.nodes, ...(spec.groups ?? [])].map(x => [x.id, x.title]));
  const name = (id: string) => names.get(id)!;
  const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const section = (title: string, lines: string[], mark = '-') => (lines.length ? `\n## ${title}\n\n${lines.map((l, i) => `${mark === '1.' ? `${i + 1}.` : mark} ${l}`).join('\n')}\n` : '');
  return `# ${spec.meta.title}\n\nAlt: ${spec.meta.alt}\n\nShort: ${count(spec.nodes.length, 'part')} and ${count(spec.edges.length, 'connection')}.\n`
    + section('Parts', spec.nodes.map(n => [n.title, ...n.lines].join(', ')))
    + section('Groups', (spec.groups ?? []).map(g => `${g.title} holds ${g.members.map(name).join(', ')}`))
    + section('Connections', spec.edges.map(e => `${name(e.from)} to ${name(e.to)}: ${e.label}`))
    + section('Steps', (spec.steps ?? []).map(s => `${s.caption} (${name(s.node)})`), '1.')
    + section('Notes', (spec.notes ?? []).map(n => `${n.text} (${name(n.node)})`), '1.');
}
