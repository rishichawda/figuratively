import { slotsOf } from '../objects/index.ts';
import { SpecError } from '../spec/load.ts';
import type { Draft, NodeSpec } from '../spec/types.ts';
import type { Finding } from './lint.ts';

/** The text inside an object; none when it cannot be drawn, which the gate that draws it reports. */
function detail(node: NodeSpec): { text: string }[] {
  try {
    return slotsOf(node);
  } catch (e) {
    if (!(e instanceof SpecError)) throw e;
    return [];
  }
}

/** Colour is never the only signal: everything drawn is also named in text. */
export function cues({ spec }: { spec: Draft }): Finding[] {
  // control, format and space characters draw nothing
  const blank = (text: string) => text.replace(/[\p{C}\p{Z}]/gu, '') === '';
  return [
    ...(spec.steps ?? []).filter(n => blank(n.caption)).map(n => ({ ids: [n.node], message: `a step on "${n.node}" has no caption` })),
    ...(spec.notes ?? []).filter(n => blank(n.text)).map(n => ({ ids: [n.node], message: `the note on "${n.node}" is empty` })),
    ...(['title', 'alt'] as const).filter(k => blank(spec.meta[k])).map(k => ({ ids: [spec.meta.id], message: `meta.${k} is empty` })),
    ...spec.nodes.filter(n => blank(n.title)).map(n => ({ ids: [n.id], message: `node "${n.id}" has no title` })),
    ...spec.nodes.flatMap(n => n.lines.flatMap((line, i) => (blank(line) ? [{ ids: [n.id], message: `line ${i + 1} under the title of "${n.id}" is empty` }] : []))),
    ...spec.nodes.flatMap(n => detail(n).flatMap((slot, i) => (blank(slot.text) ? [{ ids: [n.id], message: `detail text ${i + 1} of "${n.id}" is empty` }] : []))),
    ...(spec.groups ?? []).filter(g => blank(g.title)).map(g => ({ ids: [g.id], message: `group "${g.id}" has no title` })),
    ...spec.edges.filter(e => blank(e.label)).map(e => ({ ids: [`edge-${e.from}.${e.to}`], message: `edge ${e.from}->${e.to} has no label` })),
  ].map(f => ({ gate: 'cues' as const, ...f }));
}
