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
  assert.ok(geometry(f).some(x => x.ids.includes('client') && /canvas/.test(x.message)));
});
test('a cable end off its target is a geometry finding', () => {
  const f = lab();
  f.cables[0]!.to.x -= 30;
  assert.ok(geometry(f).some(x => x.ids.includes('edge-client.lb')));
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
