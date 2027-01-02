import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { names } from '../src/assets.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { textBox, type Box } from '../src/objects/index.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';

const two = (edge: object, at = { b: { col: 0, row: 1 } }) => parseSpec({
  meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
  nodes: ['a', 'b'].map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: [], detail: [id] })),
  edges: [{ from: 'a', to: 'b', label: 'revise', ...edge }],
  layout: { wide: { a: { col: 0, row: 0 }, ...at } },
});

test('an edge label is drawn on its cable only when the spec asks', async () => {
  assert.doesNotMatch(await renderSvg(two({}), 'light'), />revise</);
  const spec = two({ show: true });
  const svg = await renderSvg(spec, 'light');
  assert.match(svg, /<g id="edge-a.b.label">.*>revise<\/text>/);
  assert.deepEqual(lint(spec).filter(f => f.gate !== 'narrow'), []);
});
const LONG = 'send it back to the very beginning once more';
/** The clear distance between two boxes. */
const apart = (a: Box, b: Box) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
test('the figure grows for a label that has no room on its cable', () => {
  for (const [at, direction] of [[{ b: { col: 1, row: 0 } }, 'level'], [{ b: { col: 0, row: 1 } }, 'upright']] as const) {
    const spec = two({ show: true, label: LONG }, at);
    assert.deepEqual(lint(spec).filter(f => f.gate !== 'narrow'), [], direction);
    const { layout, cables } = figureOf(spec);
    const { box } = cables[0]!.tag!;
    assert.ok(box.x >= 4 && box.x + box.w <= layout.width - 4, direction);
    // both sides grow, so the objects stay in the middle
    const boxes = [...layout.nodes.values()].map(n => n.box);
    const [left, right] = [Math.min(...boxes.map(b => b.x)), layout.width - Math.max(...boxes.map(b => b.x + b.w))];
    assert.ok(Math.abs(left - right) < 0.01, `${left} and ${right}`);
  }
  // a label that fits leaves the figure as it was
  assert.equal(figureOf(two({ show: true })).layout.width, figureOf(two({})).layout.width);
});
/** Four things in a square, joined by corner cables; the last one returns to the first. */
const loop = (last: object) => parseSpec({
  meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
  nodes: ['a', 'b', 'c', 'd'].map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: ['a line'], detail: [id] })),
  edges: [['a', 'b', 'across-down'], ['b', 'c', 'down-across'], ['c', 'd', 'across-down'], ['d', 'a', 'down-across']]
    .map(([from, to, turn], i) => ({ from, to, turn, label: 'go', ...(i === 3 ? last : {}) })),
  layout: { wide: { a: { col: 1, row: 0 }, b: { col: 2, row: 1 }, c: { col: 1, row: 2 }, d: { col: 0, row: 1 } },
    narrow: { at: { a: { col: 0, row: 0 }, b: { col: 0, row: 1 }, c: { col: 0, row: 2 }, d: { col: 0, row: 3 } } } },
});
test('a label on a corner cable keeps clear of the curve', () => {
  for (const label of ['revise', LONG]) {
    const spec = loop({ show: true, label });
    const { tag, samples } = figureOf(spec).cables[3]!;
    const { x, y, w, h } = tag!.box;
    const nearest = Math.min(...samples.map(p => Math.hypot(Math.max(x - p.x, p.x - x - w, 0), Math.max(y - p.y, p.y - y - h, 0)))) - tokens.stroke.cable / 2;
    assert.ok(nearest >= tokens.edgeLabel.clear - 0.1, `${label}: ${nearest.toFixed(1)} px`);
  }
});
test('a label on a cable that goes around stands beside its lane', () => {
  const f = figureOf(loop({ show: true }), 'light', 'narrow');
  const cable = f.cables[3]!;
  assert.equal(cable.fromSide, cable.toSide);
  const { box } = cable.tag!;
  for (const n of f.layout.nodes.values()) assert.ok(apart(box, n.art) >= tokens.edgeLabel.clear);
  assert.deepEqual(lint(loop({ show: true })), []);
});
test('a label can be drawn in one of the two figures only', () => {
  const both = loop({ show: true, label: LONG });
  // 320 px cannot grow
  assert.match(lint(both).map(f => f.message).join(), /^no room to show the label of edge d->a.*"show": "wide"/);
  const wide = loop({ show: 'wide', label: LONG });
  assert.deepEqual(lint(wide), []);
  assert.ok(figureOf(wide).cables[3]!.tag);
  assert.equal(figureOf(wide, 'light', 'narrow').cables[3]!.tag, undefined);
  const narrow = loop({ show: 'narrow', label: 'revise' });
  assert.equal(figureOf(narrow).cables[3]!.tag, undefined);
  assert.ok(figureOf(narrow, 'light', 'narrow').cables[3]!.tag);
  assert.throws(() => loop({ show: 'phone' }), { name: 'SpecError' });
});
test('a label keeps air between itself and other text', () => {
  const node = (id: string, kind: string, detail: string[], title: string, line: string) => ({ id, kind, title, lines: [line], detail });
  const at = { a: { col: 0, row: 0 }, s: { col: 0, row: 1 }, t: { col: 0, row: 2 }, d: { col: 0, row: 3 } };
  const f = figureOf(parseSpec({
    meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
    nodes: [node('a', 'question', ['who?'], 'Ask', 'who, how well, how much'), node('s', 'checklist', ['goals', 'non-goals'], 'Scope', 'goals and non-goals'),
      node('t', 'timer', ['p95'], 'Write it testable', 'number, condition, measure'), node('d', 'pencil-ruler', ['draft'], 'Sketch a design', 'see what it teaches you')],
    edges: [{ from: 'a', to: 's', label: 'x' }, { from: 's', to: 't', label: 'y' }, { from: 't', to: 'd', label: 'z' }, { from: 'd', to: 'a', label: 'revise', show: true }],
    layout: { wide: { a: { col: 0, row: 0 }, s: { col: 1, row: 0 }, t: { col: 1, row: 1 }, d: { col: 0, row: 1 } }, narrow: { at } },
  }), 'light', 'narrow');
  const tag = f.cables[3]!.tag!.box;
  for (const run of [...f.layout.nodes.values()].flatMap(n => n.labels)) {
    const text = textBox(run);
    const gap = Math.hypot(Math.max(text.x - (tag.x + tag.w), tag.x - (text.x + text.w), 0), Math.max(text.y - (tag.y + tag.h), tag.y - (text.y + text.h), 0));
    assert.ok(gap >= 16, `${gap.toFixed(1)} px from "${run.text}"`);
  }
});
test('a group grows for a label on a cable inside it', () => {
  const s = two({ show: 'wide', label: LONG }, { b: { col: 0, row: 1 } });
  s.groups = [{ id: 'inner', title: 'Inner', members: ['a', 'b'] }, { id: 'outer', title: 'Outer', members: ['inner'] }];
  assert.deepEqual(lint(s).filter(f => f.gate !== 'narrow'), []);
  const { layout, cables } = figureOf(s);
  const { box } = layout.groups.get('inner')!;
  const label = cables[0]!.tag!.box;
  assert.ok(label.x >= box.x + 4 && label.x + label.w <= box.x + box.w - 4);
});
/** An object whose line slants away to the right, past its own title, into a group. */
const slanting = (kind: string) => parseSpec({
  meta: { id: 'l', title: 't', alt: 'a', themes: ['light'] },
  nodes: [['grid', kind, 'Public grid'], ['house', 'circuit-board', 'Inverter'], ['lamp', 'lamp', 'Lights'], ['fridge', 'fridge', 'Fridge'], ['wash', 'washing-machine', 'Washing machine']]
    .map(([id, k, title]) => ({ id, kind: k, title, lines: { grid: ['takes extra'], house: ['direct to alternating current'] }[id!] ?? [] })),
  edges: [{ from: 'grid', to: 'use', label: 'missing', line: 'dashed', show: true }, { from: 'house', to: 'use', label: 'power', line: 'arrow' }, { from: 'house', to: 'grid', label: 'left over', line: 'dashed' }],
  groups: [{ id: 'use', title: 'in the house', members: ['lamp', 'fridge', 'wash'] }],
  layout: { wide: { grid: { col: 0, row: 0 }, house: { col: 0, row: 1 }, lamp: { col: 1, row: 0 }, fridge: { col: 1, row: 1 }, wash: { col: 1, row: 2 } } },
});
/** The texts that a drawn label would be read together with: on one line with it and less than 16 px away. */
const readWith = ({ layout, cables }: ReturnType<typeof figureOf>) => {
  const texts = [...layout.nodes.values()].flatMap(n => n.labels.map(run => ({ text: run.text, box: textBox(run) })));
  return cables.flatMap(c => (c.tag ? texts.filter(({ box }) => c.tag!.box.y < box.y + box.h && box.y < c.tag!.box.y + c.tag!.box.h && apart(c.tag!.box, box) < tokens.edgeLabel.air).map(t => `"${t.text}" "${c.label}"`) : []));
};
test('a label is not read as part of the title beside it, whatever the object', () => {
  const wrong = names().flatMap(kind => readWith(figureOf(slanting(kind))).map(read => `${kind}: ${read}`));
  assert.deepEqual(wrong, []);
});
