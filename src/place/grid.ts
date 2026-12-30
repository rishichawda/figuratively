import type { Grid } from '../spec/types.ts';

export interface Cell { col: number; row: number }
/** Positions by id. A map, since an id may be `__proto__`. */
export type Cells = Map<string, Cell>;

/** Built from entries, so that every id becomes a property of its own. */
export const toGrid = (cells: Cells): Grid => Object.fromEntries(cells);
export const fromGrid = (grid: Grid): Cells => new Map(Object.entries(grid));

/** Numbers from 0 up in the order of the given ones, with nothing left out. */
function ranks(values: number[]): Map<number, number> {
  return new Map([...new Set(values)].sort((a, b) => a - b).map((value, i) => [value, i]));
}

/** The same order of rows and columns, counted from 0 with the empty ones closed up. */
export function tidied(cells: readonly Cell[]): Cell[] {
  const [cols, rows] = [ranks(cells.map(c => c.col)), ranks(cells.map(c => c.row))];
  return cells.map(c => ({ col: cols.get(c.col)!, row: rows.get(c.row)! }));
}
export function tidy(cells: Cells): Cells {
  const closed = tidied([...cells.values()]);
  return new Map([...cells.keys()].map((id, i) => [id, closed[i]!]));
}

/** Numbers from 0 up to 1 that are the same on every machine. */
export function random(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Close to e^-x, from multiplications only: Math.exp may differ between engines. */
export function decay(x: number): number {
  if (x >= 1024) return 0;
  let y = 1 - x / 1024;
  for (let i = 0; i < 10; i++) y *= y;
  return y;
}
