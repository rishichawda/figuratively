import type { Spec } from '../spec/types.ts';

/** `from` and `to` are objects: an end at a group counts from the group's first object. `key` names the connection as the spec does. */
export interface Link { from: string; to: string; key: string }
export interface Graph {
  ids: string[];
  edges: Link[];
  /** Every group with the objects inside it, at any depth. */
  groups: { id: string; members: string[] }[];
  /** How many steps from a start each object is. */
  layer: Map<string, number>;
  /** Connections that lead back to where the path came from. */
  back: Set<Link>;
  /** Objects a connection leads to that is not one of `back`; where it leads to a group, all of the group's. */
  led: Set<string>;
  /** The longest path, which a reader follows first. */
  main: string[];
}

export const edgeKey = (edge: { from: string; to: string }): string => `${edge.from}>${edge.to}`;

export function graphOf(spec: Omit<Spec, 'layout'>): Graph {
  const ids = spec.nodes.map(n => n.id);
  const members = new Map((spec.groups ?? []).map(g => [g.id, g.members]));
  const inside = (id: string): string[] => members.get(id)?.flatMap(inside) ?? [id];
  const edges = spec.edges.map((e): Link => ({ from: inside(e.from)[0]!, to: inside(e.to)[0]!, key: edgeKey(e) }));
  const leaving = new Map(ids.map(id => [id, edges.filter(e => e.from === id)]));

  const back = new Set<Link>();
  const seen = new Set<string>();
  const open = new Set<string>();
  const walk = (id: string): void => {
    seen.add(id);
    open.add(id);
    for (const e of leaving.get(id)!) {
      if (open.has(e.to)) back.add(e);
      else if (!seen.has(e.to)) walk(e.to);
    }
    open.delete(id);
  };
  // from the objects nothing leads to, then from what is left
  const reached = (some: Link[]) => new Set(spec.edges.flatMap((e, i) => (some.includes(edges[i]!) ? inside(e.to) : [])));
  const met = reached(edges);
  for (const id of [...ids.filter(i => !met.has(i)), ...ids.filter(i => met.has(i))]) if (!seen.has(id)) walk(id);

  const forward = edges.filter(e => !back.has(e));
  const layer = new Map(ids.map(id => [id, 0]));
  for (let moved = true; moved;) {
    moved = false;
    for (const e of forward) {
      if (layer.get(e.to)! > layer.get(e.from)!) continue;
      layer.set(e.to, layer.get(e.from)! + 1);
      moved = true;
    }
  }

  const longest = new Map<string, string[]>();
  // the last layer first, so that every path onwards is known
  for (const id of ids.toSorted((a, b) => layer.get(b)! - layer.get(a)!)) {
    const onwards = leaving.get(id)!.filter(e => !back.has(e)).map(e => longest.get(e.to)!);
    longest.set(id, [id, ...onwards.reduce((a, b) => (b.length > a.length ? b : a), [])]);
  }
  const main = ids.map(id => longest.get(id)!).reduce((a, b) => (b.length > a.length ? b : a));

  return { ids, edges, groups: [...members.keys()].map(id => ({ id, members: inside(id) })), layer, back, led: reached(forward), main };
}
