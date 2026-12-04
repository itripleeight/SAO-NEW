import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WrapOrderError, buildOrder, menuPrices, plateFor, resolvePlateCatalog } from '../wrap.js';
import { PLATE_FIXTURES, PLATE_LISTS } from './fixtures.js';

const fries = resolvePlateCatalog(PLATE_FIXTURES.fries, PLATE_LISTS);
const half = resolvePlateCatalog(PLATE_FIXTURES.half, PLATE_LISTS, { half: true });
const options = { locationId: 'LMF4W6WW67SV9', prepMinutes: 15 };
const modifierIds = (order) => order.line_items[0].modifiers.map(({ catalog_object_id: id }) => id);

test('finds the plate options, with Medium as the base size', () => {
  assert.equal(fries.baseSize, 'medium');
  assert.equal(fries.groups.protein.ids.beef, 'PPROTEIN-2');
  assert.equal(fries.groups.veggies.ids.cucumber, 'PTOPPINGS-7');
  assert.equal(fries.groups.veggies.none, null);
  assert.deepEqual(
    half.groups.sides.map(({ ids }) => ids.fries),
    ['FIRST-1', 'SECOND-1']
  );
});

test('prices a plate in cents', () => {
  const menu = menuPrices(fries, 'LMF4W6WW67SV9');
  assert.equal(menu.base, 1299);
  assert.equal(menu.prices.size.large, 400);
  assert.equal(menu.prices.protein.gyro, 130);
  assert.equal(menuPrices(half, 'LMF4W6WW67SV9').prices.sides, undefined);
});

test('builds a plate order, with no "no toppings" option to add', () => {
  const order = buildOrder(fries, { protein: 'beef', sauces: ['garlic', 'spicy-mayo'], heat: 'hot' }, options);
  assert.equal(order.line_items[0].catalog_object_id, 'FRIES-REGULAR');
  assert.deepEqual(modifierIds(order), ['PSIZE-0', 'PPROTEIN-2', 'SAUCE-1', 'SAUCE-2', 'SAUCE-6']);
});

test('names both sides of a half and half, in the order they were picked', () => {
  const order = buildOrder(
    half,
    { bases: ['rice', 'fries'], size: 'large', protein: 'chicken', veggies: ['lettuce'], noSauce: true },
    options
  );
  assert.deepEqual(modifierIds(order), ['PSIZE-1', 'FIRST-0', 'SECOND-1', 'PPROTEIN-0', 'PTOPPINGS-0', 'SAUCE-0']);
  assert.throws(() => buildOrder(half, { bases: ['rice'], protein: 'chicken', noSauce: true }, options), /two sides/);
});

test('works out which plate item the bases make', () => {
  assert.equal(plateFor(['poutine']), 'poutine');
  assert.equal(plateFor(['salad', 'rice']), 'half');
  assert.throws(() => plateFor(['poutine', 'fries']), WrapOrderError);
  assert.throws(() => plateFor(['rice', 'fries', 'salad']), WrapOrderError);
  assert.throws(() => plateFor([]), WrapOrderError);
  assert.throws(() => plateFor(['half']), WrapOrderError);
});

test('explains what a half and half is missing', () => {
  const lists = PLATE_LISTS.filter(({ id }) => id !== 'SECOND');
  assert.throws(() => resolvePlateCatalog(PLATE_FIXTURES.half, lists, { half: true }), /Second Side \(Rice, Fries, Garden Salad\)/);
});
