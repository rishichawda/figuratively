import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint, figureOf, formatFindings } from '../src/lint/lint.ts';
import { geometry, spacing } from '../src/lint/geometry.ts';
import { cues } from '../src/lint/cues.ts';
import { parseSpec } from '../src/spec/load.ts';
import { spec } from './helpers.ts';

const lab = () => figureOf(parseSpec(spec()));

test('the lab has no findings', () => assert.deepEqual(lint(parseSpec(spec())), []));
test('overlapping objects are geometry findings naming both', () => {
  const f = lab();
  f.layout.nodes.get('app2')!.box.y = f.layout.nodes.get('app1')!.box.y + 10;
  assert.ok(geometry(f).some(x => x.gate === 'geometry' && x.ids.includes('app1') && x.ids.includes('app2')));
});
test('a box off the canvas is a geometry finding', () => {
  const f = lab();
  f.layout.nodes.get('client')!.box.x = -5;
  assert.ok(geometry(f).some(x => x.message === '"client" reaches outside the canvas'));
});
test('a group off the canvas is a geometry finding', () => {
  const f = lab();
  f.layout.groups.get('network')!.box.x = -5;
  assert.ok(geometry(f).some(x => x.message === '"network" reaches outside the canvas'));
});
test('a cable end off its object is a geometry finding', () => {
  for (const [end, by] of [['from', 30], ['to', -30]] as const) {
    const f = lab();
    f.cables[0]![end].x += by;
    assert.ok(geometry(f).some(x => x.message === 'edge-client.lb does not end on "client" and "lb"'), end);
  }
});
test('a label on another or past a side of its box is a geometry finding', () => {
  const moves: Record<string, (labels: { x: number; y: number }[]) => void> = {
    'on the title': l => { l[1]!.y = l[0]!.y; },
    'past the left': l => { l[0]!.x -= 200; },
    'past the right': l => { l[0]!.x += 200; },
  };
  for (const [name, move] of Object.entries(moves)) {
    const f = lab();
    move(f.layout.nodes.get('client')!.labels);
    assert.deepEqual(geometry(f).map(x => x.message), ['a label of "client" collides or leaves its box'], name);
  }
});
test('too little room is a spacing finding', () => {
  const f = lab();
  f.layout.nodes.get('redis')!.box.y = f.layout.nodes.get('postgres')!.box.y - f.layout.nodes.get('redis')!.box.h - 10;
  assert.ok(spacing(f).some(x => x.gate === 'spacing' && x.ids.includes('redis') && x.ids.includes('postgres')));
});
test('blank text is a cue finding, and all findings are listed', () => {
  const s = spec();
  s.nodes[0].title = '  ';
  s.edges[0].label = '';
  const found = lint(parseSpec(s));
  assert.equal(found.filter(x => x.gate === 'cues').length, 2);
  assert.equal(formatFindings(found).split('\n').length, found.length);
  assert.match(formatFindings(found), /^cues: /);
});
test('a figure or a group without a title is a cue finding', () => {
  const s = spec();
  s.meta.title = ' ';
  s.groups[0].title = '';
  assert.deepEqual(lint(parseSpec(s)).map(f => f.message), ['meta.title is empty', 'group "replicas" has no title']);
});
test('a title the font cannot draw is one finding beside the cues', () => {
  const s = spec();
  s.nodes[0].title = '均衡';
  s.edges[0].label = '';
  assert.deepEqual(lint(parseSpec(s)).map(f => `${f.gate}: ${f.message}`),
    ['cues: edge client->lb has no label', 'type: node "client": the font has no glyph for "均", "衡"']);
});
test('an unknown icon is one finding beside the cues', () => {
  const s = spec();
  s.nodes[0] = { id: 'client', kind: 'icon', title: 'Load generator', lines: [], detail: { name: 'no-such-icon' } };
  s.edges[0].label = '';
  assert.deepEqual(lint(parseSpec(s)).map(f => `${f.gate}: ${f.message}`),
    ['cues: edge client->lb has no label', 'type: node "client": there is no Lucide icon "no-such-icon"']);
});
test('a figure without edges or groups passes', () => {
  const s = spec();
  s.edges = []; s.groups = [];
  assert.deepEqual(lint(parseSpec(s)), []);
});
test('a layout that cannot be built is one finding', () => {
  const s = spec();
  s.layout.wide.lb = { col: 2, row: 1.0001 };
  const found = lint(parseSpec(s));
  assert.equal(found.length, 1);
  assert.equal(found[0]!.gate, 'spacing');
  assert.equal(cues(lab()).length, 0);
});
