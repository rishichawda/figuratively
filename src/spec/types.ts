export type Theme = 'light';
export type Role = 'client' | 'lb' | 'app' | 'cache' | 'db';
export type Container = 'well' | 'flat' | 'brackets' | 'platform';

type Base = { id: string; title: string; lines: string[] };

export type NodeSpec = Base & (
  /** 1 to 3 lines; the first is the command. */
  | { kind: 'terminal'; detail: { lines: string[] } }
  /** 1 to 3 port names. */
  | { kind: 'switch'; detail: { ports: string[] } }
  /** 1 to 3 request methods. */
  | { kind: 'app'; detail: { rows: string[] } }
  | { kind: 'chip'; detail: { label: string; value: string } }
  | { kind: 'database'; detail: { table: string } }
);

export interface EdgeSpec { from: string; to: string; label: string }
export interface GroupSpec { id: string; title: string; members: string[]; container?: Container; role?: Role }

export interface Spec {
  meta: { id: string; title: string; alt: string; themes: Theme[] };
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  groups?: GroupSpec[];
  layout: { wide: Record<string, { col: number; row: number }> };
}
