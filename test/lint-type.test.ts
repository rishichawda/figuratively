import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastGate, contrastPairs } from '../src/lint/contrast.ts';
import { figureOf, lint } from '../src/lint/lint.ts';
import { typeGate, typeSizes } from '../src/lint/type.ts';
import { parseSpec } from '../src/spec/load.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };
import { spec } from './helpers.ts';

const lab = () => figureOf(parseSpec(spec()));

test('type is big enough at natural width', () => assert.deepEqual(typeGate(lab(), lab().layout.width), []));
test('type shrinks below the minimum at phone width', () => {
  const found = typeGate(lab(), 360);
  assert.ok(found.length > 0);
  assert.ok(found.every(f => f.gate === 'type' && f.ids.length === 1));
});
test('words count inside an object and under it', () => {
  // a terminal holds its three lines, a service has no place for words
  for (const id of ['node-client.detail-3', 'node-app1.detail-1']) assert.equal(typeSizes(lab()).find(t => t.id === id)!.size, tokens.type.mono.size);
});
test('the lab meets every contrast floor', () => {
  assert.deepEqual(contrastGate(lab()), []);
  const ids = contrastPairs(lab()).map(p => p.id);
  for (const id of ['node-client.title', 'node-client.detail-1', 'node-lb.detail-1', 'group-replicas.title', 'cable']) assert.ok(ids.includes(id), id);
});
test('a pale ink is found', () => {
  const sub = tokens.light.sub;
  tokens.light.sub = '#AAAAAA';
  try {
    const found = lint(parseSpec(spec()));
    assert.ok(found.some(f => f.gate === 'contrast' && /#AAAAAA/.test(f.message)));
  } finally {
    tokens.light.sub = sub;
  }
});

/** Runs `check` while one design token has another value. */
function withToken<T extends object, K extends keyof T>(holder: T, key: K, value: T[K], check: () => void): void {
  const was = holder[key];
  holder[key] = value;
  try {
    check();
  } finally {
    holder[key] = was;
  }
}
const noted = () => ({ ...spec(), notes: [{ node: 'redis', text: 'Kept in memory' }] });

test('lint holds every kind of text to the minimum size', () => {
  for (const [kind, id] of [['title', 'node-client.title'], ['sub', 'node-client.line-1'], ['group', 'group-replicas.title'], ['note', 'note-1.line-1']] as const)
    withToken(tokens.type[kind], 'size', 12, () => assert.ok(lint(parseSpec(noted())).some(f => f.gate === 'type' && f.ids.includes(id)), id));
});
test('lint reports a title and the line under it that stand on each other', () => {
  withToken(tokens.type.title, 'line', 13, () => assert.ok(lint(parseSpec(spec())).some(f => f.gate === 'geometry' && f.ids.includes('client'))));
});
test('lint reports a group title too close to the members under it', () => {
  withToken(tokens.space, 'titleInset', 24, () => assert.ok(lint(parseSpec(spec())).some(f => f.gate === 'spacing' && f.ids.includes('replicas'))));
});
test('a pale ink of the dusk theme is found in a dusk figure', () => {
  const dusk = spec();
  dusk.meta.themes = ['dusk'];
  withToken(tokens.dusk, 'sub', '#555555', () => assert.ok(lint(parseSpec(dusk)).some(f => f.gate === 'contrast' && /^dusk theme, .*#555555/.test(f.message))));
});
test('a pale cable is found', () => {
  withToken(tokens.light, 'cable', '#DDDDDD', () => assert.ok(lint(parseSpec(spec())).some(f => f.gate === 'contrast' && f.ids.includes('cable'))));
});
test('pale text and a pale number of a note are found', () => {
  for (const [key, id] of [['noteInk', 'note-1.line-1'], ['noteMark', 'note-1.number']] as const)
    withToken(tokens.light, key, '#DDDDDD', () => assert.ok(lint(parseSpec(noted())).some(f => f.gate === 'contrast' && f.ids.includes(id)), id));
});
test('a moving cable too close to its resting colour is found', () => {
  // a cable into a group without a role fills in the ink
  const flow = parseSpec({
    meta: { id: 'f', title: 't', alt: 'a', themes: ['light'], motion: 'flow' },
    nodes: ['a', 'b', 'c'].map(id => ({ id, kind: 'database', title: id.toUpperCase(), lines: [], detail: [id] })),
    edges: [{ from: 'a', to: 'g', label: 'copy' }], groups: [{ id: 'g', title: 'Group', members: ['b', 'c'] }],
    layout: { wide: { a: { col: 0, row: 0.5 }, b: { col: 1, row: 0 }, c: { col: 1, row: 1 } } },
  });
  withToken(tokens.light, 'ink', '#6E7A90', () =>
    assert.ok(lint(flow).some(f => f.gate === 'contrast' && f.ids.includes('edge-a.g.fill') && f.message.includes(`on ${tokens.light.cable}`))));
});
