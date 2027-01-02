import { readFileSync } from 'node:fs';
import { Ajv, type ErrorObject } from 'ajv';
import schema from '../../schema/figure.schema.json' with { type: 'json' };
import type { Draft, Grid, NodeSpec, Spec } from './types.ts';
import { stacked } from '../layout/narrow.ts';
import { drawing } from '../assets.ts';
import { closest, known } from '../objects/names.ts';
import { outline } from '../objects/outline.ts';

export class SpecError extends Error {
  override name = 'SpecError';
}

const ajv = new Ajv({ allErrors: false, strict: false });
const validate = ajv.compile(schema);

const describe = (e: ErrorObject): string =>
  `${e.instancePath || '/'} ${e.message}${e.params.additionalProperty ? ` "${e.params.additionalProperty}"` : ''}`;

const SEARCH = `Search them at ${outline.site}`;
const said = (value: unknown): string => JSON.stringify(value);
const isText = (value: unknown): value is string => typeof value === 'string';

/** Names near to one that does not exist, or where to look when there are none. */
function instead(name: string): string {
  const close = closest(name);
  return close.length ? `Close: ${close.join(', ')}` : SEARCH;
}

/** An icon of the first alphas had its name, and perhaps a role, in `detail`. Everything that changes goes into one message: whoever does half of it gets a figure with the icon's name written on it. */
function iconProblem({ name, role }: { name?: unknown; role?: unknown }): string {
  const gone = 'there is no object "icon"';
  if (!isText(name)) return `${gone}. ${SEARCH}`;
  const beside = isText(role) ? `"role": ${said(role)} and ` : '';
  const current = known(name);
  return current ? `${gone}. Write "kind": ${said(current)}${beside ? `, ${beside}` : ' and '}no "detail"`
    : `${gone}, and none named ${said(name)}. ${instead(name)}. Write the one you mean as "kind", with ${beside}no "detail"`;
}

/** The object is there and `detail` has the form of the first alphas. Some names mean something else since then, so it says what this one stands for. */
function detailProblem(kind: string, old: Record<string, unknown>): string {
  if (isText(old.role)) return `"detail" is a list of texts that the object shows, so the name of an icon does not belong there. Write "role": ${said(old.role)} beside "kind" and no "detail"`;
  const words = Object.values(old).flat().filter(isText).slice(0, 3);
  return [
    `"detail" is a list of 1 to 3 texts${words.length ? `, such as [${words.map(said).join(', ')}]` : ''}`,
    ...(isText(old.name) ? [`If ${said(old.name)} was the name of an icon, leave "detail" out`] : []),
    `${said(kind)} stands for: ${drawing(known(kind)!)!.standsFor}`,
  ].join('. ');
}

/** What is wrong with the node a schema error points at. The form of the first alphas is answered with the one that replaced it. */
function nodeProblem(json: unknown, error: ErrorObject): string | undefined {
  const index = /^\/nodes\/(\d+)/.exec(error.instancePath)?.[1];
  if (index === undefined) return undefined;
  const { id, kind, detail } = ((json as { nodes: unknown[] }).nodes[Number(index)] ?? {}) as { id?: unknown; kind?: unknown; detail?: unknown };
  const old = detail !== null && typeof detail === 'object' && !Array.isArray(detail) ? detail as Record<string, unknown> : undefined;
  const problem = !isText(kind) ? undefined
    : kind === 'icon' ? iconProblem(old ?? {})
    : known(kind) === undefined ? `there is no object ${said(kind)}. ${instead(kind)}`
    : old && detailProblem(kind, old);
  return `${isText(id) ? `node "${id}"` : `/nodes/${index}`}: ${problem ?? describe(error).replace(/^\/nodes\/\d+ ?/, '')}`;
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

  if (spec.steps?.length && spec.notes?.length) throw new SpecError('a figure can have notes or steps, but not both, because both number the objects');
  if (spec.meta.motion === 'story' && !spec.steps?.length) throw new SpecError('meta.motion is "story" but there are no steps');
  for (const { node } of spec.steps ?? [])
    if (!placed.has(node)) throw new SpecError(`step on "${node}": it is not a node`);
}
