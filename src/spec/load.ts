import { readFileSync } from 'node:fs';
import { Ajv, type ErrorObject } from 'ajv';
import schema from '../../schema/figure.schema.json' with { type: 'json' };
import type { Spec } from './types.ts';
import { narrowSpec } from '../layout/narrow.ts';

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

export function parseSpec(json: unknown): Spec {
  if (!validate(json)) {
    const errors = validate.errors ?? [];
    throw new SpecError(nodeProblem(json, errors[0]?.instancePath ?? '') ?? [...new Set(errors.map(describe))].join('; '));
  }
  const spec = json as Spec;
  checkReferences(spec);
  if (spec.layout.narrow) narrowSpec(spec);
  return spec;
}

export function loadSpec(path: string): Spec {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    throw new SpecError(`cannot read ${path}: ${(e as Error).message}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new SpecError(`${path} is not valid JSON: ${(e as Error).message}`);
  }
  return parseSpec(json);
}

function checkReferences(spec: Spec): void {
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
  for (const id of Object.keys(spec.layout.wide))
    if (!placed.has(id)) throw new SpecError(`layout: "${id}" is not a node`);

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

  const cells = new Map<string, string>();
  for (const { id } of spec.nodes) {
    const cell = Object.hasOwn(spec.layout.wide, id) ? spec.layout.wide[id] : undefined;
    if (!cell) throw new SpecError(`layout: no position for "${id}"`);
    const key = `${cell.col},${cell.row}`;
    const other = cells.get(key);
    if (other) throw new SpecError(`layout: "${other}" and "${id}" share a cell`);
    cells.set(key, id);
  }
}
