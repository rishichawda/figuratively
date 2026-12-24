import tokens from '../theme/tokens.json' with { type: 'json' };
import { contrast, softEdge } from '../theme/color.ts';
import { slotsOf } from '../objects/index.ts';
import type { Role } from '../spec/types.ts';
import type { Figure, Finding } from './lint.ts';

export interface Pair { id: string; fg: string; bg: string; floor: number }

const fills = tokens.light.groupFill as Record<string, string>;

/** The colour behind a node or group: the nearest container that paints a surface, else the page. */
function behind({ layout }: Figure, id: string): string {
  const parent = [...layout.groups.values()].find(g => g.members.includes(id));
  if (!parent) return tokens.light.page;
  return parent.container === 'brackets' ? behind({ layout } as Figure, parent.id) : (fills[parent.role ?? 'default'] ?? fills['default']!);
}

/** Every foreground and ground the figure puts together, with the contrast it needs. */
export function contrastPairs(figure: Figure): Pair[] {
  const { spec, layout } = figure;
  const { text, mark } = tokens.lint;
  const groups = [...layout.groups.values()];
  const grounds = new Set([tokens.light.page, ...groups.map(g => fills[g.role ?? 'default'] ?? fills['default']!)]);
  const marks = [
    { id: 'cable', fg: tokens.light.cable },
    ...[...new Set(spec.nodes.filter(n => n.kind !== 'terminal').map(n => tokens.objects[n.kind].role as Role))]
      .map(role => ({ id: `outline-${role}`, fg: softEdge(tokens.light.roles[role][1]!, tokens.light.zone) })),
  ];
  return [
    ...spec.nodes.flatMap(node => {
      const ground = behind(figure, node.id);
      return [
        ...layout.nodes.get(node.id)!.labels.map((l, i) => ({ id: `node-${node.id}.${i ? `line-${i}` : 'title'}`, fg: l.fill, bg: ground, floor: text })),
        ...slotsOf(node).map((s, i) => ({ id: `node-${node.id}.detail-${i + 1}`, fg: s.fill, bg: s.ground ?? ground, floor: text })),
      ];
    }),
    ...groups.map(g => ({ id: `group-${g.id}.title`, fg: g.title.fill, bg: g.container === 'brackets' ? behind(figure, g.id) : (fills[g.role ?? 'default'] ?? fills['default']!), floor: text })),
    ...marks.flatMap(m => [...grounds].map(bg => ({ ...m, bg, floor: mark }))),
  ];
}

export function contrastGate(figure: Figure): Finding[] {
  return contrastPairs(figure)
    .filter(p => contrast(p.fg, p.bg) < p.floor)
    .map(p => ({ gate: 'contrast', ids: [p.id], message: `${p.id}: ${p.fg} on ${p.bg} is ${contrast(p.fg, p.bg).toFixed(2)}:1; ${p.floor}:1 is the minimum` }));
}
