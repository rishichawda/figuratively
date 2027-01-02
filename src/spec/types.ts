import type { IconName, OldName } from 'figuratively-icons';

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

export interface NodeSpec {
  id: Id;
  /** The name of an object of the icon pack. */
  kind: IconName | OldName;
  title: string;
  lines: string[];
  /** Short texts that belong to the object itself, such as a table's name. They go inside the drawing if it has room for all of them, otherwise under it. */
  detail?: UpToThree;
  /** Draws the object in the colour of this role. In a moving figure, whatever reaches it along a cable has the same colour. */
  role?: Role;
}

/** @minItems 1 */
export type AtLeastOne = string[];

/**
 * @minItems 1
 * @uniqueItems true
 */
export type Themes = Theme[];

/** @minItems 1 */
export type Nodes = NodeSpec[];

/** A cable joins parts that are connected. An arrow shows a step or a direction. A dashed line is for something that happens sometimes or later. */
export type Line = 'cable' | 'arrow' | 'dashed';

export interface EdgeSpec {
  from: string; to: string; label: string;
  /** Also draws the label next to the line, in both figures or only in the one you name. Without it, only screen readers get the label. */
  show?: boolean | 'wide' | 'narrow';
  /** The kind of connection. The default is a cable. */
  line?: Line;
  /** For a line that turns a corner: whether it leaves sideways first, or up or down first. */
  turn?: 'across-down' | 'down-across';
}
export interface GroupSpec { id: Id; title: string; members: AtLeastOne; container?: Container; role?: Role }

export type Grid = Record<string, { col: number; row: number }>;

/** @minItems 2 */
export type StackMembers = string[];

/** Identical nodes, drawn as one pile. */
export interface StackSpec { id: Id; members: StackMembers; title: string; lines: string[] }

/** The 320 px figure: the same nodes on their own grid. */
export interface NarrowSpec { at: Grid; stacks?: StackSpec[] }

/** A numbered note on a node. */
export interface Note { node: string; text: string }

export interface Step { node: string; caption: string }

/** How a wide figure is shown in a column it is too wide for. */
export type Fit = 'scroll' | 'shrink' | 'phone';

/** A spec as written: `figuratively place` fills in the positions that are missing. */
export interface Draft {
  meta: { id: Id; title: string; alt: string; themes: Themes;
    /**
     * Width of the column the figure sits in, in px; the narrow figure needs 320.
     * @minimum 320
     */
    column?: number;
    /** What to do when the wide figure is too wide for the column: a box that scrolls sideways, the whole figure made smaller, or the phone figure. */
    fit?: Fit;
    motion?: 'none' | 'flow' | 'story' | 'ambient' };
  nodes: Nodes;
  edges: EdgeSpec[];
  groups?: GroupSpec[];
  layout?: { wide?: Grid; narrow?: { at?: Grid; stacks?: StackSpec[] } };
  notes?: Note[];
  /** The captions of a story, in order. */
  steps?: Step[];
}

/** A spec with every position. */
export interface Spec extends Draft { layout: { wide: Grid; narrow?: NarrowSpec } }
