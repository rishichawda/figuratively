import { violations } from '../layout/spacing.ts';
import type { Box } from '../objects/index.ts';
import { attach, target } from '../route/ports.ts';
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
export function geometry({ spec, layout, cables }: Figure): Finding[] {
  const found: Finding[] = [];
  const add = (ids: string[], message: string) => found.push({ gate: 'geometry', ids, message });
  const nodes = [...layout.nodes.values()];
  for (const { id, box } of [...nodes, ...layout.groups.values()])
    if (box.x < 0 || box.y < 0 || box.x + box.w > layout.width || box.y + box.h > layout.height)
      add([id], `"${id}" reaches outside the canvas`);
  for (const [i, a] of nodes.entries())
    for (const b of nodes.slice(i + 1))
      if (overlaps(a.box, b.box)) add([a.id, b.id], `"${a.id}" and "${b.id}" overlap`);
  spec.edges.forEach((edge, i) => {
    const cable = cables[i]!;
    const lane = cable.fromSide === cable.toSide;
    // a corner cable has its ends computed for it
    if (edge.turn) return;
    const { a, b } = lane ? { a: target(layout, edge.from), b: target(layout, edge.to) } : attach(layout, edge.from, edge.to);
    if (!onEdge(cable.from, a) || !onEdge(cable.to, b)) add([cable.id], `${cable.id} does not end on "${edge.from}" and "${edge.to}"`);
  });
  return found;
}

/** Every minimum distance, measured on the computed boxes. */
export function spacing({ spec, layout }: Figure): Finding[] {
  const found = violations(layout, spec.edges).map(v => ({
    gate: 'spacing' as const, ids: [v.a, v.b], message: `"${v.a}" and "${v.b}" are ${Math.round(v.actual)} px apart; ${v.required} px is the minimum`,
  }));
  // opposite insets match
  for (const group of layout.groups.values()) {
    const boxes = group.members.map(m => (layout.nodes.get(m) ?? layout.groups.get(m))!.box);
    const above = Math.min(...boxes.map(b => b.y)) - group.box.y;
    const below = group.box.y + group.box.h - Math.max(...boxes.map(b => b.y + b.h));
    if (Math.abs(above - below) > TOLERANCE)
      found.push({ gate: 'spacing', ids: [group.id], message: `"${group.id}" has ${Math.round(above)} px above its members and ${Math.round(below)} px below` });
  }
  return found;
}
