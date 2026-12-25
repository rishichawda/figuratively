import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { openBrowser } from '../src/lint/browser.ts';
import { contrastGate, contrastPairs } from '../src/lint/contrast.ts';
import { geometry } from '../src/lint/geometry.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { fills } from '../src/motion/fills.ts';
import { timeline } from '../src/motion/timeline.ts';
import { renderSvg } from '../src/render/svg.ts';
import { parseSpec } from '../src/spec/load.ts';
import { contrast } from '../src/theme/color.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };

type Edge = { from: string; to: string; line?: string; turn?: string; show?: boolean; label?: string };
type Cells = Record<string, { col: number; row: number }>;
const across = (ids: string[]): Cells => Object.fromEntries(ids.map((id, i) => [id, { col: i, row: 0 }]));
const down = (ids: string[]): Cells => Object.fromEntries(ids.map((id, i) => [id, { col: 0, row: i }]));
/** Plain objects joined as asked; in a row unless told otherwise, in one column when narrow. */
const figure = (ids: string[], edges: Edge[], { wide = across(ids), narrow = { at: down(ids) }, groups = [], motion = 'none' }: { wide?: Cells; narrow?: object; groups?: object[]; motion?: string } = {}) => ({
  meta: { id: 'arrows', title: 'Arrows', alt: 'Objects joined by arrows.', themes: ['light', 'dusk'], motion },
  nodes: ids.map(id => ({ id, kind: 'browser', title: id.toUpperCase(), lines: [] as string[] })),
  edges: edges.map(e => ({ label: 'x', ...e })),
  groups,
  layout: { wide, narrow },
});

test('a connection names its line, and only one of the three', () => {
  for (const line of ['cable', 'arrow', 'dashed']) assert.equal(parseSpec(figure(['a', 'b'], [{ from: 'a', to: 'b', line }])).edges[0]!.line, line);
  assert.throws(() => parseSpec(figure(['a', 'b'], [{ from: 'a', to: 'b', line: 'dotted' }])), { name: 'SpecError', message: /line/ });
});
test('members of a stack need the same lines', () => {
  const s = figure(['a', 'b', 'c'], [{ from: 'a', to: 'b', line: 'arrow' }, { from: 'a', to: 'c' }], {
    wide: { a: { col: 0, row: 0.5 }, b: { col: 1, row: 0 }, c: { col: 1, row: 1 } },
    narrow: { stacks: [{ id: 's', members: ['b', 'c'], title: 'Both', lines: [] }], at: down(['a', 's']) },
  });
  assert.throws(() => parseSpec(s), { name: 'SpecError', message: /same cables and lines/ });
  s.edges[1]!.line = 'arrow';
  assert.deepEqual(lint(parseSpec(s)), []);
  assert.equal(figureOf(parseSpec(s), 'light', 'narrow').spec.edges[0]!.line, 'arrow');
});

type Placed = ReturnType<typeof figureOf>['cables'][number];
const routed = (s: object, variant: 'wide' | 'narrow' = 'wide') => figureOf(parseSpec(s), 'light', variant).cables;
const INWARD = { left: [1, 0], right: [-1, 0], top: [0, 1], bottom: [0, -1] } as const;
/** How far the tip stops from the target, and how far it strays sideways. */
const short = (c: Placed) => {
  const [x, y] = INWARD[c.toSide];
  const [dx, dy] = [c.to.x - c.arrow!.tip.x, c.to.y - c.arrow!.tip.y];
  return [dx * x + dy * y, Math.abs(dx * y) + Math.abs(dy * x)].map(n => Math.round(n * 100) / 100);
};
const numbers = (d: string) => [...d.matchAll(/-?[\d.]+/g)].map(m => Number(m[0]));

test('a head stops 5 px short of its target on every side, and the line starts 6 px off', () => {
  const at = { a: { col: 1, row: 1 }, r: { col: 2, row: 1 }, l: { col: 0, row: 1 }, t: { col: 1, row: 0 }, b: { col: 1, row: 2 } };
  const cables = routed(figure(['a', 'r', 'l', 't', 'b'], ['r', 'l', 't', 'b'].map((to, i) => ({ from: 'a', to, line: i % 2 ? 'dashed' : 'arrow' })), { wide: at }));
  assert.deepEqual(cables.map(c => c.toSide), ['left', 'right', 'bottom', 'top']);
  for (const c of cables) {
    assert.deepEqual(short(c), [5, 0], c.id);
    const [x, y] = numbers(c.d);
    assert.equal(Math.round(Math.hypot(x! - c.from.x, y! - c.from.y) * 100) / 100, 6, c.id);
  }
});
/** The point where the last straight stretch begins, read off the path. */
const bend = (d: string): number[] => {
  const ends = [[0, 0]];
  for (const [, letter, rest] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const n = numbers(rest!);
    const [x, y] = ends.at(-1)!;
    ends.push(letter === 'H' ? [n[0]!, y!] : letter === 'V' ? [x!, n[0]!] : n.slice(-2));
  }
  return ends.at(-2)!;
};
test('the last stretch is straight for the length of the head', () => {
  const shapes = {
    direct: routed(figure(['a', 'b', 'c'], [{ from: 'a', to: 'c', line: 'arrow' }], { wide: { a: { col: 0, row: 0 }, b: { col: 0, row: 1 }, c: { col: 1, row: 1 } } })),
    turning: routed(figure(['a', 'b'], [{ from: 'a', to: 'b', line: 'arrow', turn: 'across-down' }], { wide: { a: { col: 0, row: 0 }, b: { col: 1, row: 1 } } })),
    round: routed(figure(['a', 'b', 'c'], [{ from: 'c', to: 'a', line: 'dashed' }]), 'narrow'),
  };
  for (const [name, [c]] of Object.entries(shapes)) {
    const [x, y] = INWARD[c!.toSide];
    const [bx, by] = bend(c!.d);
    const { tip } = c!.arrow!;
    assert.ok(Math.abs((tip.x - bx!) * y) + Math.abs((tip.y - by!) * x) < 0.02, `${name}: ${c!.d}`);
    assert.ok((tip.x - bx!) * x + (tip.y - by!) * y >= 17 - 0.02, `${name}: ${c!.d}`);
  }
});
test('an arrow that goes round leaves its head room beside the target', () => {
  const [c] = routed(figure(['a', 'b', 'c'], [{ from: 'c', to: 'a', line: 'arrow' }]), 'narrow');
  const x = Number(/Q([\d.]+)/.exec(c!.d)![1]);
  assert.ok(Math.abs(x - c!.to.x) >= 5 + 17 + 16, c!.d);
});
test('arrows that leave a group and go round run as far from the page edge as cables', () => {
  const lanes = (line: string) => {
    const s = figure(['a', 'b', 'c', 'd', 'e'], ['c', 'd', 'e'].map(to => ({ from: 'g', to, line })), {
      wide: { a: { col: 0, row: 0 }, b: { col: 0, row: 1 }, c: { col: 1, row: 0 }, d: { col: 1, row: 1 }, e: { col: 1, row: 2 } },
      groups: [{ id: 'g', title: 'group', members: ['a', 'b'] }],
    });
    // text makes the group wider than what is drawn in it
    s.nodes[0]!.lines = ['cuts it to a good length'];
    assert.deepEqual(lint(parseSpec(s)), []);
    return routed(s, 'narrow').slice(1).map(c => Number(/Q([\d.]+)/.exec(c.d)![1]));
  };
  assert.deepEqual(lanes('arrow'), lanes('cable'));
});
test('dashes start and end full, three at least', () => {
  for (const [name, variant] of [['short', 'narrow'], ['long', 'wide']] as const) {
    const [c] = routed(figure(['a', 'b'], [{ from: 'a', to: 'b', line: 'dashed' }]), variant);
    const { dashes, length } = c!.arrow!;
    const [on, off] = dashes!;
    const count = (length + off!) / (on! + off!);
    assert.ok(Math.abs(count - Math.round(count)) < 0.01 && count > 2.9, `${name}: ${count} dashes`);
    assert.ok(on! > off! && off! > 4, `${name}: ${dashes}`);
  }
  assert.equal(routed(figure(['a', 'b'], [{ from: 'a', to: 'b', line: 'arrow' }]))[0]!.arrow!.dashes, undefined);
});
test('an arrow and its return are two lines with their heads apart', () => {
  const [out, back] = routed(figure(['a', 'b'], [{ from: 'a', to: 'b', line: 'arrow' }, { from: 'b', to: 'a', line: 'dashed' }]));
  assert.ok(Math.abs(out!.to.y - back!.to.y) >= 18 + 4);
  assert.deepEqual([out!.toSide, back!.toSide], ['left', 'right']);
});
test('a label fits beside an arrow with a return wherever it fits beside two cables', () => {
  const pair = (line: string) => figure(['a', 'b', 'c'], [{ from: 'b', to: 'a', line, show: true, label: 'goes on' }, { from: 'a', to: 'b', line }],
    { wide: { a: { col: 1, row: 0 }, b: { col: 2, row: 2 }, c: { col: 2, row: 0 } } });
  for (const line of ['cable', 'arrow', 'dashed']) assert.deepEqual(lint(parseSpec(pair(line))), [], line);
});
test('a turn leaves an arrow room to straighten before its head', () => {
  for (const line of ['arrow', 'dashed']) {
    // half a row down leaves a cable a shorter leg than this
    const s = figure(['a', 'b', 'c'], [{ from: 'a', to: 'b', line, turn: 'across-down' }], { wide: { a: { col: 0, row: 0 }, b: { col: 1, row: 0.5 }, c: { col: 2, row: 0 } } });
    const f = figureOf(parseSpec(s));
    const [c] = f.cables;
    assert.ok(Math.abs(c!.to.x - c!.from.x) >= 38 && Math.abs(c!.to.y - c!.from.y) >= 38, c!.d);
    assert.deepEqual(lint(parseSpec(s)), []);
  }
});
test('a label sits beside its arrow as readily as beside a cable', () => {
  for (const line of ['cable', 'arrow', 'dashed']) {
    const s = parseSpec(figure(['a', 'b'], [{ from: 'a', to: 'b', line, show: true, label: 'try again' }]));
    const [c] = figureOf(s, 'light', 'narrow').cables;
    const { box } = c!.tag!;
    assert.ok(Math.abs(box.y + box.h / 2 - (c!.from.y + c!.to.y) / 2) < 1, `${line}: beside the middle`);
  }
});
test('a shown label keeps clear of the head', () => {
  for (const line of ['arrow', 'dashed']) {
    const s = figure(['a', 'b'], [{ from: 'a', to: 'b', line, show: true, label: 'try again' }]);
    assert.deepEqual(lint(parseSpec(s)), []);
    for (const variant of ['wide', 'narrow'] as const) {
      const [c] = routed(s, variant);
      const { box } = c!.tag!;
      const head = c!.end;
      const gap = Math.max(box.x - head.x - head.w, head.x - box.x - box.w, box.y - head.y - head.h, head.y - box.y - box.h);
      assert.ok(gap >= 4 - 0.01, `${line} ${variant}: ${gap}`);
    }
  }
});

/** The drawing of one connection. */
const drawn = (svg: string, id: string) => new RegExp(`<g id="${id.replace('.', '\\.')}"[\\s\\S]*?(?=\\n)`).exec(svg)![0];

test('an arrow is drawn 4 px wide in the second text colour, with a full or an open head', async () => {
  for (const theme of ['light', 'dusk'] as const) {
    const svg = await renderSvg(parseSpec(figure(['a', 'b', 'c'], [{ from: 'a', to: 'b', line: 'arrow' }, { from: 'b', to: 'c', line: 'dashed' }])), theme);
    const { sub } = tokens[theme];
    const [solid, dashed] = [drawn(svg, 'edge-a.b'), drawn(svg, 'edge-b.c')];
    for (const g of [solid, dashed]) {
      assert.match(g, new RegExp(`fill="none" stroke="${sub}" stroke-width="4"`));
      assert.doesNotMatch(g, /<rect|<mask/);
    }
    assert.match(solid, new RegExp(`Z" fill="${sub}"`));
    assert.doesNotMatch(solid, /dasharray/);
    assert.match(dashed, /stroke-dasharray="[\d.]+ [\d.]+"/);
    assert.doesNotMatch(dashed, /Z"/);
  }
});
test('an arrow leaves no piece of wall at an open container', async () => {
  const at = (line: string) => renderSvg(parseSpec(figure(['a', 'b'], [{ from: 'a', to: 'g', line }], { groups: [{ id: 'g', title: 'group', members: ['b'], container: 'brackets' }] })), 'light');
  assert.match(await at('cable'), /group-g\.port-1/);
  for (const line of ['arrow', 'dashed']) assert.doesNotMatch(await at(line), /\.port-/);
});
test('the moving colour of an arrow stands out from its line and from every ground', () => {
  const roles = ['client', 'lb', 'app', 'cache', 'db'];
  const ids = roles.map((_, i) => `n${i}`);
  const s = parseSpec({ ...figure(['a', ...ids], ids.map(to => ({ from: 'a', to: `g${to}`, line: 'arrow' })), { motion: 'flow',
    wide: { a: { col: 0, row: 2 }, ...Object.fromEntries(ids.map((id, i) => [id, { col: 1, row: i }])) },
    groups: ids.map((id, i) => ({ id: `g${id}`, title: roles[i], members: [id], role: roles[i] })) }) });
  for (const theme of ['light', 'dusk'] as const) {
    const f = figureOf(s, theme);
    const colours = fills(f.spec, f.layout, f.palette);
    assert.equal(new Set(colours.values()).size, roles.length, 'each role keeps its own hue');
    for (const [id, colour] of colours) {
      assert.ok(contrast(colour, f.palette.sub) >= tokens.lint.flow, `${theme} ${id} ${colour} on the line`);
      for (const ground of [f.palette.page, f.palette.zone, ...Object.values(f.palette.groupFill)]) assert.ok(contrast(colour, ground) >= tokens.lint.mark, `${theme} ${id} ${colour} on ${ground}`);
    }
    assert.deepEqual(contrastGate(f), []);
    const pairs = contrastPairs(f);
    assert.ok(pairs.some(p => p.id === 'arrow' && p.fg === f.palette.sub && p.bg === f.palette.page));
    assert.ok(pairs.some(p => p.id.endsWith('.fill') && p.bg === f.palette.sub && p.floor === tokens.lint.flow));
    assert.ok(!pairs.some(p => p.id === 'cable'), 'no cable, no cable colour to check');
  }
});
test('a head off its target is a finding', () => {
  const f = figureOf(parseSpec(figure(['a', 'b'], [{ from: 'a', to: 'b', line: 'arrow' }])));
  assert.deepEqual(geometry(f), []);
  f.cables[0]!.arrow!.tip.x -= 4;
  assert.deepEqual(geometry(f).map(x => x.message), ['the head of edge-a.b is off its target']);
});
test('a moving arrow colours its line and its head, and nothing beside them', async t => {
  if (!(await openBrowser().then(async b => (await b.close(), true), () => false))) return t.skip('no installed Chrome');
  const browser = await openBrowser();
  try {
    for (const line of ['arrow', 'dashed']) {
      const s = parseSpec(figure(['a', 'b'], [{ from: 'a', to: 'b', line }], { motion: 'flow' }));
      const f = figureOf(s);
      const [c] = f.cables;
      const colour = [...fills(f.spec, f.layout, f.palette).values()][0]!;
      const cue = timeline(s).cues.find(q => q.kind === 'cable')!;
      const page = await browser.newPage({ viewport: { width: Math.ceil(f.layout.width), height: Math.ceil(f.layout.height) } });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.setContent(`<style>body{margin:0}svg{display:block}</style>${await renderSvg(s, 'light')}`);
      const seen = async (percent: number) => {
        await page.evaluate(([ms]) => { for (const a of (globalThis as any).document.getAnimations()) { a.pause(); a.currentTime = ms; } }, [(percent / 100) * timeline(s).seconds * 1000] as const);
        const png = PNG.sync.read(await page.screenshot());
        const count = (hex: string) => {
          const want = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
          const { x, y, w, h } = c!.end;
          const tally = { line: 0, head: 0, beside: 0 };
          for (let py = 0; py < png.height; py++) for (let px = Math.ceil(c!.from.x); px < c!.to.x; px++) {
            const at = (py * png.width + px) * 4;
            if (!want.every((v, i) => Math.abs(v - png.data[at + i]!) < 3)) continue;
            const head = px >= x - 1 && px <= x + w + 1 && py >= y - 1 && py <= y + h + 1;
            tally[head ? 'head' : Math.abs(py - c!.from.y) <= 3 ? 'line' : 'beside']++;
          }
          return tally;
        };
        return { moving: count(colour), resting: count(f.palette.sub) };
      };
      const before = await seen(Math.max(0, cue.start - 1));
      assert.deepEqual(before.moving, { line: 0, head: 0, beside: 0 }, line);
      assert.ok(before.resting.line > 50 && before.resting.head > 20, `${line} ${JSON.stringify(before)}`);
      const lit = await seen(cue.start + 0.9 * (cue.end - cue.start));
      assert.ok(lit.moving.line > 50 && lit.moving.head > 20, `${line} ${JSON.stringify(lit)}`);
      assert.equal(lit.moving.beside, 0, line);
      assert.ok(lit.resting.line + lit.resting.head < 10, `${line} ${JSON.stringify(lit)}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
