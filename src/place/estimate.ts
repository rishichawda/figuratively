import weights from './weights.json' with { type: 'json' };
import type { Graph } from './graph.ts';
import type { Cell } from './grid.ts';

/** How many columns and rows a figure may have before each further one costs `wide`. */
export interface Shape { columns: number; rows: number; wide: number }

const W = weights.grid;

/** Which way c lies of the line from a to b. */
const side = (a: Cell, b: Cell, c: Cell): number => Math.sign((b.col - a.col) * (c.row - a.row) - (b.row - a.row) * (c.col - a.col));
const cross = (a: Cell, b: Cell, c: Cell, d: Cell): boolean => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

/** The cost of a grid, guessed from the cells alone. Cells are in the order of `graph.ids`. */
export function estimator(graph: Graph, shape: Shape): (cells: readonly Cell[]) => number {
  const index = new Map(graph.ids.map((id, i) => [id, i]));
  const at = (id: string) => index.get(id)!;
  const leads = new Set(graph.edges.map(e => at(e.from)));
  const led = new Set(graph.edges.map(e => at(e.to)));
  const edges = graph.edges.map(e => ({ from: at(e.from), to: at(e.to), back: graph.back.has(e) }));
  const forward = edges.filter(e => !e.back);
  const starts = [...leads].filter(i => !led.has(i));
  const main = graph.main.map(at);
  const groups = graph.groups.map(g => new Set(g.members.map(at)));
  // a group inside another one overlaps it by right
  const strangers = groups.flatMap((a, i) => groups.slice(i + 1).flatMap((b, j) => ([...a].some(m => b.has(m)) ? [] : [[i, i + 1 + j] as const])));

  return cells => {
    let cost = 0;
    for (const { from, to, back } of edges) {
      const [a, b] = [cells[from]!, cells[to]!];
      const [across, down] = [b.col - a.col, b.row - a.row];
      cost += (Math.abs(across) + Math.abs(down) - 1) * W.length;
      if (across && down) cost += W.bend;
      else
        for (let i = 0; i < cells.length; i++) {
          const p = cells[i]!;
          if (across ? p.row === a.row && (p.col - a.col) * (p.col - b.col) < 0 : p.col === a.col && (p.row - a.row) * (p.row - b.row) < 0) cost += W.through;
        }
      if (back) continue;
      // a step to the left is worse where the path goes on from there
      if (across < 0) cost += leads.has(to) ? W.backward : W.aside;
      else if (!across && down < 0) cost += W.backward / 2;
      if (down < 0) {
        // where two paths meet, the lower one may come up
        const meets = across >= 0 && forward.some(f => f.to === to && f.from !== from && cells[f.from]!.row <= b.row);
        cost += (meets ? W.join : W.up) * -down;
      }
    }
    for (let i = 0; i < edges.length; i++)
      for (let j = i + 1; j < edges.length; j++)
        if (cross(cells[edges[i]!.from]!, cells[edges[i]!.to]!, cells[edges[j]!.from]!, cells[edges[j]!.to]!)) cost += W.cross;

    // a reader begins where nothing leads to: one column or one row of starts
    if (starts.length > 1)
      cost += W.apart * (Math.min(new Set(starts.map(i => cells[i]!.col)).size, new Set(starts.map(i => cells[i]!.row)).size) - 1);

    let [wasAcross, wasDown] = [0, 0];
    for (let i = 1; i < main.length; i++) {
      const [a, b] = [cells[main[i - 1]!]!, cells[main[i]!]!];
      const [across, down] = [Math.sign(b.col - a.col), Math.sign(b.row - a.row)];
      if (down < 0) cost += W.up;
      if (across < 0) cost += W.up;
      if (i > 1 && (across !== wasAcross || down !== wasDown)) cost += W.turn;
      [wasAcross, wasDown] = [across, down];
    }

    const boxes = groups.map(members => {
      const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
      for (const i of members) {
        const { col, row } = cells[i]!;
        box.left = Math.min(box.left, col);
        box.right = Math.max(box.right, col);
        box.top = Math.min(box.top, row);
        box.bottom = Math.max(box.bottom, row);
      }
      cost += box.right - box.left + box.bottom - box.top;
      for (let i = 0; i < cells.length; i++) {
        const { col, row } = cells[i]!;
        if (col >= box.left && col <= box.right && row >= box.top && row <= box.bottom && !members.has(i)) cost += W.intruder;
      }
      return box;
    });
    for (const [i, j] of strangers) {
      const [a, b] = [boxes[i]!, boxes[j]!];
      if (a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom) cost += W.intruder;
    }

    let [columns, rows] = [0, 0];
    for (const c of cells) {
      columns = Math.max(columns, c.col + 1);
      rows = Math.max(rows, c.row + 1);
    }
    // one object below the other all the way down is what the phone figure is for
    if (columns === 1) cost += (rows - 1) * W.tower;
    return cost + (Math.max(0, columns - shape.columns) + Math.max(0, rows - shape.rows)) * shape.wide + Math.abs(columns - rows * W.ratio) * W.square;
  };
}
