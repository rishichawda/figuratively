import tokens from '../theme/tokens.json' with { type: 'json' };
import { textWidth } from '../text/measure.ts';
import { checkText } from '../objects/shared.ts';
import { nodeBox, type Box, type NodeBox, type TextRun } from '../objects/index.ts';
import type { Container, GroupSpec, Role, Spec } from '../spec/types.ts';
import { SpacingError, violations, type Violation } from './spacing.ts';

export interface PlacedNode { id: string; box: Box; art: Box; labels: TextRun[] }
export interface PlacedGroup {
  id: string; members: string[]; box: Box; title: TextRun; titleBox: Box; depth: number; container: Container; role?: Role;
}
/** Canvas coordinates. */
export interface Layout { width: number; height: number; nodes: Map<string, PlacedNode>; groups: Map<string, PlacedGroup> }

const ROUNDS = 20;
/** Distance of a left-aligned container title from its wall. */
const TITLE_LEFT = 24;

interface Gaps { columns: number[]; pitch: number }

const union = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map(b => b.x));
  const y = Math.min(...boxes.map(b => b.y));
  return { x, y, w: Math.max(...boxes.map(b => b.x + b.w)) - x, h: Math.max(...boxes.map(b => b.y + b.h)) - y };
};

const touches = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function layout(spec: Spec): Layout {
  const boxes = new Map(spec.nodes.map(n => [n.id, nodeBox(n)]));
  const columns = [...new Set(spec.nodes.map(n => spec.layout.wide[n.id]!.col))].sort((a, b) => a - b);
  const gaps: Gaps = {
    columns: columns.slice(1).map(() => tokens.space.columnGap),
    pitch: Math.max(...[...boxes.values()].map(b => b.h)) + tokens.space.rowGap,
  };
  for (let round = 0; ; round++) {
    const placed = place(spec, boxes, columns, gaps);
    const first = violations(placed)[0];
    if (!first) return placed;
    if (round === ROUNDS || !widen(spec, columns, gaps, first))
      throw new SpacingError(`cannot keep ${first.required} px between "${first.a}" and "${first.b}"; move one of them in the layout`);
  }
}

/** The grid cells covered by a node or group. */
function cells(spec: Spec, id: string): { col: number; row: number }[] {
  const group = spec.groups?.find(g => g.id === id);
  return group ? group.members.flatMap(m => cells(spec, m)) : [spec.layout.wide[id]!];
}

/** Widens the grid between the two items; false when they share the column or row. */
function widen(spec: Spec, columns: number[], gaps: Gaps, v: Violation): boolean {
  const deficit = v.required - v.actual;
  const [a, b] = [cells(spec, v.a), cells(spec, v.b)];
  if (v.axis === 'x') {
    const from = columns.indexOf(Math.max(...a.map(c => c.col)));
    if (from >= columns.indexOf(Math.min(...b.map(c => c.col)))) return false;
    gaps.columns[from]! += deficit;
    return true;
  }
  const rows = Math.min(...b.map(c => c.row)) - Math.max(...a.map(c => c.row));
  if (rows < 0.1) return false;
  gaps.pitch += deficit / rows;
  return true;
}

function place(spec: Spec, boxes: Map<string, NodeBox>, columns: number[], gaps: Gaps): Layout {
  const col = (id: string) => columns.indexOf(spec.layout.wide[id]!.col);
  const widths = columns.map((_, i) => Math.max(...spec.nodes.filter(n => col(n.id) === i).map(n => boxes.get(n.id)!.w)));
  const lefts = widths.map((_, i) => widths.slice(0, i).reduce((sum, w, j) => sum + w + gaps.columns[j]!, 0));

  const nodes = new Map<string, PlacedNode>();
  for (const { id } of spec.nodes) {
    const b = boxes.get(id)!;
    const i = col(id);
    const x = lefts[i]! + (widths[i]! - b.w) / 2;
    // rows align on the middle of the drawn object, so cables along a row stay level
    const y = spec.layout.wide[id]!.row * gaps.pitch - b.art.h / 2;
    nodes.set(id, {
      id,
      box: { x, y, w: b.w, h: b.h },
      art: { x: x + b.art.x, y, w: b.art.w, h: b.art.h },
      labels: b.labels.map(l => ({ ...l, x: x + l.x, y: y + l.y })),
    });
  }

  const specs = new Map((spec.groups ?? []).map(g => [g.id, g]));
  const groups = new Map<string, PlacedGroup>();
  const build = (g: GroupSpec): PlacedGroup => {
    const done = groups.get(g.id);
    if (done) return done;
    const children = g.members.map(m => (specs.has(m) ? build(specs.get(m)!) : nodes.get(m)!).box);
    const group = wrap(g, union(children), children, !g.members.some(m => specs.has(m)));
    groups.set(g.id, group);
    return group;
  };
  for (const g of specs.values()) build(g);
  for (const g of groups.values()) g.depth = [...groups.values()].filter(o => contains(groups, o, g.id)).length;

  const all = union([...nodes.values(), ...groups.values()].map(v => v.box));
  const dx = tokens.space.margin - all.x;
  const dy = tokens.space.margin - all.y;
  const shift = (b: Box | TextRun) => { b.x += dx; b.y += dy; };
  for (const n of nodes.values()) [n.box, n.art, ...n.labels].forEach(shift);
  for (const g of groups.values()) [g.box, g.titleBox, g.title].forEach(shift);
  return { width: all.w + 2 * tokens.space.margin, height: all.h + 2 * tokens.space.margin, nodes, groups };
}

const contains = (groups: Map<string, PlacedGroup>, outer: PlacedGroup, id: string): boolean =>
  outer.members.some(m => m === id || (groups.has(m) && contains(groups, groups.get(m)!, id)));

/** The container around `content`, with its title inside the top wall. */
function wrap(g: GroupSpec, content: Box, children: Box[], centred: boolean): PlacedGroup {
  const { wallToChild, titleBand, titleInset } = tokens.space;
  const { size, line } = tokens.type.group;
  const text = checkText(`group "${g.id}"`, g.title, 'sans600');
  const titleWidth = textWidth(text, 'sans600', size);
  const x = content.x - wallToChild;
  const w = Math.max(content.w + 2 * wallToChild, titleWidth + 2 * TITLE_LEFT);
  const spare = w - content.w - 2 * wallToChild;
  const left = x - spare / 2;
  const titleX = centred ? left + (w - titleWidth) / 2 : left + TITLE_LEFT;
  const titleAt = (pad: number): Box => ({ x: titleX, y: content.y - pad + titleInset, w: titleWidth, h: line });
  const grown = (b: Box): Box => ({ x: b.x - titleInset, y: b.y - titleInset, w: b.w + 2 * titleInset, h: b.h + 2 * titleInset });
  // the same padding top and bottom, so the gaps around a nested container match
  const pad = children.some(c => touches(grown(titleAt(wallToChild)), c)) ? titleBand : wallToChild;
  const titleBox = titleAt(pad);
  return {
    id: g.id,
    members: g.members,
    box: { x: left, y: content.y - pad, w, h: content.h + 2 * pad },
    titleBox,
    title: { text, face: 'sans600', size, x: titleX + titleWidth / 2, y: titleBox.y + 15, fill: tokens.light.sub },
    depth: 0,
    container: g.container ?? 'well',
    ...(g.role ? { role: g.role } : {}),
  };
}
