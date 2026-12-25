import { isDeepStrictEqual } from 'node:util';
import type { EdgeSpec, GroupSpec, NodeSpec, Spec, StackSpec } from '../spec/types.ts';
import { SpecError } from '../spec/load.ts';

/** The spec as the narrow figure draws it: stacked nodes are one, and its grid is `layout.wide`. */
export interface Narrowed { spec: Spec; stacks: Set<string> }

function checkStack(spec: Spec, stack: StackSpec): void {
  const bad = (why: string) => new SpecError(`layout.narrow: stack "${stack.id}": ${why}`);
  const nodes = stack.members.map(id => spec.nodes.find(n => n.id === id));
  if (nodes.some(n => !n)) throw bad('its members must be nodes');
  if (new Set(nodes.map(n => n!.kind)).size > 1) throw bad('its members must be of the same kind');
  if (!nodes.every(n => isDeepStrictEqual(n!.detail, nodes[0]!.detail))) throw bad('its members must have the same detail, since one drawing stands for all');
  const holders = new Set(stack.members.map(id => spec.groups?.find(g => g.members.includes(id))?.id));
  if (holders.size > 1) throw bad('its members must be in the same group');
  const cables = (id: string) => spec.edges
    .filter(e => e.from === id || e.to === id)
    .map(e => `${e.from === id ? `>${e.to}` : `<${e.from}`} ${e.line ?? 'cable'}`)
    .sort()
    .join();
  if (new Set(stack.members.map(cables)).size > 1) throw bad('its members must have the same cables and lines');
}

export function narrowSpec(spec: Spec): Narrowed {
  const narrow = spec.layout.narrow;
  if (!narrow) throw new SpecError('layout: there is no narrow layout');
  const stacks = narrow.stacks ?? [];
  const taken = new Set([...spec.nodes, ...(spec.groups ?? [])].map(x => x.id));
  const into = new Map<string, string>();
  for (const stack of stacks) {
    if (taken.has(stack.id)) throw new SpecError(`layout.narrow: duplicate id "${stack.id}"`);
    taken.add(stack.id);
    checkStack(spec, stack);
    for (const member of stack.members) {
      if (into.has(member)) throw new SpecError(`layout.narrow: "${member}" is in two stacks`);
      into.set(member, stack.id);
    }
  }
  const to = (id: string): string => into.get(id) ?? id;

  const nodes = spec.nodes.flatMap((node): NodeSpec[] => {
    const stack = stacks.find(s => s.members.includes(node.id));
    if (!stack) return [node];
    return stack.members[0] === node.id ? [{ ...node, id: stack.id, title: stack.title, lines: stack.lines }] : [];
  });
  let groups: GroupSpec[] = (spec.groups ?? []).map(g => ({ ...g, members: [...new Set(g.members.map(to))] }));
  // a group that only holds a stack says nothing the stack does not
  for (let at = 0; at < groups.length; at++) {
    const group = groups[at]!;
    const only = group.members.length === 1 ? group.members[0]! : undefined;
    if (only === undefined || !stacks.some(s => s.id === only)) continue;
    into.set(group.id, only);
    groups = groups.filter(g => g !== group).map(g => ({ ...g, members: g.members.map(m => (m === group.id ? only : m)) }));
    at = -1;
  }
  const edges = new Map<string, EdgeSpec>();
  const labels = new Map<string, Set<string>>();
  for (const e of spec.edges) {
    // one column has no corners to turn
    const { turn: _turn, ...rest } = e;
    const edge: EdgeSpec = { ...rest, from: to(e.from), to: to(e.to), show: e.show === true || e.show === 'narrow' };
    const key = `${edge.from}>${edge.to}`;
    const first = edges.get(key);
    if (!first) {
      edges.set(key, edge);
      labels.set(key, new Set([edge.label]));
    } else if (!first.show && !edge.show) {
      // read out, not drawn, so there is room for all of them
      labels.get(key)!.add(edge.label);
      first.label = [...labels.get(key)!].join(', ');
    } else {
      // one cable stands for all of them, so it can only carry one text
      if (labels.get(key)!.size > 1 || first.label !== edge.label) throw new SpecError(`layout.narrow: the edges ${edge.from}->${edge.to} of a stack show different labels; give them one`);
      first.show = true;
    }
  }

  const placed = new Set(nodes.map(n => n.id));
  for (const id of Object.keys(narrow.at))
    if (!placed.has(id)) throw new SpecError(`layout.narrow: "${id}" is not a node or a stack`);
  const cells = new Set<string>();
  for (const { id } of nodes) {
    const cell = Object.hasOwn(narrow.at, id) ? narrow.at[id]! : undefined;
    if (!cell) throw new SpecError(`layout.narrow: no position for "${id}"`);
    if (cells.has(`${cell.col},${cell.row}`)) throw new SpecError(`layout.narrow: two things share the cell of "${id}"`);
    cells.add(`${cell.col},${cell.row}`);
  }
  return {
    // notes stay with the node that now draws theirs; several may land on one stack
    spec: { ...spec, nodes: nodes as Spec['nodes'], edges: [...edges.values()], groups, layout: { wide: narrow.at },
      ...(spec.notes ? { notes: spec.notes.map(n => ({ ...n, node: to(n.node) })) } : {}),
      ...(spec.steps ? { steps: spec.steps.map(n => ({ ...n, node: to(n.node) })) } : {}) },
    stacks: new Set(stacks.map(s => s.id)),
  };
}
