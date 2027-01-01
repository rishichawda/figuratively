import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawing, names } from '../src/assets.ts';
import { closest, known } from '../src/objects/names.ts';

test('a wrong name leads to the right one', () => {
  for (const [wrong, right] of [['shopping-cart', 'cart'], ['package', 'parcel'], ['bike', 'bicycle'], ['postgres', 'database'], ['user', 'person'], ['databse', 'database']])
    assert.equal(closest(wrong!)[0], right, wrong);
  assert.ok(closest('shopping-cart').length <= 3);
  assert.deepEqual(closest('bike'), ['bicycle']);
  assert.deepEqual(closest('qzxv'), []);
});

test('how a name is written does not matter to its suggestions', () => {
  assert.deepEqual(closest('Shopping Cart'), closest('shopping-cart'));
  assert.deepEqual(closest('shopping_cart'), closest('shopping-cart'));
});

test('names of the language are not objects', () => {
  for (const name of ['constructor', '__proto__', 'toString', '']) {
    assert.equal(known(name), undefined, name);
    assert.ok(Array.isArray(closest(name)));
  }
  assert.equal(known('truck'), 'truck');
});

test('a former name stands for the current one', () => {
  for (const name of names()) for (const former of drawing(name)!.formerly) assert.equal(known(former), name);
});
