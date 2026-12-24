export type Theme = 'light' | 'dusk' | 'mono';
export type Role = 'client' | 'lb' | 'app' | 'cache' | 'db';
export type Container = 'well' | 'flat' | 'brackets' | 'platform';

/**
 * @minItems 1
 * @maxItems 3
 */
export type UpToThree = string[];

/** @pattern ^[A-Za-z0-9_-]+$ */
export type Id = string;

type Base = { id: Id; title: string; lines: string[] };

export type NodeSpec = Base & (
  /** The first line is the command. */
  | { kind: 'terminal'; detail: { lines: UpToThree } }
  | { kind: 'switch'; detail: { ports: UpToThree } }
  | { kind: 'app'; detail: { rows: UpToThree } }
  | { kind: 'chip'; detail: { label: string; value: string } }
  | { kind: 'database'; detail: { table: string } }
  | { kind: 'question'; detail: { text: string } }
  | { kind: 'checklist'; detail: { rows: UpToThree } }
  | { kind: 'timer'; detail: { value: string } }
  | { kind: 'chart'; detail: { label: string } }
  /** A concept with no drawn object: a Lucide icon on a shape. */
  | { kind: 'icon'; detail: { name: string; role?: Role } }
);

/** @minItems 1 */
export type AtLeastOne = string[];

/**
 * @minItems 1
 * @uniqueItems true
 */
export type Themes = Theme[];

/** @minItems 1 */
export type Nodes = NodeSpec[];

export interface EdgeSpec { from: string; to: string; label: string }
export interface GroupSpec { id: Id; title: string; members: AtLeastOne; container?: Container; role?: Role }

export interface Spec {
  meta: { id: Id; title: string; alt: string; themes: Themes };
  nodes: Nodes;
  edges: EdgeSpec[];
  groups?: GroupSpec[];
  layout: { wide: Record<string, { col: number; row: number }> };
}
