import { readFileSync } from 'node:fs';
import { Ajv, type ErrorObject } from 'ajv';
import schema from '../../schema/figure.schema.json' with { type: 'json' };
import type { Draft, Grid, NodeSpec, Spec } from './types.ts';
import { stacked } from '../layout/narrow.ts';
import { closest, known } from '../objects/names.ts';
import { outline } from '../objects/outline.ts';

export class SpecError extends Error {
  override name = 'SpecError';
}

const ajv = new Ajv({ allErrors: false, strict: false });
const validate = ajv.compile(schema);

const describe = (e: ErrorObject): string =>
  `${e.instancePath || '/'} ${e.message}${e.params.additionalProperty ? ` "${e.params.additionalProperty}"` : ''}`;

/** What is wrong with the node a schema error points at. The form of the first alphas is answered with the one that replaced it. */
function nodeProblem(json: unknown, error: ErrorObject): string | undefined {
  const index = /^\/nodes\/(\d+)/.exec(error.instancePath)?.[1];
  if (index === undefined) return undefined;
  const { id, kind, detail } = ((json as { nodes: unknown[] }).nodes[Number(index)] ?? {}) as { id?: unknown; kind?: unknown; detail?: unknown };
  const name = typeof id === 'string' ? `node "${id}"` : `/nodes/${index}`;
  const old = detail !== null && typeof detail === 'object' && !Array.isArray(detail) ? detail : undefined;
  if (typeof kind === 'string' && known(kind) === undefined) {
    const missing = `${name}: there is no object "${kind}".`;
    const icon = (old as { name?: unknown } | undefined)?.name;
    const meant = typeof icon === 'string' ? known(icon) ?? closest(icon)[0] : undefined;
    if (kind === 'icon' && meant) return `${missing} Write the name as the kind: "${meant}"`;
    const close = closest(kind);
    return `${missing} ${close.length ? `Close: ${close.join(', ')}` : `Search them at ${outline.site}`}`;
  }
  if (old) {
    const words = Object.values(old).flat().filter(word => typeof word === 'string').slice(0, 3);
    return `${name}: "detail" is a list of 1 to 3 texts${words.length ? `, such as [${words.map(word => JSON.stringify(word)).join(', ')}]` : ''}`;
  }
  return `${name}: ${describe(error).replace(/^\/nodes\/\d+ ?/, '')}`;
}

/** Reads a spec that may leave positions out. */
export const parseDraft = (json: unknown): Draft => parse(json);

/** Reads a spec that can be drawn. `path` is only for the message that names the command to run. */
export const parseSpec = (json: unknown, path = '<spec.json>'): Spec => parse(json, path) as Spec;

/** With a `path`, every position has to be there. */
function parse(json: unknown, path?: string): Draft {
  if (!validate(json)) {
    const errors = validate.errors ?? [];
    throw new SpecError((errors[0] && nodeProblem(json, errors[0])) ?? [...new Set(errors.map(describe))].join('; '));
  }
  const draft = json as Draft;
  // a name the pack has changed since is read as the current one
  for (const node of draft.nodes) node.kind = known(node.kind) as NodeSpec['kind'];
  checkReferences(draft);
  checkGrid('layout', draft.layout?.wide, draft.nodes, 'a node', path);
  if (draft.layout?.narrow) checkGrid('layout.narrow', draft.layout.narrow.at, stacked(draft).spec.nodes, 'a node or a stack', path);
  return draft;
}

export const loadDraft = (path: string): Draft => parseDraft(read(path));
export const loadSpec = (path: string): Spec => parseSpec(read(path), path);

function read(path: string): unknown {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    throw new SpecError(`cannot read ${path}: ${(e as Error).message}`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new SpecError(`${path} is not valid JSON: ${(e as Error).message}`);
  }
}

/** Each position belongs to something in the figure and has its cell to itself. */
function checkGrid(where: string, grid: Grid = {}, nodes: { id: string }[], kind: string, path?: string): void {
  const known = new Set(nodes.map(n => n.id));
  for (const id of Object.keys(grid))
    if (!known.has(id)) throw new SpecError(`${where}: "${id}" is not ${kind}`);
  const cells = new Map<string, string>();
  for (const { id } of nodes) {
    if (!Object.hasOwn(grid, id)) {
      if (path === undefined) continue;
      throw new SpecError(`${where}: no position for "${id}"; run "figuratively place ${path}"`);
    }
    const key = `${grid[id]!.col},${grid[id]!.row}`;
    const other = cells.get(key);
    if (other) throw new SpecError(`${where}: "${other}" and "${id}" share a cell`);
    cells.set(key, id);
  }
}

function checkReferences(spec: Draft): void {
  const groups = spec.groups ?? [];
  const ids = new Set<string>();
  for (const { id } of [...spec.nodes, ...groups]) {
    if (ids.has(id)) throw new SpecError(`duplicate id "${id}"`);
    ids.add(id);
  }
  const parent = new Map<string, string>();
  for (const group of groups)
    for (const member of group.members) {
      if (!ids.has(member)) throw new SpecError(`group "${group.id}": unknown id "${member}"`);
      if (parent.has(member)) throw new SpecError(`"${member}" is in two groups`);
      parent.set(member, group.id);
    }
  for (const { id } of groups) {
    const seen = new Set<string>();
    for (let at: string | undefined = id; at; at = parent.get(at)) {
      if (seen.has(at)) throw new SpecError(`group cycle at "${at}"`);
      seen.add(at);
    }
  }

  const drawn = new Set<string>();
  for (const { from, to } of spec.edges) {
    for (const end of [from, to])
      if (!ids.has(end)) throw new SpecError(`edge ${from}->${to}: unknown id "${end}"`);
    if (from === to) throw new SpecError(`edge ${from}->${to}: joins "${from}" to itself`);
    for (const [inner, outer] of [[from, to], [to, from]] as const)
      for (let at = parent.get(inner); at; at = parent.get(at))
        if (at === outer) throw new SpecError(`edge ${from}->${to}: "${inner}" is inside "${outer}"`);
    // the pair is the cable's element id
    if (drawn.has(`${from}->${to}`)) throw new SpecError(`edge ${from}->${to} appears twice`);
    drawn.add(`${from}->${to}`);
  }

  const placed = new Set(spec.nodes.map(n => n.id));
  const noted = new Set<string>();
  for (const { node } of spec.notes ?? []) {
    if (!placed.has(node)) throw new SpecError(`note on "${node}": it is not a node`);
    if (noted.has(node)) throw new SpecError(`"${node}" has two notes`);
    noted.add(node);
  }

  if (spec.steps?.length && spec.notes?.length) throw new SpecError('a figure has notes and steps; both would number the objects');
  if (spec.meta.motion === 'story' && !spec.steps?.length) throw new SpecError('meta.motion is "story" but there are no steps');
  for (const { node } of spec.steps ?? [])
    if (!placed.has(node)) throw new SpecError(`step on "${node}": it is not a node`);
}
