import { readFileSync } from 'node:fs';
import { Ajv, type ErrorObject } from 'ajv';
import schema from '../../schema/figure.schema.json' with { type: 'json' };
import type { Draft, Grid, Spec } from './types.ts';
import { stacked } from '../layout/narrow.ts';

export class SpecError extends Error {
  override name = 'SpecError';
}

const ajv = new Ajv({ allErrors: false, strict: false });
const validate = ajv.compile(schema);

const describe = (e: ErrorObject): string =>
  `${e.instancePath || '/'} ${e.message}${e.params.additionalProperty ? ` "${e.params.additionalProperty}"` : ''}`;

/** A node is checked against its own kind, so the message is not buried under the other kinds. */
function nodeProblem(json: unknown, path: string): string | undefined {
  const index = /^\/nodes\/(\d+)/.exec(path)?.[1];
  if (index === undefined) return undefined;
  const node = (json as { nodes: { id?: unknown; kind?: unknown }[] }).nodes[Number(index)];
  const name = typeof node?.id === 'string' ? `node "${node.id}"` : `/nodes/${index}`;
  const kinds = schema.definitions.NodeSpec.anyOf;
  const branch = kinds.find(k => k.properties.kind.const === node?.kind);
  if (!branch) return `${name}: unknown kind "${node?.kind}" (use ${kinds.map(k => k.properties.kind.const).join(', ')})`;
  const check = ajv.compile({ ...branch, definitions: schema.definitions });
  return check(node) ? undefined : `${name} (${node.kind}): ${describe(check.errors![0]!)}`;
}

/** Reads a spec that may leave positions out. */
export const parseDraft = (json: unknown): Draft => parse(json);

/** Reads a spec that can be drawn. `path` is only for the message that names the command to run. */
export const parseSpec = (json: unknown, path = '<spec.json>'): Spec => parse(json, path) as Spec;

/** With a `path`, every position has to be there. */
function parse(json: unknown, path?: string): Draft {
  if (!validate(json)) {
    const errors = validate.errors ?? [];
    throw new SpecError(nodeProblem(json, errors[0]?.instancePath ?? '') ?? [...new Set(errors.map(describe))].join('; '));
  }
  const draft = json as Draft;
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
