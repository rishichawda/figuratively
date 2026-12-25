import { fills } from '../motion/fills.ts';
import tokens from '../theme/tokens.json' with { type: 'json' };
import { contrast, softEdge } from '../theme/color.ts';
import { roleOf, shapesOf, slotsOf } from '../objects/index.ts';
import { underObject } from '../objects/shared.ts';
import { isArrow, restingColour } from '../route/arrow.ts';
import type { Role } from '../spec/types.ts';
import type { Palette } from '../theme/theme.ts';
import type { Figure, Finding } from './lint.ts';

export interface Pair { id: string; fg: string; bg: string; floor: number }

const fill = (p: Palette, role = 'default'): string => (p.groupFill as Record<string, string>)[role] ?? p.groupFill.default;

/** The colour behind a node or group: the nearest container that paints a surface, else the page. */
function behind(figure: Figure, id: string): string {
  const { layout, palette } = figure;
  const parent = [...layout.groups.values()].find(g => g.members.includes(id));
  if (!parent) return palette.page;
  return parent.container === 'brackets' ? behind(figure, parent.id) : fill(palette, parent.role);
}

const groupEdge = (p: Palette, role?: Role): string => softEdge(role ? p.roles[role][1]! : p.neutralHue, p.zone, p.edgeFloor);

/** Every foreground and ground the figure puts together, with the contrast it needs. */
export function contrastPairs(figure: Figure): Pair[] {
  const { spec, layout, palette } = figure;
  const { text, mark, flow } = tokens.lint;
  const groups = [...layout.groups.values()];
  // brackets paint nothing
  const grounds = new Set([palette.page, ...groups.filter(g => g.container !== 'brackets').map(g => fill(palette, g.role))]);
  const filled = fills(spec, layout, palette);
  const moving = spec.edges.flatMap(e => {
    const id = `edge-${e.from}.${e.to}`;
    return filled.has(id) ? [{ id: `${id}.fill`, fg: filled.get(id)!, resting: restingColour(e, palette) }] : [];
  });
  const marks = [
    ...(spec.edges.some(e => !isArrow(e)) ? [{ id: 'cable', fg: palette.cable }] : []),
    ...(spec.edges.some(isArrow) ? [{ id: 'arrow', fg: palette.sub }] : []),
    ...moving.map(({ id, fg }) => ({ id, fg })),
  ];
  const outlines = [
    ...spec.nodes.flatMap(node => [...shapesOf(node, palette).matchAll(/ stroke="(#[0-9A-Fa-f]{6})"/g)]
      .map(m => ({ id: `outline-${roleOf(node)}`, fg: m[1]!, bg: behind(figure, node.id), floor: mark }))),
    // a well or a flat tint without a role draws no edge
    ...groups.filter(g => g.container === 'platform' || g.container === 'brackets' || (g.container === 'well' && g.role))
      .map(g => ({ id: `outline-group-${g.id}`, fg: groupEdge(palette, g.role), bg: behind(figure, g.id), floor: mark })),
  ];
  return [
    // a label may lie on the page or on any surface
    ...figure.cables.filter(c => c.tag).flatMap(c => [...grounds].map(bg => ({ id: `${c.id}.text`, fg: palette.ink, bg, floor: text }))),
    ...spec.nodes.flatMap(node => {
      const ground = behind(figure, node.id);
      return [
        ...layout.nodes.get(node.id)!.labels.map((l, i) => ({ id: `node-${node.id}.${i ? `line-${i}` : 'title'}`, fg: l.fill, bg: ground, floor: text })),
        ...slotsOf(node, palette).map((s, i) => ({ id: `node-${node.id}.detail-${i + 1}`, fg: s.fill, bg: s.ground ?? (s.under ? underObject(ground, palette) : ground), floor: text })),
      ];
    }),
    ...groups.map(g => ({ id: `group-${g.id}.title`, fg: g.titles[0]!.fill, bg: g.container === 'brackets' ? behind(figure, g.id) : fill(palette, g.role), floor: text })),
    ...layout.notes.flatMap(n => [
      { id: `note-${n.number}.line-1`, fg: palette.noteInk, bg: figure.spec.steps?.length ? palette.page : behind(figure, n.node), floor: text },
      { id: `note-${n.number}.number`, fg: palette.page, bg: palette.noteMark, floor: text },
    ]),
    // one that fills must differ from its resting colour by more than hue
    ...moving.map(({ id, fg, resting }) => ({ id, fg, bg: resting, floor: flow })),
    ...marks.flatMap(m => [...grounds].map(bg => ({ ...m, bg, floor: mark }))),
    ...outlines,
  ];
}

export function contrastGate(figure: Figure): Finding[] {
  return contrastPairs(figure)
    .filter(p => contrast(p.fg, p.bg) < p.floor)
    .map(p => ({ gate: 'contrast', ids: [p.id], message: `${p.id}: ${p.fg} on ${p.bg} is ${contrast(p.fg, p.bg).toFixed(2)}:1; ${p.floor}:1 is the minimum` }));
}
