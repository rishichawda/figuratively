import type { Spec } from '../spec/types.ts';
import type { Finding } from './lint.ts';

/** Colour is never the only signal: everything drawn is also named in text. */
export function cues({ spec }: { spec: Spec }): Finding[] {
  const blank = (text: string) => text.trim() === '';
  return [
    ...spec.nodes.filter(n => blank(n.title)).map(n => ({ ids: [n.id], message: `node "${n.id}" has no title` })),
    ...(spec.groups ?? []).filter(g => blank(g.title)).map(g => ({ ids: [g.id], message: `group "${g.id}" has no title` })),
    ...spec.edges.filter(e => blank(e.label)).map(e => ({ ids: [`edge-${e.from}.${e.to}`], message: `edge ${e.from}->${e.to} has no label` })),
  ].map(f => ({ gate: 'cues' as const, ...f }));
}
