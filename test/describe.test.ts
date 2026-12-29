import { test } from 'node:test';
import assert from 'node:assert/strict';
import { description } from '../src/render/describe.ts';
import type { Spec } from '../src/spec/types.ts';
import { spec } from './helpers.ts';

const titled = (title: string): string => {
  const s = spec() as Spec;
  s.nodes[0]!.title = title;
  return /## Parts\n\n- (.*?)(?:, |\n)/.exec(description(s))![1]!;
};

test('the description keeps HTML from a spec as text, in every field', () => {
  const bad = '<img src=x onerror=alert(1)>';
  const s = spec() as Spec;
  s.meta.title = s.meta.alt = bad;
  for (const n of s.nodes) { n.title = bad; n.lines = [bad]; }
  for (const g of s.groups ?? []) g.title = bad;
  for (const e of s.edges) e.label = bad;
  s.steps = [{ node: s.nodes[0]!.id, caption: bad }] as Spec['steps'];
  s.notes = [{ node: s.nodes[0]!.id, text: bad }] as Spec['notes'];
  const text = description(s);
  assert.doesNotMatch(text, /</);
  assert.ok(text.includes('&lt;img src=x onerror=alert(1)>'));
});

test('the description keeps Markdown from a spec as text', () => {
  for (const [given, written] of [
    ['[x](javascript:alert(1))', '\\[x](javascript:alert(1))'],
    ['*bold* `code` ~~gone~~', '\\*bold\\* \\`code\\` \\~\\~gone\\~\\~'],
    ['_id and a\\b', '\\_id and a\\\\b'],
    ['AT&amp;T', 'AT&amp;amp;T'],
    ['1. Order placed', '1\\. Order placed'],
    ['- item', '\\- item'],
    ['---', '\\---'],
    ['# heading', '\\# heading'],
    ['> quote', '\\> quote'],
    ['a\nb', 'a b'],
  ]) assert.equal(titled(given!), written, given);
});

test('the description leaves ordinary text as it was written', () => {
  for (const text of ['user_id', 'C#', '1.5 GB', '-5 °C', 'a -> b', 'POST /v1/jobs?x=1', "What's next?"]) assert.equal(titled(text), text);
});
