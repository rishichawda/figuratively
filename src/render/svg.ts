import tokens from '../theme/tokens.json' with { type: 'json' };
import { softEdge } from '../theme/color.ts';
import type { Layout, PlacedGroup } from '../layout/layout.ts';
import { place, type Variant } from '../layout/variant.ts';
import type { Arrow } from '../route/arrow.ts';
import type { Cable } from '../route/cable.ts';
import { fills } from '../motion/fills.ts';
import { timeline } from '../motion/timeline.ts';
import { motionCss } from './motion.ts';
import { detailRuns, drawObject, shapesOf, type Box, type TextRun } from '../objects/index.ts';
import type { NodeSpec, Spec, Theme } from '../spec/types.ts';
import { monotone, themePalette, type Palette } from '../theme/theme.ts';
import { FAMILY, fontFaces } from './fonts.ts';
import { objectShadow, wellShadow } from './filters.ts';
import { esc, fmt } from './xml.ts';

const rect = (b: Box, radius: number, attrs: string): string =>
  `<rect x="${fmt(b.x)}" y="${fmt(b.y)}" width="${fmt(b.w)}" height="${fmt(b.h)}" rx="${radius}" ${attrs}/>`;

const text = (run: TextRun, id: string): string => {
  const { family, weight } = FAMILY[run.face];
  return `<text id="${id}" x="${fmt(run.x)}" y="${fmt(run.y)}" text-anchor="${run.anchor ?? 'middle'}" font-family="${family}" font-size="${run.size}" font-weight="${weight}" fill="${run.fill}">${esc(run.text)}</text>`;
};

const groupHue = (g: PlacedGroup, theme: Palette): string => (g.role ? (theme.roles[g.role][1] as string) : theme.neutralHue);

function brackets(b: Box, stroke: string): string {
  const [arm, r] = [26, 12];
  const corner = (x: number, y: number, sx: number, sy: number) =>
    `<path d="M${fmt(x)} ${fmt(y + sy * arm)}V${fmt(y + sy * r)}Q${fmt(x)} ${fmt(y)} ${fmt(x + sx * r)} ${fmt(y)}H${fmt(x + sx * arm)}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>`;
  return corner(b.x, b.y, 1, 1) + corner(b.x + b.w, b.y, -1, 1) + corner(b.x, b.y + b.h, 1, -1) + corner(b.x + b.w, b.y + b.h, -1, -1);
}

function container(g: PlacedGroup, theme: Palette): string {
  const radius = g.depth === 0 ? tokens.containerRadius.outer : tokens.containerRadius.nested;
  const fill = `fill="${(theme.groupFill as Record<string, string>)[g.role ?? 'default'] ?? theme.groupFill.default}"`;
  const edge = `stroke="${softEdge(groupHue(g, theme), theme.zone, theme.edgeFloor)}" stroke-width="${tokens.stroke.outline}"`;
  switch (g.container) {
    case 'well': return rect(g.box, radius, `${fill}${g.role ? ` ${edge}` : ''} filter="url(#well-${g.id})"`);
    case 'flat': return rect(g.box, radius, fill);
    case 'platform': return rect(g.box, radius, `${fill} ${edge} filter="url(#object-shadow)"`);
    case 'brackets': return brackets(g.box, softEdge(groupHue(g, theme), theme.zone, theme.edgeFloor));
  }
}

/** A short piece of wall where a cable meets a container that draws none. */
function wallPieces(g: PlacedGroup, spec: Spec, cables: Cable[], theme: Palette): string {
  if (g.container !== 'flat' && g.container !== 'brackets') return '';
  // an arrow stops short of the wall
  const ends = spec.edges.flatMap((e, i) => (cables[i]!.arrow ? [] : [
    ...(e.from === g.id ? [{ at: cables[i]!.from, side: cables[i]!.fromSide }] : []),
    ...(e.to === g.id ? [{ at: cables[i]!.to, side: cables[i]!.toSide }] : []),
  ]));
  const half = 13;
  return ends.map(({ at, side }, i) => {
    const d = side === 'left' || side === 'right' ? `M${fmt(at.x)} ${fmt(at.y - half)}v${2 * half}` : `M${fmt(at.x - half)} ${fmt(at.y)}h${2 * half}`;
    return `<path id="group-${g.id}.port-${i + 1}" d="${d}" stroke="${softEdge(groupHue(g, theme), theme.zone, theme.edgeFloor)}" stroke-width="3" stroke-linecap="round"/>`;
  }).join('');
}

const stroked = (d: string, stroke: string, width: number): string => `d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"`;
/** Hidden at rest; its dash offset draws it from its source. */
const filling = (id: string): string => `id="${id}.fill"`;
const HIDDEN = 'pathLength="100" stroke-dasharray="100" opacity="0"';

function arrowShape({ line, length, dashes, head }: Arrow, colour: string): string {
  const { width } = tokens.arrow;
  const dashed = dashes ? ` pathLength="${fmt(length)}" stroke-dasharray="${dashes.map(fmt).join(' ')}"` : '';
  const tip = dashes
    ? `<path ${stroked(head, colour, width)} stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="${head}" fill="${colour}" stroke="${colour}" stroke-width="${tokens.arrow.outline}" stroke-linejoin="round"/>`;
  return `<path ${stroked(line, colour, width)}${dashed}/>${tip}`;
}

/** The moving colour runs under a mask of the arrow's own shape. The mask covers the canvas, because a straight line has no height of its own. */
function arrow(c: Cable, shape: Arrow, l: Layout, theme: Palette, fill?: string): string {
  const mask = `${c.id}.shape`;
  const moving = fill
    ? `<mask id="${mask}" maskUnits="userSpaceOnUse" x="0" y="0" width="${fmt(l.width)}" height="${fmt(l.height)}">${arrowShape(shape, '#FFFFFF')}</mask>`
      + `<g mask="url(#${mask})"><path ${filling(c.id)} ${stroked(c.d, fill, 2 * tokens.arrow.half + 4)} ${HIDDEN}/></g>`
    : '';
  return `<g id="${c.id}" aria-label="${esc(c.label)}">${arrowShape(shape, theme.sub)}${moving}</g>`;
}

/** `fill` is the colour the cable draws itself in when it moves. */
const cable = (c: Cable, theme: Palette, fill?: string): string =>
  `<g id="${c.id}" aria-label="${esc(c.label)}"><path ${stroked(c.d, theme.cable, tokens.stroke.cable)} stroke-linecap="round"/>`
  + (fill ? `<path ${filling(c.id)} ${stroked(c.d, fill, tokens.stroke.cable)} stroke-linecap="round" ${HIDDEN}/>` : '')
  + `${rect(c.end, tokens.plug.radius, `fill="${theme.cable}"`)}</g>`;

/** A drawn edge label, beside its cable. */
const beside = (c: Cable, theme: Palette): string => (c.tag ? `<g id="${c.id}.label">${text({ ...c.tag.run, fill: theme.ink }, `${c.id}.text`)}</g>` : '');

/** A note's number in a flat disc. */
const mark = (n: number, x: number, y: number, id: string, theme: Palette): string =>
  `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${tokens.space.note.radius}" fill="${theme.noteMark}"/>`
  + text({ text: String(n), face: 'sans700', size: tokens.lint.minType, x, y: y + 4.5, fill: theme.page }, id);

function object(node: NodeSpec, l: Layout, theme: Palette, stacked: boolean): string {
  const { art, labels } = l.nodes.get(node.id)!;
  const { scale } = tokens.objects[node.kind];
  const depth = stacked ? 2 : 0;
  const at = (i: number) => `translate(${fmt(art.x + i * tokens.space.stackStep)} ${fmt(art.y + i * tokens.space.stackStep)}) scale(${scale})`;
  // copies behind show their shapes; only the front one carries the text
  const behind = Array.from({ length: depth }, (_, i) => `<g transform="${at(depth - i)}">${shapesOf(node, theme)}</g>`).join('');
  const place = at(0);
  return `<g id="node-${node.id}"><g filter="url(#object-shadow)">${behind}<g transform="${place}">${drawObject(node, theme)}</g></g>${labels.map((label, i) => text(label, `node-${node.id}.${i ? `line-${i}` : 'title'}`)).join('')}</g>`;
}

export async function renderSvg(source: Spec, name: Theme, variant: Variant = 'wide'): Promise<string> {
  const theme = themePalette(name);
  const { spec, layout: l, cables, stacks } = place(source, theme, variant);
  const groups = [...l.groups.values()].sort((a, b) => a.depth - b.depth);
  const runs = [
    ...[...l.nodes.values()].flatMap(n => n.labels),
    ...cables.flatMap(c => (c.tag ? [{ ...c.tag.run, fill: theme.ink }] : [])),
    ...groups.flatMap(g => g.titles),
    ...spec.nodes.flatMap(detailRuns),
    ...l.notes.flatMap(n => n.lines),
    ...[...l.notes, ...l.markers].map(n => ({ text: String(n.number), face: 'sans700' as const, size: 0, x: 0, y: 0, fill: '' })),
  ];
  const [w, h] = [fmt(l.width), fmt(l.height)];
  const moving = timeline(spec);
  const lit = new Set(moving.cues.map(c => c.id));
  const filled = fills(spec, l, theme);
  const highlights = lit.size && spec.meta.motion === 'story'
    ? l.notes.map(n => rect({ x: n.box.x - 4, y: n.box.y - 2, w: n.box.w + 8, h: n.box.h + 4 }, 6, `id="note-${n.number}.highlight" fill="${theme.noteMark}" opacity="0"`))
    : [];
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">`,
    `<title>${esc(spec.meta.title)}</title>`,
    `<desc>${esc(spec.meta.alt)}</desc>`,
    '<!-- Fonts: Inter and JetBrains Mono, SIL Open Font License 1.1 -->',
    `<style>${await fontFaces(runs)}${motionCss(moving, new Map(spec.nodes.map(n => [`node-${n.id}`, n.kind])))}</style>`,
    `<defs>${objectShadow(theme)}${groups.filter(g => g.container === 'well').map(g => wellShadow(g.id, groupHue(g, theme))).join('')}</defs>`,
    `<rect width="${w}" height="${h}" fill="${theme.page}"/>`,
    ...groups.map(g => `<g id="group-${g.id}">${container(g, theme)}${wallPieces(g, spec, cables, theme)}${g.titles.map((t, i) => text(t, `group-${g.id}.title${i ? `-${i + 1}` : ''}`)).join('')}</g>`),
    // monotone moves in black
    ...cables.map(c => {
      const fill = name === 'mono' && filled.has(c.id) ? '#000000' : filled.get(c.id);
      return c.arrow ? arrow(c, c.arrow, l, theme, fill) : cable(c, theme, fill);
    }),
    ...cables.filter(c => c.tag).map(c => beside(c, theme)),
    ...spec.nodes.map(n => object(n, l, theme, stacks.has(n.id))),
    ...highlights,
    ...l.notes.map(n => `<g id="note-${n.number}">${mark(n.number, n.mark.x, n.mark.y, `note-${n.number}.number`, theme)}${n.lines.map((t, i) => text(t, `note-${n.number}.line-${i + 1}`)).join('')}</g>`),
    ...l.markers.map(m => `<g id="marker-${m.number}">${mark(m.number, m.x, m.y, `marker-${m.number}.number`, theme)}</g>`),
    '</svg>\n',
  ].join('\n');
  return name === 'mono' ? monotone(svg) : svg;
}
