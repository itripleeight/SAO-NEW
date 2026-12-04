// A catalog shaped like the live "Shawarma Wrap": sizes, protein, toppings and sauces as
// modifier lists, plus an "Extra Sauce" list that also has a Hummus option, to make sure the
// right one is used.
export const money = (amount) => ({ amount, currency: 'CAD' });

const modifierList = (id, name, options) => ({
  type: 'MODIFIER_LIST',
  id,
  modifier_list_data: {
    name,
    modifiers: options.map(([optionName, amount = 0], i) => ({
      type: 'MODIFIER',
      id: `${id}-${i}`,
      modifier_data: { name: optionName, price_money: money(amount) },
    })),
  },
});

export const LISTS = [
  modifierList('SIZE', 'Choose your size', [['Regular'], ['Large', 400]]),
  modifierList('PROTEIN', 'Wrap Protein', [['Chicken Shawarma'], ['Falafel'], ['Gyro Meat', 99], ['Beef Shawarma', 149]]),
  modifierList('TOPPINGS', 'Choose your Toppings', [
    ['Naked (no toppings)'], ['ALL TOPPINGS'], ['Lettuce'], ['Tomato'], ['Onions'], ['Pickles'], ['Turnips'], ['Black Olives'], ['Cucumbers'],
  ]),
  modifierList('SAUCE', 'Choose your Sauce', [
    ['No Sauce'], ['Garlic Sauce'], ['Spicy Mayo'], ['Mild (4 drops Hot)'], ['One line Hot Sauce'], ['Medium (2 lines hot)'],
    ['Hot (4 lines hot)'], ['Extra hot (6 lines hot)'], ['Suicide (8 lines hot)'], ['Tahini'], ['Hummus', 149], ['Tazikiti', 149],
  ]),
  modifierList('EXTRA', 'Extra Sauce', [['Tazikiti', 149], ['Hummus', 149], ['Extra Garlic sauce on side', 99]]),
];

export const ITEM = {
  type: 'ITEM',
  id: 'WRAP',
  item_data: {
    name: 'Shawarma Wrap',
    variations: [
      {
        type: 'ITEM_VARIATION',
        id: 'WRAP-REGULAR',
        item_variation_data: {
          name: 'Regular',
          price_money: money(1039),
          location_overrides: [{ location_id: 'LMF4W6WW67SV9', price_money: money(1099) }],
        },
      },
    ],
    modifier_list_info: LISTS.map(({ id }) => ({ modifier_list_id: id, enabled: true })),
  },
};

// The plates share their own lists: Medium and Large, the plate proteins and toppings, and the
// same sauce list as the wrap. The half and half adds two side lists with the same options.
export const PLATE_LISTS = [
  modifierList('PSIZE', 'Choose your size', [['Medium'], ['Large', 400]]),
  modifierList('PPROTEIN', 'Plate Protein', [['Chicken Shawarma'], ['Falafel'], ['Beef Shawarma', 260], ['Lamb Shawarma', 360], ['Gyro Meat', 130]]),
  modifierList('PTOPPINGS', 'Plate Toppings', [
    ['Lettuce'], ['Tomato'], ['Onions'], ['Turnips'], ['Pickles'], ['Black Olives'], ['Hot Peppers'], ['Cucumbers'], ['Green Pepper', 99],
  ]),
  LISTS.find(({ id }) => id === 'SAUCE'),
  modifierList('FIRST', 'First Side', [['Rice'], ['Fries'], ['Garden Salad'], ['Greek Salad', 100]]),
  modifierList('SECOND', 'Second Side', [['Rice'], ['Fries'], ['Garden Salad'], ['Greek Salad', 100]]),
];

const plateItem = (id, name, price, listIds) => ({
  type: 'ITEM',
  id,
  item_data: {
    name,
    variations: [{ type: 'ITEM_VARIATION', id: `${id}-REGULAR`, item_variation_data: { name: 'Regular', price_money: money(price) } }],
    modifier_list_info: listIds.map((listId) => ({ modifier_list_id: listId, enabled: true })),
  },
});

const PLATE_SHARED = ['PSIZE', 'PPROTEIN', 'PTOPPINGS', 'SAUCE'];

export const PLATE_FIXTURES = {
  fries: plateItem('FRIES', 'Alley Shawarma on Fries', 1299, PLATE_SHARED),
  rice: plateItem('RICE', 'Alley Shawarma on Rice', 1299, PLATE_SHARED),
  salad: plateItem('SALAD', 'Alley Shawarma on Ice (Salad)', 1499, PLATE_SHARED),
  poutine: plateItem('POUTINE', 'Alley Shawarma Poutine', 1499, PLATE_SHARED),
  half: plateItem('HALF', 'Alley Shawarma on Half and Half', 1399, [...PLATE_SHARED, 'FIRST', 'SECOND']),
};
