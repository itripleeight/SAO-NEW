// Creates the "Shawarma Wrap" and the plate items, with the same options as the real Square menu,
// in a Square SANDBOX account, so the builder can be tried end to end without touching real
// orders. Items that are already there are left alone. It only ever talks to the sandbox. Run
// from the project folder:
//
//   npm --prefix functions run seed:sandbox
//
// It reads the sandbox access token from functions/.secret.local (see SQUARE_SETUP.md).
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createSquareClient } from '../square.js';
import { HALF_SIDES, PLATE_ITEMS, PLATE_MENU, WRAP_ITEM_NAME, WRAP_MENU } from '../wrap.js';

const tokenFromFile = () => {
  try {
    const line = readFileSync(new URL('../.secret.local', import.meta.url), 'utf8')
      .split(/\r?\n/)
      .find((entry) => entry.startsWith('SQUARE_ACCESS_TOKEN='));
    return line?.slice('SQUARE_ACCESS_TOKEN='.length).trim();
  } catch {
    return undefined;
  }
};

const token = process.env.SQUARE_ACCESS_TOKEN || tokenFromFile();
if (!token) {
  console.error('Add your Square sandbox access token to functions/.secret.local first (see SQUARE_SETUP.md).');
  process.exit(1);
}

const square = createSquareClient({ token, environment: 'sandbox' });

const { locations = [] } = await square.listLocations();
const location = locations.find(({ status }) => status === 'ACTIVE');
if (!location) {
  console.error('This sandbox account has no active location.');
  process.exit(1);
}

const isMissing = async (name) => !(await square.searchItemsByName(name)).objects?.length;
const needsWrap = await isMissing(WRAP_ITEM_NAME);
const missingPlates = [];
for (const [key, name] of Object.entries(PLATE_ITEMS)) {
  if (await isMissing(name)) missingPlates.push([key, name]);
}
if (!needsWrap && !missingPlates.length) {
  console.log('The wrap and all the plates are already in the sandbox catalog. Nothing to do.');
  process.exit(0);
}

const { currency } = location;
const sauceNames = [WRAP_MENU.sauces.none, ...Object.values(WRAP_MENU.sauces.choices), ...Object.values(WRAP_MENU.heat.choices)];

// Upcharges as they appear on the live menu, in cents. Everything else is free.
const WRAP_UPCHARGES = { Large: 400, 'Beef Shawarma': 149, 'Gyro Meat': 99, Hummus: 149, Tazikiti: 149 };
const PLATE_UPCHARGES = { Large: 400, 'Beef Shawarma': 260, 'Gyro Meat': 130, Hummus: 149, Tazikiti: 149 };

const WRAP_LISTS = [
  { id: '#size', name: 'Choose your size', selection: 'SINGLE', names: Object.values(WRAP_MENU.size.choices) },
  { id: '#protein', name: 'Wrap Protein', selection: 'SINGLE', names: Object.values(WRAP_MENU.protein.choices) },
  {
    id: '#toppings',
    name: 'Choose your Toppings',
    selection: 'MULTIPLE',
    names: [WRAP_MENU.veggies.none, ...Object.values(WRAP_MENU.veggies.choices)],
  },
  { id: '#sauce', name: 'Choose your Sauce', selection: 'MULTIPLE', names: sauceNames },
].map((list) => ({ ...list, upcharges: WRAP_UPCHARGES }));

const PLATE_LISTS = [
  { id: '#plate-size', name: 'Choose your size', selection: 'SINGLE', names: Object.values(PLATE_MENU.size.choices) },
  { id: '#plate-protein', name: 'Plate Protein', selection: 'SINGLE', names: Object.values(PLATE_MENU.protein.choices) },
  { id: '#plate-toppings', name: 'Plate Toppings', selection: 'MULTIPLE', names: Object.values(PLATE_MENU.veggies.choices) },
  { id: '#plate-sauce', name: 'Choose your Sauce', selection: 'MULTIPLE', names: sauceNames },
].map((list) => ({ ...list, upcharges: PLATE_UPCHARGES }));

const SIDE_LISTS = HALF_SIDES.lists.map((name, i) => ({
  id: `#side-${i}`,
  name,
  selection: 'SINGLE',
  names: Object.values(HALF_SIDES.choices),
  upcharges: {},
}));

// Base prices on the live menu, in cents.
const PLATE_PRICES = { fries: 1299, rice: 1299, salad: 1499, poutine: 1499, half: 1399 };

const modifierList = ({ id, name, selection, names, upcharges }) => ({
  type: 'MODIFIER_LIST',
  id,
  present_at_all_locations: true,
  modifier_list_data: {
    name,
    selection_type: selection,
    modifiers: names.map((modifierName, i) => ({
      type: 'MODIFIER',
      id: `${id}-${i}`,
      present_at_all_locations: true,
      modifier_data: { name: modifierName, price_money: { amount: upcharges[modifierName] || 0, currency } },
    })),
  },
});

const item = (id, name, price, lists) => ({
  type: 'ITEM',
  id,
  present_at_all_locations: true,
  item_data: {
    name,
    description: `Sandbox copy of the ${name}, for testing the website builder.`,
    variations: [
      {
        type: 'ITEM_VARIATION',
        id: `${id}-regular`,
        present_at_all_locations: true,
        item_variation_data: {
          item_id: id,
          name: 'Regular',
          pricing_type: 'FIXED_PRICING',
          price_money: { amount: price, currency },
        },
      },
    ],
    modifier_list_info: lists.map(({ id: listId }) => ({ modifier_list_id: listId, enabled: true })),
  },
});

const objects = [];
if (needsWrap) objects.push(...WRAP_LISTS.map(modifierList), item('#wrap', WRAP_ITEM_NAME, 1039, WRAP_LISTS));
if (missingPlates.length) {
  objects.push(...PLATE_LISTS.map(modifierList));
  if (missingPlates.some(([key]) => key === 'half')) objects.push(...SIDE_LISTS.map(modifierList));
  missingPlates.forEach(([key, name]) => {
    objects.push(item(`#plate-${key}`, name, PLATE_PRICES[key], key === 'half' ? [...PLATE_LISTS, ...SIDE_LISTS] : PLATE_LISTS));
  });
}

const { id_mappings: idMappings = [] } = await square.batchUpsertCatalog({
  idempotency_key: randomUUID(),
  batches: [{ objects }],
});
const created = idMappings.filter(({ client_object_id: clientId }) => clientId === '#wrap' || /^#plate-[a-z]+$/.test(clientId));

console.log(`Created ${created.length} item(s) in the sandbox, priced in ${currency}:`);
if (needsWrap) console.log(`  ${WRAP_ITEM_NAME}`);
missingPlates.forEach(([, name]) => console.log(`  ${name}`));
console.log(`Sandbox test orders will go to the "${location.name}" location (${location.id}).`);
