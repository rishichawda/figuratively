import type { Layout } from '../layout/layout.ts';
import { roleOf } from '../objects/index.ts';
import { restingColour } from '../route/arrow.ts';
import type { Spec } from '../spec/types.ts';
import { flowFill } from '../theme/color.ts';
import type { Palette } from '../theme/theme.ts';
import { timeline } from './timeline.ts';

/** The colour each moving connection fills in, by its id: the hue of the thing it arrives at. */
export function fills(spec: Spec, layout: Layout, p: Palette): Map<string, string> {
  const moving = new Set(timeline(spec).cues.map(c => c.id));
  const roleAt = (id: string) => {
    const node = spec.nodes.find(n => n.id === id);
    return node ? roleOf(node) : layout.groups.get(id)?.role;
  };
  return new Map(spec.edges.map(e => [`edge-${e.from}.${e.to}`, e] as const)
    .filter(([id]) => moving.has(id)).map(([id, e]) => [id, flowFill(roleAt(e.to), p, restingColour(e, p))]));
}
