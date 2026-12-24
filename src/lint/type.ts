import tokens from '../theme/tokens.json' with { type: 'json' };
import { slotsOf } from '../objects/index.ts';
import type { Figure, Finding } from './lint.ts';

/** Every text size in the figure, in figure px. */
export function typeSizes({ spec, layout, cables }: Figure): { id: string; size: number }[] {
  return [
    ...cables.flatMap(c => (c.tag ? [{ id: `${c.id}.text`, size: c.tag.run.size }] : [])),
    ...spec.nodes.flatMap(node => [
      ...layout.nodes.get(node.id)!.labels.map((label, i) => ({ id: `node-${node.id}.${i ? `line-${i}` : 'title'}`, size: label.size })),
      ...slotsOf(node).map((slot, i) => ({ id: `node-${node.id}.detail-${i + 1}`, size: (slot.size ?? tokens.type.mono.size) * tokens.objects[node.kind].scale })),
    ]),
    ...[...layout.groups.values()].map(g => ({ id: `group-${g.id}.title`, size: g.titles[0]!.size })),
    ...layout.notes.flatMap(n => n.lines.map((l, i) => ({ id: `note-${n.number}.line-${i + 1}`, size: l.size }))),
  ];
}

/** Text must stay readable when the figure is shown `served` px wide. */
export function typeGate(figure: Figure, served: number): Finding[] {
  const scale = Math.min(1, served / figure.layout.width);
  const { minType } = tokens.lint;
  return typeSizes(figure)
    .filter(t => t.size * scale < minType - 1e-6)
    .map(t => ({ gate: 'type', ids: [t.id], message: `${t.id} shows at ${(t.size * scale).toFixed(1)} px at ${Math.round(served)} px wide; ${minType} px is the minimum` }));
}
