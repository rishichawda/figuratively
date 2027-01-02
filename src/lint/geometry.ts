import { violations } from '../layout/spacing.ts';
import tokens from '../theme/tokens.json' with { type: 'json' };
import { textBox } from '../objects/index.ts';
import type { Box } from '../objects/index.ts';
import { endOf, isLevel, target, type Point, type Side } from '../route/ports.ts';
import { lineOf } from '../route/arrow.ts';
import type { Figure, Finding } from './lint.ts';

/** A cable ends on its target's edge; vertical cables stop a label gap below a node. */
const TOLERANCE = 0.5;

const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const onEdge = (p: { x: number; y: number }, b: Box): boolean => {
  const within = p.x >= b.x - TOLERANCE && p.x <= b.x + b.w + TOLERANCE && p.y >= b.y - TOLERANCE && p.y <= b.y + b.h + TOLERANCE;
  const edge = Math.min(Math.abs(p.x - b.x), Math.abs(p.x - b.x - b.w), Math.abs(p.y - b.y), Math.abs(p.y - b.y - b.h));
  return within && edge <= TOLERANCE;
};

/** Containment, collisions and cable ends. */
export function geometry({ spec, layout, cables, margin }: Figure): Finding[] {
  const found: Finding[] = [];
  const add = (ids: string[], message: string) => found.push({ gate: 'geometry', ids, message });
  const nodes = [...layout.nodes.values()];
  for (const { id, box } of [...nodes, ...layout.groups.values()])
    if (box.x < 0 || box.y < 0 || box.x + box.w > layout.width || box.y + box.h > layout.height)
      add([id], `"${id}" reaches outside the canvas`);
    else if (Math.min(box.x, box.y, layout.width - box.x - box.w, layout.height - box.y - box.h) < margin - TOLERANCE)
      add([id], `"${id}" is inside the ${margin} px canvas margin`);
  for (const { id, box, art, labels } of nodes) {
    const boxes = labels.map(textBox);
    const stray = boxes.some((label, i) => overlaps(label, art) || boxes.slice(i + 1).some(other => overlaps(label, other))
      || label.x < box.x - TOLERANCE || label.x + label.w > box.x + box.w + TOLERANCE);
    if (stray) add([id], `a label of "${id}" collides or leaves its box`);
  }
  for (const [i, a] of nodes.entries())
    for (const b of nodes.slice(i + 1))
      if (overlaps(a.box, b.box)) add([a.id, b.id], `"${a.id}" and "${b.id}" overlap`);
  const { radius } = tokens.space.note;
  const { clear } = tokens.edgeLabel;
  const texts = [...nodes.flatMap(n => n.labels.map(textBox)), ...[...layout.groups.values()].map(g => g.titleBox)];
  for (const m of layout.markers) {
    const disc = { x: m.x - radius, y: m.y - radius, w: 2 * radius, h: 2 * radius };
    if (Math.min(disc.x, disc.y, layout.width - disc.x - disc.w, layout.height - disc.y - disc.h) < clear - TOLERANCE)
      add([m.node], `the number ${m.number} on "${m.node}" reaches the edge of the canvas`);
    if (texts.some(t => overlaps(disc, t))) add([m.node], `the number ${m.number} on "${m.node}" covers other text`);
  }
  for (const { id, arrow, to, end } of cables) {
    if (arrow && Math.abs(Math.hypot(to.x - arrow.tip.x, to.y - arrow.tip.y) - tokens.arrow.gap) > TOLERANCE) add([id], `the head of ${id} is off its target`);
    if (!arrow && !onEdge(to, end)) add([id], `the plug of ${id} is off its cable end`);
  }
  // heads that look alike may share a point: several lines then run into one head
  for (const [i, a] of cables.entries())
    for (const [j, b] of cables.entries())
      if (i < j && lineOf(spec.edges[i]!) !== lineOf(spec.edges[j]!) && overlaps(a.end, b.end))
        add([a.id, b.id], `${a.id} and ${b.id} end at the same point with different heads, so one hides the other; move an object in the layout or set "turn" on one of them`);
  /** Whether a cable's end is where the drawing of its object begins at that place along the side. */
  const reaches = (p: Point, id: string, side: Side, into: boolean): boolean => {
    const { x, y, w, h } = target(layout, id);
    const fraction = isLevel(side) ? (p.y - y) / h : (p.x - x) / w;
    if (fraction < 0 || fraction > 1) return false;
    const end = endOf(layout, id, side, fraction, into);
    return Math.hypot(end.x - p.x, end.y - p.y) <= TOLERANCE;
  };
  spec.edges.forEach((edge, i) => {
    const { id, from, to, fromSide, toSide } = cables[i]!;
    if (!reaches(from, edge.from, fromSide, false) || !reaches(to, edge.to, toSide, true)) add([id], `${id} does not end on "${edge.from}" and "${edge.to}"`);
  });
  return found;
}

/** Every minimum distance, measured on the computed boxes. */
export function spacing({ spec, layout }: Figure): Finding[] {
  const found = violations(layout, spec.edges).map(v => ({
    gate: 'spacing' as const, ids: [v.a, v.b], message: `"${v.a}" and "${v.b}" are ${Math.round(v.actual)} px apart; ${v.required} px is the minimum`,
  }));
  const { titleInset, labelGap } = tokens.space;
  for (const group of layout.groups.values()) {
    const t = group.titleBox;
    const clear = { x: t.x - labelGap, y: t.y - labelGap, w: t.w + 2 * labelGap, h: t.h + 2 * labelGap };
    const inside = t.x - group.box.x >= titleInset - TOLERANCE && group.box.x + group.box.w - t.x - t.w >= titleInset - TOLERANCE
      && Math.abs(t.y - group.box.y - titleInset) <= TOLERANCE;
    const crowded = group.members.some(m => overlaps(clear, (layout.nodes.get(m) ?? layout.groups.get(m))!.box));
    if (!inside || crowded)
      found.push({ gate: 'spacing', ids: [group.id], message: `the title of "${group.id}" is too close to the edge of the group or to an object in it` });
    // opposite insets match
    const boxes = group.members.map(m => (layout.nodes.get(m) ?? layout.groups.get(m))!.box);
    const { x, y, w, h } = group.box;
    const insets = [
      [Math.min(...boxes.map(b => b.y)) - y, 'above', y + h - Math.max(...boxes.map(b => b.y + b.h)), 'below'],
      [Math.min(...boxes.map(b => b.x)) - x, 'left of', x + w - Math.max(...boxes.map(b => b.x + b.w)), 'right'],
    ] as const;
    for (const [one, here, other, there] of insets)
      if (Math.abs(one - other) > TOLERANCE)
        found.push({ gate: 'spacing', ids: [group.id], message: `"${group.id}" has ${Math.round(one)} px ${here} its members and ${Math.round(other)} px ${there}` });
  }
  return found;
}
