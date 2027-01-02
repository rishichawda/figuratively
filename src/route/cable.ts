import tokens from '../theme/tokens.json' with { type: 'json' };
import { EPSILON, LabelError, SpacingError } from '../layout/spacing.ts';
import type { Layout, PlacedGroup } from '../layout/layout.ts';
import { textBox, type Box, type TextRun } from '../objects/index.ts';
import { textWidth } from '../text/measure.ts';
import { checkText } from '../objects/shared.ts';
import { attach, endOf, ENDS, isLevel, target, turnEnds, type Point, type Side } from './ports.ts';
import { arrow, endBox, isArrow, leg, lineOf, pairOffset, reach, type Arrow, type Shape } from './arrow.ts';
import type { EdgeSpec } from '../spec/types.ts';
import { fmt } from '../render/xml.ts';

/** A drawn connection. `end` holds the plug, or the head of an arrow. */
export interface Cable { id: string; label: string; d: string; from: Point; to: Point; fromSide: Side; toSide: Side; end: Box; samples: Point[]; arrow?: Arrow; tag?: { box: Box; run: Omit<TextRun, 'fill'> } }

const SAMPLES = 50;

const centre = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** How far along its side each edge end sits, by end: `parted` first, `even` for a line that would hit something there. */
interface Spread { parted: Map<string, number>; even: Map<string, number> }

const endKey = (i: number, into: boolean) => `${i}:${into ? 'to' : 'from'}`;

/** Where each edge end sits on its side: the middle for objects (apart for opposite pairs), spread out along a container wall. Edges in `round` leave by another side. */
function fractions(edges: EdgeSpec[], l: Layout, round: Set<EdgeSpec>): Spread {
  const walls = new Map<string, { key: string; order: number }[]>();
  for (const [i, e] of edges.entries()) {
    if (e.turn || round.has(e)) continue;
    const { fromSide, toSide } = attach(l, e.from, e.to);
    for (const [end, other, side, key] of [[e.from, e.to, fromSide, endKey(i, false)], [e.to, e.from, toSide, endKey(i, true)]] as const) {
      if (!l.groups.has(end)) continue;
      const at = centre(target(l, other));
      const wall = `${end}:${side}`;
      walls.set(wall, [...(walls.get(wall) ?? []), { key, order: isLevel(side) ? at.y : at.x }]);
    }
  }
  const out = new Map<string, number>();
  for (const ends of walls.values())
    ends.sort((a, b) => a.order - b.order).forEach((end, i) => out.set(end.key, (i + 1) / (ends.length + 1)));
  for (const [i, e] of edges.entries()) {
    if (e.turn || round.has(e) || !edges.some(o => o.from === e.to && o.to === e.from && !round.has(o))) continue;
    const { a, b, fromSide } = attach(l, e.from, e.to);
    const [long, wide] = [a, b].map(box => (isLevel(fromSide) ? box.h : box.w)) as [number, number];
    // as far from the middle at both ends, so that the line is straight between objects of different size
    const off = pairOffset(e, long, wide);
    for (const [end, key, size] of [[e.from, endKey(i, false), long], [e.to, endKey(i, true), wide]] as const)
      if (!l.groups.has(end)) out.set(key, 0.5 + off / size);
  }
  return { even: out, parted: partWays(edges, l, round, out) };
}

/** What may share a point on a side of an object: lines that start there, or heads that look alike. */
type Kind = 'start' | NonNullable<EdgeSpec['line']>;

const kindOf = (edge: EdgeSpec, into: boolean): Kind => (into ? lineOf(edge) : 'start');

/** One end of an edge on a side of an object; `at` is where the middle of the other object is along that side. */
interface End { i: number; into: boolean; id: string; other: string; side: Side; at: number }

/** Where a line ends on a side of an object and another starts, or ends with another head, one would cover the other: the kinds spread out along the side. */
function partWays(edges: EdgeSpec[], l: Layout, round: Set<EdgeSpec>, even: Map<string, number>): Map<string, number> {
  const out = new Map(even);
  const sides = new Map<string, End[]>();
  for (const [i, e] of edges.entries()) {
    if (round.has(e)) continue;
    const { fromSide, toSide } = e.turn ? turnEnds(l, e.from, e.to, e.turn) : attach(l, e.from, e.to);
    for (const [id, other, side, into] of [[e.from, e.to, fromSide, false], [e.to, e.from, toSide, true]] as const) {
      if (l.groups.has(id)) continue;
      const far = centre(target(l, other));
      sides.set(`${id}:${side}`, [...(sides.get(`${id}:${side}`) ?? []), { i, into, id, other, side, at: isLevel(side) ? far.y : far.x }]);
    }
  }
  const mean = (ends: End[]) => ends.reduce((sum, end) => sum + end.at, 0) / ends.length;
  for (const all of sides.values()) {
    const ends = all.filter(end => !out.has(endKey(end.i, end.into)));
    const byKind = new Map<Kind, End[]>();
    for (const end of ends) {
      const kind = kindOf(edges[end.i]!, end.into);
      byKind.set(kind, [...(byKind.get(kind) ?? []), end]);
    }
    if (byKind.size < 2) continue;
    const kinds = [...byKind.values()].sort((a, b) => mean(a) - mean(b) || Number(b[0]!.into) - Number(a[0]!.into));
    for (const [nth, alike] of kinds.entries()) for (const { i, into, id, other, side, at } of alike) {
      const part = (nth + 1) / (kinds.length + 1);
      out.set(endKey(i, into), part);
      const [near, far] = [target(l, id), target(l, other)];
      const [middle, size, reached] = isLevel(side) ? [centre(near).y, near.h, far.h] : [centre(near).x, near.w, far.w];
      // a line that runs level or upright stays so: its other end moves along
      if (!edges[i]!.turn && !l.groups.has(other) && !out.has(endKey(i, !into)) && Math.abs(at - middle) < EPSILON)
        out.set(endKey(i, !into), Math.min(ENDS[1], Math.max(ENDS[0], 0.5 + ((part - 0.5) * size) / reached)));
    }
  }
  return out;
}

/** Ids of a node or group and everything inside it. */
const within = (l: Layout, id: string): string[] => [id, ...(l.groups.get(id)?.members.flatMap(m => within(l, m)) ?? [])];

const bezier = (p: number[], t: number): number => {
  const u = 1 - t;
  return u * u * u * p[0]! + 3 * u * u * t * p[1]! + 3 * u * t * t * p[2]! + t * t * t * p[3]!;
};

interface Path { from: Point; to: Point; fromSide: Side; toSide: Side; d: string; samples: Point[]; end: Box; arrow?: Arrow }

/** A cable from edge to edge with its plug, or an arrow that stops short of both. */
function ended(edge: EdgeSpec, from: Point, to: Point, fromSide: Side, toSide: Side, shape: Shape): Path {
  const ends = { from, to, fromSide, toSide };
  const { length, width } = tokens.plug;
  return isArrow(edge) ? { ...ends, ...arrow(edge, from, to, fromSide, toSide, shape) } : { ...ends, ...shape(from, to), end: endBox(to, toSide, length, width) };
}

const point = (p: Point) => `${fmt(p.x)} ${fmt(p.y)}`;

const cubic = (from: Point, c1: Point, c2: Point, to: Point) => ({
  d: `M${point(from)}C${point(c1)} ${point(c2)} ${point(to)}`,
  samples: Array.from({ length: SAMPLES + 1 }, (_, step) => ({
    x: bezier([from.x, c1.x, c2.x, to.x], step / SAMPLES),
    y: bezier([from.y, c1.y, c2.y, to.y], step / SAMPLES),
  })),
});

/** A single bend between two facing sides. */
const bend = (level: boolean): Shape => (from, to) => {
  const mid = level ? (from.x + to.x) / 2 : (from.y + to.y) / 2;
  return cubic(from, level ? { x: mid, y: from.y } : { x: from.x, y: mid }, level ? { x: mid, y: to.y } : { x: to.x, y: mid }, to);
};

/** One quarter curve: both control points pull towards the corner. */
const corner = (across: boolean): Shape => (from, to) => {
  const at = across ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
  const pull = (p: Point) => ({ x: p.x + (at.x - p.x) * 0.7, y: p.y + (at.y - p.y) * 0.7 });
  return cubic(from, pull(from), pull(to), to);
};

/** An end of a lane: what is there, how far from the middle of the side, and whether the lane goes up from there. */
interface LaneEnd { id: string; kind: Kind; aside: number; up: boolean }

/** A lane already taken: its side, its distance out, the stretch it covers and its two ends. */
interface Lane { side: 'left' | 'right'; x: number; top: number; bottom: number; ends: LaneEnd[] }

/** How far something at the end of a lane reaches to both sides. */
const HALF: Record<Kind, number> = { start: tokens.stroke.cable / 2, cable: tokens.plug.width / 2, arrow: tokens.arrow.half, dashed: tokens.arrow.half };

/** Where on its side a lane ends: in the middle, or beside the lanes of another kind, so that no head covers the start of a line or another head. */
function laneEnd(id: string, kind: Kind, up: boolean, side: Lane['side'], taken: Lane[]): LaneEnd {
  const there = taken.filter(t => t.side === side).flatMap(t => t.ends).filter(end => end.id === id);
  const alike = there.find(end => end.kind === kind);
  if (alike || !there.length) return { id, kind, aside: alike?.aside ?? 0, up };
  const beyond = (way: 1 | -1) => {
    const outer = there.reduce((a, b) => ((b.aside - a.aside) * way > 0 ? b : a));
    return outer.aside + way * (HALF[outer.kind] + HALF[kind] + tokens.edgeLabel.clear);
  };
  // first where the other lane does not turn to, so that the two do not cross; then on whichever side is nearer to the middle
  const [down, upward] = [beyond(1), beyond(-1)];
  const below = there.length > 1 && down !== -upward ? down < -upward : there[0]!.up;
  return { id, kind, aside: below ? down : upward, up };
}

/** Out of one side, along a lane beside everything on the way, and back into the same side. */
function lane(l: Layout, edge: EdgeSpec, side: 'left' | 'right', taken: Lane[]): { path: Path; taking: Lane } {
  const [a, b] = [target(l, edge.from), target(l, edge.to)];
  const up = centre(b).y < centre(a).y;
  const ends = [laneEnd(edge.from, kindOf(edge, false), up, side, taken), laneEnd(edge.to, kindOf(edge, true), !up, side, taken)] as const;
  const [from, to] = [endOf(l, edge.from, side, 0.5 + ends[0].aside / a.h), endOf(l, edge.to, side, 0.5 + ends[1].aside / b.h, true)];
  const [top, bottom] = [Math.min(from.y, to.y), Math.max(from.y, to.y)];
  const holds = (group: string, id: string) => within(l, group).includes(id);
  const passed = [
    ...[...l.nodes.values()].map(n => n.box),
    // a group around neither end has to be gone around, not through
    ...[...l.groups.values()].filter(g => ![edge.from, edge.to].some(end => g.id === end || holds(g.id, end))).map(g => g.box),
  ].filter(box => box.y < bottom && box.y + box.h > top);
  const out = side === 'right' ? 1 : -1;
  // a head needs a straight stretch between the bend and its target
  const arriving = tokens.space.lane + (isArrow(edge) ? reach : 0);
  let x = side === 'right'
    ? Math.max(from.x + tokens.space.lane, to.x + arriving, ...passed.map(n => n.x + n.w + tokens.space.lane))
    : Math.min(from.x - tokens.space.lane, to.x - arriving, ...passed.map(n => n.x - tokens.space.lane));
  // two cables in one lane would read as one, so the next one goes further out
  const step = tokens.stroke.cable + tokens.space.lane / 2;
  const clash = (other: Lane) => other.side === side && other.top < bottom && top < other.bottom && (x - other.x) * out < step - EPSILON;
  for (let other = taken.find(clash); other; other = taken.find(clash)) x = other.x + out * step;
  const down = to.y > from.y ? 1 : -1;
  // an arrow sets off closer to the lane, so its first bend is tighter
  const round = (p: Point) => Math.min(tokens.space.lane, Math.abs(x - p.x));
  const along = (p: Point, q: Point) => Array.from({ length: SAMPLES + 1 }, (_, i) => ({ x: p.x + ((q.x - p.x) * i) / SAMPLES, y: p.y + ((q.y - p.y) * i) / SAMPLES }));
  const path = ended(edge, from, to, side, side, (p, q) => ({
    d: `M${point(p)}H${fmt(x - out * round(p))}Q${fmt(x)} ${fmt(p.y)} ${fmt(x)} ${fmt(p.y + down * round(p))}`
      + `V${fmt(q.y - down * round(q))}Q${fmt(x)} ${fmt(q.y)} ${fmt(x - out * round(q))} ${fmt(q.y)}H${fmt(q.x)}`,
    samples: [...along(p, { x, y: p.y }), ...along({ x, y: p.y }, { x, y: q.y }), ...along({ x, y: q.y }, q)],
  }));
  return { path, taking: { side, x, top, bottom, ends: [...ends] } };
}

/** Whether a head or plug is on a title, or closer beside it than the eye can part. */
const covers = (end: Box, title: Box): boolean =>
  end.x < title.x + title.w + tokens.space.titleToHead && title.x < end.x + end.w + tokens.space.titleToHead && end.y < title.y + title.h && title.y < end.y + end.h;

/** What a path would run into, if anything. */
function obstacle(l: Layout, edge: EdgeSpec, path: Path): string | undefined {
  const half = tokens.stroke.cable / 2;
  const crosses = (n: Box) => path.samples.some(p => p.x > n.x - half && p.x < n.x + n.w + half && p.y > n.y - half && p.y < n.y + n.h + half);
  if (path.samples.some(p => p.x < half || (l.width > 0 && p.x > l.width - half))) return 'would leave the canvas';
  const ends = new Set([...within(l, edge.from), ...within(l, edge.to)]);
  for (const node of l.nodes.values()) {
    if (!ends.has(node.id)) {
      if (crosses(node.box)) return `would run through "${node.id}"; move one of them in the layout`;
    } else if (node.labels.some(label => crosses(textBox(label)))) {
      return `would cross the label of "${node.id}"; shorten it or move one of them in the layout`;
    }
    if (l.notes.some(n => n.node === node.id && crosses(n.box))) return `would cross the note on "${node.id}"; move one of them in the layout`;
  }
  for (const group of l.groups.values()) {
    if (crosses(group.titleBox) || covers(path.end, group.titleBox)) return `would cross the title of "${group.id}"; shorten it or move one of them in the layout`;
    if (!ends.has(group.id) && !within(l, group.id).some(id => id === edge.from || id === edge.to) && crosses(group.box))
      return `would cross the container "${group.id}"; move one of them in the layout`;
  }
  return undefined;
}

/** The single bend between two ends, or the quarter curve round a corner; none when there is no room for it. */
function between(l: Layout, edge: EdgeSpec, i: number, turn: EdgeSpec['turn'], at: Map<string, number>): Path | undefined {
  const path = ({ fromSide, toSide }: ReturnType<typeof attach>, shape: Shape) =>
    ended(edge, endOf(l, edge.from, fromSide, at.get(endKey(i, false))), endOf(l, edge.to, toSide, at.get(endKey(i, true)), true), fromSide, toSide, shape);
  if (turn) {
    const ends = turnEnds(l, edge.from, edge.to, turn);
    return Math.min(ends.x, ends.y) < leg(edge, tokens.space.minCableRun) - EPSILON ? undefined : path(ends, corner(turn === 'across-down'));
  }
  const ends = attach(l, edge.from, edge.to);
  const [first, second] = ends.fromSide === 'right' || ends.fromSide === 'bottom' ? [ends.a, ends.b] : [ends.b, ends.a];
  const level = isLevel(ends.fromSide);
  const run = level ? second.x - first.x - first.w : second.y - first.y - first.h;
  return run < tokens.space.minCableRun - EPSILON ? undefined : path(ends, bend(level));
}

/** One way to draw an edge, and what it would run into; none when there is no room for it. */
function attempt(l: Layout, edge: EdgeSpec, i: number, turn: EdgeSpec['turn'], { parted, even }: Spread): { path: Path; problem?: string } | undefined {
  const path = between(l, edge, i, turn, parted);
  const problem = path && obstacle(l, edge, path);
  if (!path || !problem) return path && { path };
  const middle = between(l, edge, i, turn, even)!;
  return obstacle(l, edge, middle) ? { path, problem } : { path: middle };
}

export interface Way { turn?: EdgeSpec['turn']; samples: Point[]; from: Point; to: Point }

/** For each edge, every way to draw it that hits nothing: straight, and round either corner. None means it is blocked. */
export function ways(edges: EdgeSpec[], l: Layout): Way[][] {
  const straight = edges.map(({ turn: _turn, ...e }): EdgeSpec => e);
  const spread = fractions(straight, l, new Set());
  // a corner sets off from another side, where the places of the straight lines say nothing
  const middle: Spread = { parted: new Map(), even: new Map() };
  return straight.map((edge, i) => ([undefined, 'across-down', 'down-across'] as const).flatMap(turn => {
    const drawn = attempt(l, edge, i, turn, turn ? middle : spread);
    if (!drawn || drawn.problem) return [];
    const { samples, from, to } = drawn.path;
    return [{ ...(turn ? { turn } : {}), samples, from, to }];
  }));
}

export function route(edges: EdgeSpec[], l: Layout, around = false): Cable[] {
  const round = new Set<EdgeSpec>();
  let spread = fractions(edges, l, round);
  // an edge that goes round frees its place on the wall, which moves the ones that stay
  for (let before = -1; around && before < round.size; spread = fractions(edges, l, round)) {
    before = round.size;
    const blocked = edges.filter((e, i) => !e.turn && !round.has(e) && attempt(l, e, i, undefined, spread)?.problem);
    blocked.forEach(e => round.add(e));
  }

  const taken: Lane[] = [];
  // short spans first, so that they get the inner lanes
  const span = ({ from, to }: EdgeSpec) => Math.abs(target(l, to).y - target(l, from).y);
  const routed = new Map<EdgeSpec, Cable>();
  const one = (edge: EdgeSpec, i: number): Cable => {
    const name = `edge ${edge.from}->${edge.to}`;
    const cable = (path: Path): Cable => ({ id: `edge-${edge.from}.${edge.to}`, label: edge.label, ...path });
    const drawn = attempt(l, edge, i, edge.turn, spread);
    if (!drawn) throw new SpacingError(`${name}: ${edge.turn ? 'a corner cable needs its ends in different rows and columns' : 'no room for a cable between them'}`, edge);
    let { path: chosen, problem } = drawn;
    if (edge.turn) {
      if (problem) throw new SpacingError(`${name} ${problem}`, edge);
      return cable(chosen);
    }
    let lanes = false;
    // two that meet at one object would share a port on the same side
    const meeting = (side: Side) => [...routed].filter(([e, c]) => c.fromSide === side && c.toSide === side
      && [e.from, e.to].some(id => id === edge.from || id === edge.to)).length;
    for (const side of around && problem ? (['right', 'left'] as const).toSorted((p, q) => meeting(p) - meeting(q)) : []) {
      lanes = true;
      const { path, taking } = lane(l, edge, side, taken);
      if (obstacle(l, edge, path)) continue;
      [chosen, problem] = [path, undefined];
      taken.push(taking);
      break;
    }
    if (problem) throw new SpacingError(`${name} ${problem}${lanes ? ', and neither side has a free lane' : ''}`, edge);

    return cable(chosen);
  };
  for (const [edge, i] of edges.map((e, i) => [e, i] as const).sort((a, b) => span(a[0]) - span(b[0])))
    routed.set(edge, one(edge, i));
  const cables = edges.map(e => routed.get(e)!);
  // last, when every cable a label could land on is known
  const paths = new Map(edges.some(e => e.show) ? cables.map(c => [c, stretches(dense(c.samples))]) : []);
  edges.forEach((edge, i) => { if (edge.show) cables[i]!.tag = tag(l, edge, cables[i]!, paths); });
  return cables;
}

/** The point a fraction of the way along a path. */
function along(samples: Point[], fraction: number): Point {
  const lengths = samples.slice(1).map((p, i) => Math.hypot(p.x - samples[i]!.x, p.y - samples[i]!.y));
  let left = lengths.reduce((a, b) => a + b, 0) * fraction;
  const at = lengths.findIndex(length => (left -= length) <= 0);
  const [p, q] = [samples[at]!, samples[at + 1]!];
  const back = lengths[at] ? -left / lengths[at]! : 0;
  return { x: q.x - (q.x - p.x) * back, y: q.y - (q.y - p.y) * back };
}

/** Where a label may sit along its cable, the middle first. */
const SPOTS = Array.from({ length: 25 }, (_, i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.025);

/** Samples close enough together that nothing fits between two of them. */
const dense = (samples: Point[]): Point[] => samples.slice(1).flatMap((q, i) => {
  const p = samples[i]!;
  const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2));
  return Array.from({ length: steps + 1 }, (_, k) => ({ x: p.x + ((q.x - p.x) * k) / steps, y: p.y + ((q.y - p.y) * k) / steps }));
});

/** A stretch of a path and the box around it, so that a label far away is told apart at once. */
interface Stretch { box: Box; points: Point[] }

const STRETCH = 32;

const stretches = (points: Point[]): Stretch[] => Array.from({ length: Math.ceil(points.length / STRETCH) }, (_, i) => {
  const part = points.slice(i * STRETCH, (i + 1) * STRETCH);
  const [xs, ys] = [part.map(p => p.x), part.map(p => p.y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { points: part, box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y } };
});

/** A label beside the middle of its cable: right or left of an upright stretch, above or below a level one. `paths` holds every cable in dense samples. */
function tag(l: Layout, edge: EdgeSpec, cable: Cable, paths: Map<Cable, Stretch[]>): NonNullable<Cable['tag']> {
  const { size } = tokens.type.sub;
  const { clear, air } = tokens.edgeLabel;
  const shown = checkText(`edge ${edge.from}->${edge.to}`, edge.label, 'sans500');
  const width = textWidth(shown, 'sans500', size);
  const near = (b: Box, box: Box, across: number, up = across) => b.x < box.x + box.w + across && b.x + b.w > box.x - across && b.y < box.y + box.h + up && b.y + b.h > box.y - up;
  // straight from the line to the label, so that a slanting line is as far away as it looks
  const beside = (s: Stretch, box: Box, by: number) => near(s.box, box, by)
    && s.points.some(p => Math.hypot(Math.max(box.x - p.x, p.x - box.x - box.w, 0), Math.max(box.y - p.y, p.y - box.y - box.h, 0)) < by);
  // far enough from the middle of the cable to clear its plug or head as well
  const aside = (isLevel(cable.toSide) ? cable.end.h : cable.end.w) / 2 + clear;
  const path = paths.get(cable)!.flatMap(s => s.points);
  const places = SPOTS.flatMap(fraction => {
    const mid = along(cable.samples, fraction);
    const away = path.map(p => Math.hypot(p.x - mid.x, p.y - mid.y));
    const at = away.indexOf(Math.min(...away));
    const [before, after] = [path[Math.max(0, at - 1)]!, path[Math.min(path.length - 1, at + 1)]!];
    return Math.abs(after.y - before.y) > Math.abs(after.x - before.x)
      ? [{ x: mid.x + aside, y: mid.y - size / 2 }, { x: mid.x - aside - width, y: mid.y - size / 2 }]
      : [{ x: mid.x - width / 2, y: mid.y - aside - size }, { x: mid.x - width / 2, y: mid.y + aside }];
  }).map(p => ({ ...p, w: width, h: size }));
  const texts = [...[...l.nodes.values()].flatMap(n => n.labels.map(textBox)), ...[...l.groups.values()].map(g => g.titleBox)];
  const open = (box: Box, except: PlacedGroup[] = []) => !(
    box.y < clear || (l.width > 0 && box.y + box.h > l.height - clear)
    || [...l.nodes.values()].some(n => near(n.art, box, clear))
    // on one line with other text, the two would be read as one phrase
    || texts.some(t => near(t, box, air, clear))
    || [...l.groups.values()].some(g => !except.includes(g) &&
      // all inside or all outside, never across the wall
      near(g.box, box, clear) && !(box.x >= g.box.x + clear && box.x + box.w <= g.box.x + g.box.w - clear && box.y >= g.box.y + clear && box.y + box.h <= g.box.y + g.box.h - clear))
    || l.notes.some(n => near(n.box, box, clear))
    || [...paths].some(([other, parts]) => near(other.end, box, other.arrow ? clear : 1) || parts.some(s => beside(s, box, other === cable ? tokens.stroke.cable / 2 + clear : aside)) || (other.tag && near(other.tag.box, box, clear))));
  /** How far a label hangs over the side of the canvas. */
  const outside = (box: Box) => Math.max(0, clear - box.x, l.width > 0 ? box.x + box.w - (l.width - clear) : 0);
  const walls = (): LabelError['walls'] => {
    const around = [...l.groups.values()].sort((a, b) => a.box.w - b.box.w)
      .filter(({ box }) => path.every(p => p.x > box.x && p.x < box.x + box.w && p.y > box.y && p.y < box.y + box.h));
    const [group] = around;
    if (!group) return undefined;
    const { x, y, w, h } = group.box;
    const by = places.filter(b => b.y >= y + clear && b.y + b.h <= y + h - clear && open(b, around)).map(b => Math.max(x + clear - b.x, b.x + b.w - (x + w - clear)));
    return by.length && Math.min(...by) > EPSILON ? { group: group.id, by: Math.min(...by) } : undefined;
  };
  const clearOfAll = places.filter(box => open(box));
  const inside = clearOfAll.filter(box => outside(box) <= EPSILON);
  // text too close by would claim the label as its own
  const free = inside.find(box => !texts.some(t => near(t, box, air))) ?? inside[0];
  if (!free) throw new LabelError(edge, clearOfAll.length ? Math.min(...clearOfAll.map(outside)) : undefined, walls());
  return { box: free, run: { text: shown, face: 'sans500', size, x: free.x + width / 2, y: free.y + size * 0.8 } };
}
