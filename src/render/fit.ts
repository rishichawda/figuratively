import tokens from '../theme/tokens.json' with { type: 'json' };
import { typeSizes } from '../lint/type.ts';
import type { Figure } from '../lint/lint.ts';
import type { Fit } from '../spec/types.ts';

const smallest = (figure: Figure): number => Math.min(...typeSizes(figure).map(t => t.size));

/** The narrowest width at which the wide figure's smallest text still reaches the minimum size. */
export const servedFrom = (wide: Figure): number =>
  Math.ceil((wide.layout.width * tokens.lint.minType) / smallest(wide) - 1e-6);

/** Whether the column is too narrow to show the wide figure with readable text. */
export function tooWide(wide: Figure): boolean {
  const { column } = wide.spec.meta;
  return column !== undefined && servedFrom(wide) > column;
}

/** The size in px of the smallest text once the figure is as wide as its column. */
export function shrunkType(wide: Figure): number {
  const { width } = wide.layout;
  return smallest(wide) * Math.min(1, (wide.spec.meta.column ?? width) / width);
}

/** The ways to show a figure that is too wide, each with what the reader gets. */
export function choices(wide: Figure, narrow: Figure): { fit: Fit; says: string }[] {
  const { width } = wide.layout;
  const seen = Math.min(100, Math.round(((wide.spec.meta.column ?? width) / width) * 100));
  const shrunk = shrunkType(wide);
  return [
    { fit: 'scroll', says: `full size in a box that scrolls sideways; ${seen}% is visible at first` },
    ...(shrunk < tokens.lint.minShrunkType - 1e-6 ? [] : [{ fit: 'shrink' as const, says: `the whole figure, made smaller; the smallest text shows at ${shrunk.toFixed(1)} px` }]),
    { fit: 'phone', says: `the phone figure, ${Math.round(narrow.layout.height)} px tall` },
  ];
}

/** What the author has to choose, while a figure is too wide and nothing is chosen. */
export function fitAdvice(wide: Figure, narrow: Figure): string | undefined {
  const { column, fit } = wide.spec.meta;
  if (fit || !tooWide(wide)) return undefined;
  const lines = choices(wide, narrow).map(({ fit, says }) => `  ${fit.padEnd(6)}  ${says}`);
  return `the wide figure is ${Math.round(wide.layout.width)} px and the column is ${column} px. Choose with meta.fit:\n${lines.join('\n')}`;
}
