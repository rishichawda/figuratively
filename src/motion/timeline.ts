import tokens from '../theme/tokens.json' with { type: 'json' };
import type { Spec } from '../spec/types.ts';

/** `start` and `end` are percent of the cycle. */
export interface Cue { id: string; kind: 'cable' | 'act' | 'caption'; start: number; end: number }
export interface Timeline { seconds: number; cues: Cue[] }

/** The nodes an id stands for: itself, or a group's members. */
function nodesOf(spec: Spec, id: string): string[] {
  const group = spec.groups?.find(g => g.id === id);
  return group ? group.members.flatMap(m => nodesOf(spec, m)) : [id];
}

/** How many hops each node is from a source; edges that close a loop do not count. */
function levels(spec: Spec): Map<string, number> {
  const next = new Map<string, string[]>(spec.nodes.map(n => [n.id, []]));
  const entered = new Set<string>();
  for (const e of spec.edges)
    for (const from of nodesOf(spec, e.from))
      for (const to of nodesOf(spec, e.to)) {
        next.get(from)!.push(to);
        entered.add(to);
      }
  const order: string[] = [];
  const state = new Map<string, 'open' | 'done'>();
  const back = new Set<string>();
  const visit = (id: string) => {
    state.set(id, 'open');
    for (const to of next.get(id)!) {
      if (state.get(to) === 'open') back.add(`${id}>${to}`);
      else if (!state.has(to)) visit(to);
    }
    state.set(id, 'done');
    order.unshift(id);
  };
  // sources first, then anything only a loop reaches
  for (const { id } of [...spec.nodes.filter(n => !entered.has(n.id)), ...spec.nodes])
    if (!state.has(id)) visit(id);
  const level = new Map(order.map(id => [id, 0]));
  for (const id of order)
    for (const to of next.get(id)!)
      if (!back.has(`${id}>${to}`)) level.set(to, Math.max(level.get(to)!, level.get(id)! + 1));
  return level;
}

/** A slot's share of the cycle, from `from` to `to` of the way through it. */
const share = (slot: number, slots: number, from: number, to: number) => ({
  start: ((slot + from) / slots) * 100,
  end: ((slot + to) / slots) * 100,
});

function flow(spec: Spec): Timeline {
  const level = levels(spec);
  const turns = new Map<string, number>();
  const hops = spec.edges.map(e => {
    const at = Math.max(...nodesOf(spec, e.from).map(id => level.get(id)!));
    // cables leaving one node at the same hop take turns
    const turn = turns.get(`${at}>${e.from}`) ?? 0;
    turns.set(`${at}>${e.from}`, turn + 1);
    return { e, at, turn };
  });
  const order = [...new Set([...hops].sort((a, b) => a.at - b.at || a.turn - b.turn).map(h => `${h.at},${h.turn}`))];
  const cues = hops.flatMap(({ e, at, turn }): Cue[] => {
    const slot = order.indexOf(`${at},${turn}`);
    return [
      { id: `edge-${e.from}.${e.to}`, kind: 'cable', ...share(slot, order.length, 0, 0.7) },
      ...nodesOf(spec, e.to).map((id): Cue => ({ id: `node-${id}`, kind: 'act', ...share(slot, order.length, 0.6, 1) })),
    ];
  });
  return { seconds: order.length * tokens.motion.hop, cues };
}

function story(spec: Spec): Timeline {
  const steps = spec.steps!;
  const cues = steps.flatMap((step, i): Cue[] => {
    const previous = steps[i - 1]?.node;
    const edge = spec.edges.find(e => previous !== undefined
      && nodesOf(spec, e.from).includes(previous) && nodesOf(spec, e.to).includes(step.node));
    return [
      ...(edge ? [{ id: `edge-${edge.from}.${edge.to}`, kind: 'cable' as const, ...share(i, steps.length, 0, 0.8) }] : []),
      { id: `node-${step.node}`, kind: 'act', ...share(i, steps.length, 0.4, 0.8) },
      { id: `note-${i + 1}`, kind: 'caption', ...share(i, steps.length, 0, 1) },
    ];
  });
  return { seconds: steps.length * tokens.motion.step, cues };
}

/** When each cable fills, each object acts and each caption lights up. */
export function timeline(spec: Spec): Timeline {
  switch (spec.meta.motion) {
    case 'flow': return flow(spec);
    case 'story': return story(spec);
    case 'ambient': return {
      seconds: spec.nodes.length * tokens.motion.idle,
      cues: spec.nodes.map((n, i): Cue => ({ id: `node-${n.id}`, kind: 'act', ...share(i, spec.nodes.length, 0, 1) })),
    };
    default: return { seconds: 0, cues: [] };
  }
}
