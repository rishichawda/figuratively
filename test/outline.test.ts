import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { HUES, paint, type Hue } from 'figuratively-icons/draw';
import { drawing, names } from '../src/assets.ts';
import { contrast } from '../src/theme/color.ts';
import { outline, outlineOf, PLACES } from '../src/objects/outline.ts';
import tokens from '../src/theme/tokens.json' with { type: 'json' };

const pack = createRequire(import.meta.url)('figuratively-icons/package.json') as { version: string };

test('the data file is made from the installed pack', () => {
  assert.equal(outline.pack, pack.version, 'run npm run outline');
  assert.deepEqual(Object.keys(outline.objects), names());
});

test('every outline is complete and lies on the canvas', () => {
  for (const name of names()) {
    const { box: [x, y, w, h], left, right, top, corner } = outlineOf(name);
    assert.ok(x >= 0 && y >= 0 && x + w <= 144 && y + h <= 144 && w > 0 && h > 0, name);
    for (const [side, size] of [[left, w], [right, w], [top, h]] as const) {
      assert.equal(side.length, PLACES.count, name);
      assert.ok(side.every(v => Number.isInteger(v) && v >= 0 && v < size), name);
    }
    for (let i = 0; i < PLACES.count; i++) assert.ok(left[i]! + right[i]! < w, `${name} at ${i}`);
    assert.ok(corner >= 0 && corner < Math.min(w, h), name);
    const { slots } = drawing(name)!, { ground = [], room = [] } = outlineOf(name);
    assert.deepEqual([ground.length, room.length], [slots.length, slots.length], name);
    slots.forEach((slot, i) => assert.ok(room[i]! > 0 && room[i]! <= slot.max, `${name}, place ${i + 1}: ${room[i]} of ${slot.max}`));
  }
});

test('the role of an object is one whose hue the pack has', () => {
  assert.deepEqual(Object.keys(tokens.roleHue), Object.keys(tokens.light.roles));
  for (const hue of Object.values(tokens.roleHue)) assert.ok(HUES.includes(hue as Hue), hue);
  const has = (name: string) => outlineOf(name).role;
  assert.deepEqual([has('database'), has('person'), has('cache')], ['db', 'client', 'cache']);
});

test('words on a drawing have the contrast text needs, in every theme and hue', () => {
  const low: string[] = [];
  for (const name of names()) for (const [i, slot] of drawing(name)!.slots.entries()) {
    for (const theme of ['light', 'dusk'] as const) for (const hue of [undefined, ...Object.values(tokens.roleHue) as Hue[]]) {
      const ratio = contrast(paint(slot.fill, { theme, hue }), paint(outlineOf(name).ground![i]!, { theme, hue }));
      if (ratio < tokens.lint.text) low.push(`${name} ${i} ${theme} ${hue} ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(low, []);
});

test('words stop where the drawing puts something else', () => {
  // the lock covers the right end of the folder's label
  assert.ok(outlineOf('folder-locked').room![0]! < 80);
  assert.equal(outlineOf('checklist').room![0], drawing('checklist')!.slots[0]!.max);
});

test('a name that every object has is no drawing', () => assert.equal(drawing('constructor'), undefined));
