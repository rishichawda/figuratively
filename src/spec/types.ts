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
  /** Words of the object's own, such as a table's name. They stand in the drawing where it has room for them, else under it. */
  detail?: UpToThree;
  /** Draws the object in the hue of this role. In a moving figure, what arrives at it along a cable has that hue too. */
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

/** A cable joins parts that are wired together. An arrow is a step or a direction; a dashed one happens sometimes or later. */
export type Line = 'cable' | 'arrow' | 'dashed';

export interface EdgeSpec {
  from: string; to: string; label: string;
  /** Also draw the label beside the cable, in both figures or only in the one named. Without this only screen readers get it. */
  show?: boolean | 'wide' | 'narrow';
  /** How it is drawn, and what that says. A cable unless named. */
  line?: Line;
  /** A corner cable: which way it sets off. */
  turn?: 'across-down' | 'down-across';
}
export interface GroupSpec { id: Id; title: string; members: AtLeastOne; container?: Container; role?: Role }

export type Grid = Record<string, { col: number; row: number }>;

/** @minItems 2 */
export type StackMembers = string[];

/** Identical nodes drawn as one deep object. */
export interface StackSpec { id: Id; members: StackMembers; title: string; lines: string[] }

/** The 320 px figure: the same nodes on their own grid. */
export interface NarrowSpec { at: Grid; stacks?: StackSpec[] }

/** A numbered remark tied to a node. */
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
