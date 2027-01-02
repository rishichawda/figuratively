import tokens from '../theme/tokens.json' with { type: 'json' };
import { textWidth } from '../text/measure.ts';
import { wrap as wrapText } from '../text/wrap.ts';
import { isArrow, pairOffset } from '../route/arrow.ts';
import { checkText } from '../objects/shared.ts';
import { nodeBox, type Box, type Label, type NodeBox, type TextRun } from '../objects/index.ts';
import { outlineOf } from '../objects/outline.ts';
import type { Container, GroupSpec, Role, Spec } from '../spec/types.ts';
import { surfaceOf, type Palette } from '../theme/theme.ts';
import { SpacingError, violations, type Runs, type Violation } from './spacing.ts';
import { listEntries, moveNote, noteBlock, noteSide, type Entry, type NoteSide, type PlacedNote } from './notes.ts';

/** `art` is where the object is drawn; `shape` is as far as what is drawn reaches sideways; `corner` is its top left as the eye sees it, where a number goes. */
/** `art` is the full box of the drawing; cables end further in, where it begins. */
export interface PlacedNode { id: string; kind: string; box: Box; art: Box; corner: { x: number; y: number }; labels: Label[] }
export interface PlacedGroup {
  id: string; members: string[]; box: Box; titles: TextRun[]; titleBox: Box; depth: number; container: Container; role?: Role;
}
/** Canvas coordinates. */
export interface Layout {
  width: number; height: number; nodes: Map<string, PlacedNode>; groups: Map<string, PlacedGroup>;
  notes: PlacedNote[];
  /** Numbers on the objects, where the notes are listed under the figure. */
  markers: { number: number; node: string; x: number; y: number }[];
}

/** Each round settles one shortfall, so the limit grows with the figure. */
const SPARE_ROUNDS = 20;
/** Distance of a left-aligned container title from its wall. */
const TITLE_LEFT = 24;
/** How far past the first thing drawn at its corner a number sits on the object. */
const ON_ART = 4;
/** Distance a container title keeps from a cable coming down past it. */
const TITLE_CLEAR = 12;

/** `columns` are the gaps between columns; `rows` how far each row's middle is below the one before. */
interface Gaps { columns: number[]; rows: number[] }

export interface LayoutOptions {
  /** A fixed canvas width; a figure that needs more is an error. */
  width?: number;
  margin?: number;
  columnGap?: number;
  /** More canvas on the left and on the right, for a label that hangs out there. */
  side?: number;
  runs?: Runs;
  /** Extra width on each side of a group, by id, for a label inside it. */
  widened?: Map<string, number>;
  /** Ids of nodes drawn three deep. */
  stacks?: Set<string>;
  /** Notes go in a list under the figure instead of beside their objects. */
  listNotes?: boolean;
}

/** Grid rows as drawn: fractions are kept, empty rows are closed up. */
function compactRows(spec: Spec): Map<number, number> {
  const rows = [...new Set(spec.nodes.map(n => spec.layout.wide[n.id]!.row))].sort((a, b) => a - b);
  const at = new Map<number, number>();
  rows.forEach((row, i) => at.set(row, i ? at.get(rows[i - 1]!)! + Math.min(1, row - rows[i - 1]!) : 0));
  return at;
}

const union = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map(b => b.x));
  const y = Math.min(...boxes.map(b => b.y));
  return { x, y, w: Math.max(...boxes.map(b => b.x + b.w)) - x, h: Math.max(...boxes.map(b => b.y + b.h)) - y };
};

const touches = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function layout(spec: Spec, p: Palette = tokens.light, options: LayoutOptions = {}): Layout {
  const boxes = new Map(spec.nodes.map(n => [n.id, nodeBox(n, p, options.stacks?.has(n.id))]));
  // captions are always a list; notes stand by their objects where there is room
  const listed = spec.steps?.length || options.listNotes ? listEntries(spec) : [];
  const notes = new Map((listed.length ? [] : listEntries(spec)).map(n => [n.node, noteBlock(n, p, tokens.space.note.width)]));
  const sides = new Map([...notes.keys()].map(id => [id, noteSide(spec, id)]));
  /** What a note adds to its node's box: as much on both sides when it stands beside, so the object stays centred. */
  const room = (id: string) => {
    const note = notes.get(id);
    if (!note) return { w: 0, h: 0 };
    const { gap } = tokens.space.note;
    const beside = sides.get(id) === 'left' || sides.get(id) === 'right';
    return beside ? { w: 2 * (note.box.w + gap), h: 0 } : { w: 0, h: note.box.h + gap };
  };
  /** The width of a node's box with its note. */
  const widthOf = (id: string, b: NodeBox) => {
    const extra = room(id);
    return extra.w ? b.w + extra.w : Math.max(b.w, notes.get(id)?.box.w ?? 0);
  };
  const columns = [...new Set(spec.nodes.map(n => spec.layout.wide[n.id]!.col))].sort((a, b) => a - b);
  const rows = compactRows(spec);
  const order = [...rows.keys()];
  const pitch = Math.max(...[...boxes.values()].map(b => b.h)) + tokens.space.rowGap;
  /** The most room a note takes on one side of a row. */
  const noted = (row: number, side: NoteSide) =>
    Math.max(0, ...spec.nodes.filter(n => spec.layout.wide[n.id]!.row === row && sides.get(n.id) === side).map(n => room(n.id).h));
  const gaps: Gaps = {
    columns: columns.slice(1).map((col, i) => {
      const crossed = spec.edges.some(e => {
        if (e.turn) return false;
        const [a, b] = [e.from, e.to].map(id => cells(spec, id).map(c => c.col));
        return (Math.max(...a!) <= columns[i]! && Math.min(...b!) >= col) || (Math.max(...b!) <= columns[i]! && Math.min(...a!) >= col);
      });
      const gap = options.columnGap ?? tokens.space.columnGap;
      // columns joined by no straight cable start close and widen only as needed
      return crossed || !spec.edges.some(e => e.turn) ? gap : tokens.space.sibling;
    }),
    // an even pitch, plus room for a note only where one stands
    rows: order.slice(1).map((row, i) => (rows.get(row)! - rows.get(order[i]!)!) * pitch + noted(order[i]!, 'below') + noted(row, 'above')),
  };
  const rounds = SPARE_ROUNDS + spec.nodes.length + (spec.groups?.length ?? 0) + spec.edges.length;
  for (let round = 0; ; round++) {
    const placed = place(spec, boxes, columns, order, gaps, p, options, notes, widthOf, sides, new Set(listed.map(n => n.node)));
    const first = violations(placed, spec.edges, options.runs)[0];
    if (!first) {
      const done = options.width === undefined ? frame(placed, options) : fit(placed, options.width);
      return listed.length ? listNotes(done, listed, p, options) : done;
    }
    if (round === rounds || !widen(spec, columns, rows, gaps, first))
      throw new SpacingError(`cannot keep ${first.required} px between "${first.a}" and "${first.b}"; move one of them in the layout`);
  }
}

/** The grid cells covered by a node or group. */
function cells(spec: Spec, id: string): { col: number; row: number }[] {
  const group = spec.groups?.find(g => g.id === id);
  return group ? group.members.flatMap(m => cells(spec, m)) : [spec.layout.wide[id]!];
}

/** Widens the grid between the two items, on the other axis if this one cannot move; false when neither can. */
function widen(spec: Spec, columns: number[], rows: Map<number, number>, gaps: Gaps, v: Violation): boolean {
  const other = () => v.alternative !== undefined && widen(spec, columns, rows, gaps, v.alternative);
  const deficit = v.required - v.actual;
  const [a, b] = [cells(spec, v.a), cells(spec, v.b)];
  if (v.axis === 'x') {
    const from = columns.indexOf(Math.max(...a.map(c => c.col)));
    if (from >= columns.indexOf(Math.min(...b.map(c => c.col)))) return other();
    gaps.columns[from]! += deficit;
    return true;
  }
  const apart = Math.min(...b.map(c => rows.get(c.row)!)) - Math.max(...a.map(c => rows.get(c.row)!));
  if (apart < 0.1) return other();
  // only the rows between the two move apart
  const order = [...rows.keys()];
  const [top, bottom] = [Math.max(...a.map(c => rows.get(c.row)!)), Math.min(...b.map(c => rows.get(c.row)!))];
  order.slice(1).forEach((row, i) => {
    const [from, to] = [rows.get(order[i]!)!, rows.get(row)!];
    if (from >= top - 1e-9 && to <= bottom + 1e-9) gaps.rows[i]! += (deficit * (to - from)) / apart;
  });
  return true;
}

function place(spec: Spec, boxes: Map<string, NodeBox>, columns: number[], order: number[], gaps: Gaps, p: Palette, options: LayoutOptions, blocks: Map<string, PlacedNote>,
  widthOf: (id: string, b: NodeBox) => number, sides: Map<string, NoteSide>, numbered: Set<string>): Layout {
  const col = (id: string) => columns.indexOf(spec.layout.wide[id]!.col);
  const widths = columns.map((_, i) => Math.max(...spec.nodes.filter(n => col(n.id) === i).map(n => widthOf(n.id, boxes.get(n.id)!))));
  const lefts = widths.map((_, i) => widths.slice(0, i).reduce((sum, w, j) => sum + w + gaps.columns[j]!, 0));

  /** The middle of each row's objects. */
  const middles = new Map(order.map((row, i) => [row, gaps.rows.slice(0, i).reduce((sum, gap) => sum + gap, 0)]));

  const nodes = new Map<string, PlacedNode>();
  const rowArt = new Map<number, number>();
  for (const { id } of spec.nodes) {
    const { row } = spec.layout.wide[id]!;
    rowArt.set(row, Math.max(rowArt.get(row) ?? 0, boxes.get(id)!.art.h));
  }
  const kinds = new Map(spec.nodes.map(n => [n.id, n.kind]));
  const notes: PlacedNote[] = [];
  for (const { id } of spec.nodes) {
    const b = boxes.get(id)!;
    const i = col(id);
    const note = blocks.get(id);
    const w = widthOf(id, b);
    const left = lefts[i]! + (widths[i]! - w) / 2;
    const x = left + (w - b.w) / 2;
    // rows align on the middle of the drawn object, so cables along a row stay level
    const { row } = spec.layout.wide[id]!;
    const y = middles.get(row)! - b.art.h / 2;
    // labels hang below the tallest object of the row
    const drop = (rowArt.get(row)! - b.art.h) / 2;
    // a number on the corner reaches a little above the object
    const outline = outlineOf(kinds.get(id)!);
    const corner = Math.min(tokens.space.corner, outline.corner + ON_ART);
    const lift = numbered.has(id) ? Math.max(0, tokens.space.note.radius - corner) : 0;
    const box = { x: left, y: y - lift, w, h: b.h + drop + lift };
    if (note) {
      const { gap } = tokens.space.note;
      const side = sides.get(id)!;
      if (side === 'above' || side === 'below') {
        const at = side === 'below' ? box.y + box.h + gap : box.y - gap - note.box.h;
        moveNote(note, left + (w - note.box.w) / 2 - note.box.x, at - note.box.y);
        box.h += note.box.h + gap;
        if (side === 'above') box.y = at;
      } else {
        const at = side === 'left' ? x - gap - note.box.w : x + b.w + gap;
        moveNote(note, at - note.box.x, y + (b.art.h - note.box.h) / 2 - note.box.y);
        box.h = Math.max(box.h, note.box.y + note.box.h - y);
      }
      notes.push(note);
    }
    const art = { x: x + b.art.x, y, w: b.art.w, h: b.art.h };
    nodes.set(id, {
      id,
      kind: kinds.get(id)!,
      box,
      corner: { x: art.x + corner, y: art.y + corner },
      art,
      labels: b.labels.map(l => ({ ...l, x: x + l.x, y: y + l.y + drop })),
    });
  }

  const specs = new Map((spec.groups ?? []).map(g => [g.id, g]));
  const limit = options.width;
  const groups = new Map<string, PlacedGroup>();
  const build = (g: GroupSpec): PlacedGroup => {
    const done = groups.get(g.id);
    if (done) return done;
    const children = g.members.map(m => (specs.has(m) ? build(specs.get(m)!) : nodes.get(m)!).box);
    const group = wrap(g, union(children), children, !g.members.some(m => specs.has(m)), entries(spec, nodes, union(children), g), p, limit, notes.filter(n => g.members.includes(n.node)).map(n => n.box), options.widened?.get(g.id));
    groups.set(g.id, group);
    return group;
  };
  for (const g of specs.values()) build(g);
  for (const g of groups.values()) g.depth = [...groups.values()].filter(o => contains(groups, o, g.id)).length;

  return { width: 0, height: 0, nodes, groups, notes, markers: [] };
}

/** The colour behind a node or group: the nearest container that paints a surface, else the page. */
export function groundOf(l: Layout, id: string, p: Palette): string {
  const parent = [...l.groups.values()].find(g => g.members.includes(id));
  if (!parent) return p.page;
  return parent.container === 'brackets' ? groundOf(l, parent.id, p) : surfaceOf(p, parent.role);
}

const extent = (l: Layout): Box => union([...l.nodes.values(), ...l.groups.values()].map(v => v.box));

/** Moves everything so the content starts at (x, y). */
function move(l: Layout, x: number, y: number): void {
  const all = extent(l);
  const [dx, dy] = [x - all.x, y - all.y];
  const shift = (b: { x: number; y: number }) => { b.x += dx; b.y += dy; };
  for (const n of l.nodes.values()) [n.box, n.art, n.corner, ...n.labels].forEach(shift);
  for (const g of l.groups.values()) [g.box, g.titleBox, ...g.titles].forEach(shift);
  for (const n of l.notes) moveNote(n, dx, dy);
}

/** The canvas around the content, with the margin on every side. */
function frame(l: Layout, { margin = tokens.space.margin, side = 0 }: LayoutOptions): Layout {
  move(l, margin + side, margin);
  const all = extent(l);
  return { ...l, width: all.w + 2 * (margin + side), height: all.h + 2 * margin };
}

/** A canvas of a fixed width with the content centred. */
function fit(l: Layout, width: number): Layout {
  const { margin } = tokens.space.narrow;
  const all = extent(l);
  if (all.w + 2 * margin > width + 1e-6)
  {
    const widest = [...l.nodes.values()].reduce((a, b) => (b.box.w > a.box.w ? b : a));
    // text wider than the canvas is the trouble even in one column
    const alone = widest.box.w + 2 * margin <= width;
    const beside = alone && [...l.nodes.values()].some(a => [...l.nodes.values()].some(b => a.box.x + a.box.w <= b.box.x));
    throw new SpacingError(`the figure is ${Math.ceil(all.w + 2 * margin)} px wide; it has to fit ${width} px. `
      + (beside ? 'Drawn objects seldom fit side by side there: give each a row of its own in layout.narrow'
        : alone ? 'It is the groups around its objects; shorten their titles, or take one away'
          : `"${widest.id}" is ${Math.ceil(widest.box.w)} px wide; shorten its text`));
  }
  move(l, (width - all.w) / 2, margin);
  return { ...l, width, height: all.h + 2 * margin };
}

/** Numbers on the objects and the entries as a list under the figure. */
function listNotes(l: Layout, listed: Entry[], p: Palette, options: LayoutOptions): Layout {
  const margin = options.margin ?? tokens.space.margin;
  const { gap, radius } = tokens.space.note;
  const markers: Layout['markers'] = [];
  const notes: PlacedNote[] = [];
  let y = l.height - margin + gap;
  listed.forEach((entry, i) => {
    const { corner } = l.nodes.get(entry.node)!;
    const taken = listed.slice(0, i).filter(n => n.node === entry.node).length;
    markers.push({ number: entry.number, node: entry.node, x: Math.max(corner.x, radius + tokens.edgeLabel.clear) + taken * (2 * radius + 2), y: corner.y });
    const block = noteBlock(entry, p, Math.min(l.width - 2 * margin, tokens.space.note.listWidth));
    moveNote(block, margin + (options.side ?? 0), y);
    notes.push(block);
    y += block.box.h + gap / 2;
  });
  return { ...l, notes, markers, height: y - gap / 2 + margin };
}

const contains = (groups: Map<string, PlacedGroup>, outer: PlacedGroup, id: string): boolean =>
  outer.members.some(m => m === id || (groups.has(m) && contains(groups, groups.get(m)!, id)));

/** A cable coming down through a group's top wall, and how far from its middle the title has to stay. */
interface Descent { x: number; clear: number }

/** Where cables come down into the group's top wall from nodes above it. */
function entries(spec: Spec, nodes: Map<string, PlacedNode>, content: Box, g: GroupSpec): Descent[] {
  const others = spec.edges.flatMap(e => (e.from === g.id ? [e.to] : e.to === g.id ? [e.from] : []));
  const inside = (id: string): boolean => {
    const walk = (m: string): boolean => m === id || (spec.groups?.find(x => x.id === m)?.members.some(walk) ?? false);
    return g.members.some(walk);
  };
  const targets = spec.edges.flatMap(e => [[e.from, e.to, e], [e.to, e.from, e]] as const)
    .filter(([end, other]) => inside(end) && !inside(other))
    .map(([end, other, e]) => ({ end: nodes.get(end), other: nodes.get(other), e }));
  const above = (b: Box) => b.y + b.h <= content.y && b.x < content.x + content.w && b.x + b.w > content.x;
  const viaMember = targets.flatMap(({ end, other, e }): Descent[] => {
    if (!end || !other || !above(other.box)) return [];
    const paired = !e.turn && spec.edges.some(o => o.from === e.to && o.to === e.from && !o.turn);
    // the head of an arrow is beside the title, and wider than the line
    const headed = isArrow(e) && e.to === end.id;
    return [{ x: end.art.x + end.art.w / 2 + (paired ? pairOffset(e, end.art.w, other.art.w) : 0), clear: TITLE_CLEAR + (headed ? tokens.arrow.half : 0) }];
  });
  const viaWall = others.map(id => nodes.get(id)).filter(n => n && above(n.box)).map(() => ({ x: content.x + content.w / 2, clear: TITLE_CLEAR }));
  return [...viaMember, ...viaWall];
}

/** The container around `content`, with its title inside the top wall. */
function wrap(g: GroupSpec, content: Box, children: Box[], centred: boolean, incoming: Descent[], p: Palette, limit?: number, remarks: Box[] = [], widened = 0): PlacedGroup {
  const { wallToChild, titleBand, titleInset } = tokens.space;
  const { size, line } = tokens.type.group;
  const text = checkText(`group "${g.id}"`, g.title, 'sans600');
  // on a fixed-width canvas a long title wraps; beside a cable it has half the room
  const room = limit === undefined ? Infinity
    : incoming.length ? (limit - 2 * tokens.space.narrow.margin) / 2 - TITLE_LEFT - Math.max(...incoming.map(({ x, clear }) => content.x + content.w / 2 - x + clear)) : limit - 2 * tokens.space.narrow.margin - 2 * TITLE_LEFT;
  const lines = wrapText(text, 'sans600', size, room);
  const titleWidth = Math.max(...lines.map(l => textWidth(l, 'sans600', size)));
  const x = content.x - wallToChild;
  let w = Math.max(content.w + 2 * wallToChild, titleWidth + 2 * TITLE_LEFT) + 2 * widened;
  let left = x - (w - content.w - 2 * wallToChild) / 2;
  let titleX = centred ? left + (w - titleWidth) / 2 : left + TITLE_LEFT;
  const blocked = incoming.filter(({ x: cx, clear }) => cx > titleX - clear && cx < titleX + titleWidth + clear);
  if (blocked.length) {
    // move the title left of the cable, widening both sides so the insets stay even
    const extra = Math.max(0, TITLE_LEFT + titleWidth - (Math.min(...incoming.map(({ x: cx, clear }) => cx - clear)) - left));
    left -= extra;
    w += 2 * extra;
    titleX = left + TITLE_LEFT;
  }
  const titleAt = (pad: number): Box => ({ x: titleX, y: content.y - pad + titleInset, w: titleWidth, h: lines.length * line });
  const grown = (b: Box): Box => ({ x: b.x - titleInset, y: b.y - titleInset, w: b.w + 2 * titleInset, h: b.h + 2 * titleInset });
  // the same padding top and bottom, so the gaps around a nested container match
  const band = children.some(c => touches(grown(titleAt(wallToChild)), c)) || lines.length > 1 ? titleBand + (lines.length - 1) * line : wallToChild;
  // text under text needs more air than an object does
  const { gap } = tokens.space.note;
  const title = titleAt(band);
  const pad = Math.max(band, ...remarks.filter(n => n.x < title.x + title.w + gap && n.x + n.w > title.x - gap).map(n => titleInset + title.h + gap - (n.y - content.y)));
  const titleBox = titleAt(pad);
  return {
    id: g.id,
    members: g.members,
    box: { x: left, y: content.y - pad, w, h: content.h + 2 * pad },
    titleBox,
    titles: lines.map((t, i) => ({ text: t, face: 'sans600' as const, size, x: titleX + titleWidth / 2, y: titleBox.y + 15 + i * line, fill: p.sub })),
    depth: 0,
    container: g.container ?? 'well',
    ...(g.role ? { role: g.role } : {}),
  };
}
