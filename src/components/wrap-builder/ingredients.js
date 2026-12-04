import { seededRandom } from './geometry';
import { PIECE_PHOTOS } from './photoPieces';

// Geometry for the wrap stage, in its SVG units (the stage viewBox is 500 x 500).
export const BREAD = { cx: 250, cy: 250, r: 205 };
// The bread photo's tone, for wherever a bread-textured fill reaches past the photo's round edge.
export const BREAD_BASE = '#B9A47C';
export const FILLING_BAND = { x0: 82, x1: 418, cy: 252, half: 50 };
// The plate stage's takeout box, in the same units: its outer rim, and the well the food sits in.
export const BOX = { x: 62, y: 178, width: 376, height: 232, rx: 30 };
export const BOX_WELL = { x0: 78, y0: 194, x1: 422, y1: 394, rx: 20 };
// Pieces are drawn at thumbnail-friendly sizes; the stage shows them a bit larger.
const STAGE_SCALE = 1.2;

// Scatter an ingredient along the filling band, left to right, so the pieces land in one sweep.
const layoutPieces = ({ count, seed, variants, rows = 1, size = [0.9, 1.1], spin = 'along' }) => {
  const rand = seededRandom(seed);
  const { x0, x1, cy, half } = FILLING_BAND;

  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.15 + rand() * 0.7) / count;
    // The line of fillings narrows toward the ends, like it does on a real wrap.
    const taper = 1 - Math.abs(t * 2 - 1) ** 3 * 0.55;
    const lane = rows === 2 ? (i % 2 ? 0.5 : -0.5) + (rand() - 0.5) : rand() * 2 - 1;
    const flip = rand() < 0.5 ? 0 : 180;

    return {
      key: i,
      x: x0 + t * (x1 - x0),
      y: cy + lane * half * taper,
      rotate: spin === 'free' ? rand() * 360 : (rand() * 2 - 1) * 30 + flip,
      scale: (size[0] + rand() * (size[1] - size[0])) * STAGE_SCALE,
      variant: Math.floor(rand() * variants),
      delay: i * 0.026 + rand() * 0.05,
    };
  });
};

// Scatter an ingredient over the whole well of the takeout box. Each piece takes a random cell
// of an even grid, so the box fills evenly with no clumps, and they land left to right.
const layoutOnPlate = ({ count, seed, variants, size = [0.9, 1.1], spin = 'free', inset = 16 }) => {
  const rand = seededRandom(seed);
  const { x0, y0, x1, y1 } = BOX_WELL;
  const width = x1 - x0 - inset * 2;
  const height = y1 - y0 - inset * 2;
  const columns = Math.max(1, Math.round(Math.sqrt((count * width) / height)));
  const rows = Math.ceil(count / columns);
  const cells = Array.from({ length: columns * rows }, (_, i) => [i % columns, Math.floor(i / columns)]);
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  return cells.slice(0, count).map(([column, row], i) => {
    const x = x0 + inset + ((column + 0.1 + rand() * 0.8) / columns) * width;
    const y = y0 + inset + ((row + 0.1 + rand() * 0.8) / rows) * height;
    const flip = rand() < 0.5 ? 0 : 180;
    return {
      key: i,
      x,
      y,
      rotate: spin === 'free' ? rand() * 360 : (rand() * 2 - 1) * 30 + flip,
      scale: (size[0] + rand() * (size[1] - size[0])) * STAGE_SCALE,
      variant: Math.floor(rand() * variants),
      delay: ((x - x0) / (x1 - x0)) * 0.55 + rand() * 0.08,
    };
  });
};

// `thumb` entries are [x, y, rotate, scale, variant] inside the picker thumbnail's 64 x 64 viewBox.
// `plateName` is how the plate reads on the summary: "Beef Shawarma on Fries".
export const PROTEINS = [
  {
    id: 'chicken',
    name: 'Chicken',
    wrapName: 'Chicken Shawarma Wrap',
    plateName: 'Chicken Shawarma',
    description: 'Marinated chicken shawarma',
    color: '#DE8E34',
    layout: layoutPieces({ count: 28, seed: 101, variants: 6, rows: 2, size: [0.95, 1.2] }),
    plateLayout: layoutOnPlate({ count: 34, seed: 111, variants: 6, size: [1, 1.25] }),
    thumb: [[-9, -10, -20, 0.62, 0], [10, -7, 24, 0.62, 1], [-9, 9, 12, 0.62, 2], [10, 10, -14, 0.58, 3], [0, 0, 6, 0.64, 4]],
  },
  {
    id: 'beef',
    name: 'Beef',
    wrapName: 'Beef Shawarma Wrap',
    plateName: 'Beef Shawarma',
    description: 'Seasoned beef shawarma',
    color: '#7A3B1C',
    // Real chopped pieces cut from a kitchen photo, so any angle looks natural.
    layout: layoutPieces({ count: 32, seed: 202, variants: PIECE_PHOTOS.beef.length, rows: 2, size: [0.95, 1.2], spin: 'free' }),
    plateLayout: layoutOnPlate({ count: 34, seed: 212, variants: PIECE_PHOTOS.beef.length, size: [0.95, 1.2] }),
    thumb: [[-10, -10, -15, 0.5, 5], [10, -9, 20, 0.5, 6], [-10, 9, 10, 0.5, 10], [10, 10, -18, 0.48, 13], [0, 0, 4, 0.52, 15]],
  },
  {
    id: 'gyro',
    name: 'Gyro',
    wrapName: 'Gyro Wrap',
    plateName: 'Gyro',
    description: 'Classic sliced gyro',
    color: '#9C633F',
    layout: layoutPieces({ count: 22, seed: 303, variants: 6, rows: 2, size: [0.95, 1.15] }),
    plateLayout: layoutOnPlate({ count: 30, seed: 313, variants: 6, size: [1, 1.2] }),
    thumb: [[-8, -10, -14, 0.58, 0], [10, -6, 18, 0.57, 1], [-8, 9, 8, 0.57, 2], [10, 10, -12, 0.54, 3], [0, 0, 4, 0.6, 4]],
  },
];

export const VEGGIES = [
  {
    id: 'lettuce',
    name: 'Lettuce',
    color: '#8BC34A',
    layout: layoutPieces({ count: 13, seed: 404, variants: 6, size: [0.9, 1.15] }),
    plateLayout: layoutOnPlate({ count: 16, seed: 414, variants: 6, size: [0.95, 1.2] }),
    thumb: [[-6, -10, -20, 0.78, 0], [8, -3, 15, 0.78, 3], [-7, 7, 5, 0.78, 4], [7, 11, -10, 0.72, 1]],
  },
  {
    id: 'tomato',
    name: 'Tomatoes',
    color: '#E53935',
    layout: layoutPieces({ count: 8, seed: 505, variants: 2, size: [0.9, 1.1], spin: 'free' }),
    plateLayout: layoutOnPlate({ count: 10, seed: 515, variants: 2, size: [0.95, 1.15] }),
    thumb: [[-9, -7, -20, 0.85, 0], [9, -6, 30, 0.85, 1], [0, 9, 10, 0.85, 0]],
  },
  {
    id: 'onion',
    name: 'Onions',
    color: '#AB47BC',
    layout: layoutPieces({ count: 10, seed: 606, variants: 4, size: [0.85, 1.1], spin: 'free' }),
    plateLayout: layoutOnPlate({ count: 12, seed: 616, variants: 4, size: [0.9, 1.15] }),
    thumb: [[-8, -6, -15, 0.9, 0], [9, -3, 40, 0.9, 1], [-2, 10, 190, 0.9, 2], [1, -2, 120, 0.8, 3]],
  },
  {
    id: 'cucumber',
    name: 'Cucumbers',
    color: '#9CCC65',
    layout: layoutPieces({ count: 8, seed: 707, variants: 2, size: [0.9, 1.05], spin: 'free' }),
    plateLayout: layoutOnPlate({ count: 10, seed: 717, variants: 2, size: [0.95, 1.1] }),
    thumb: [[-9, -7, 0, 0.9, 0], [9, -6, 0, 0.9, 1], [0, 9, 0, 0.95, 0]],
  },
  {
    id: 'pickles',
    name: 'Pickles',
    color: '#9E9D24',
    layout: layoutPieces({ count: 7, seed: 808, variants: 2, size: [0.9, 1.1] }),
    plateLayout: layoutOnPlate({ count: 9, seed: 818, variants: 2, size: [0.95, 1.15] }),
    thumb: [[-6, -10, -25, 0.85, 0], [6, 0, 15, 0.85, 1], [-4, 10, -5, 0.85, 0]],
  },
  {
    id: 'turnips',
    name: 'Turnips',
    color: '#E91E63',
    layout: layoutPieces({ count: 9, seed: 909, variants: 3, size: [0.9, 1.1] }),
    plateLayout: layoutOnPlate({ count: 12, seed: 919, variants: 3, size: [0.95, 1.15] }),
    thumb: [[-6, -11, -30, 0.85, 0], [7, -4, 20, 0.85, 1], [-5, 4, -10, 0.85, 2], [6, 12, 35, 0.85, 0]],
  },
];

export const SIZES = [
  { id: 'regular', name: 'Regular' },
  { id: 'large', name: 'Large' },
];

// Plates come in their own sizes on the Square menu.
export const PLATE_SIZES = [
  { id: 'medium', name: 'Medium' },
  { id: 'large', name: 'Large' },
];

// What a plate is served on. Each one is its own item on the Square menu, and any two of rice,
// fries and salad make a half and half. Poutine comes on its own.
export const PLATE_BASES = [
  { id: 'fries', name: 'Fries', description: 'Crispy fries', color: '#E8B04B' },
  { id: 'rice', name: 'Rice', description: 'Yellow rice', color: '#E3B53F' },
  { id: 'salad', name: 'Salad', description: 'Fresh greens', color: '#7CB342' },
  { id: 'poutine', name: 'Poutine', description: 'Fries, gravy & curds', color: '#8D5A2B', alone: true },
];

// How a plate reads: "Beef Shawarma on Fries", "Chicken Shawarma Poutine", "Gyro on Rice & Fries".
export const plateTitle = (protein, bases) => {
  const meat = protein ? protein.plateName : 'Shawarma';
  if (!bases.length) return `${meat} Plate`;
  if (bases[0].alone) return `${meat} ${bases[0].name}`;
  return `${meat} on ${bases.map(({ name }) => name).join(' & ')}`;
};

// Sauces can be combined, like on the Square menu. `drizzle` sauces are piped across the
// fillings; hummus goes on in dollops.
export const SAUCES = [
  { id: 'garlic', name: 'Garlic', color: '#FFFDF4', edge: '#E2D5BA', style: 'drizzle', seed: 11, amplitude: 34, waves: 7 },
  { id: 'spicy-mayo', name: 'Spicy Mayo', color: '#F5A16C', edge: '#D97A45', style: 'drizzle', seed: 22, amplitude: 27, waves: 8 },
  { id: 'tahini', name: 'Tahini', color: '#E4CA9C', edge: '#C4A16A', style: 'drizzle', seed: 33, amplitude: 39, waves: 6 },
  { id: 'hummus', name: 'Hummus', color: '#E7CC98', edge: '#C9A56A', style: 'dollop', seed: 44 },
  { id: 'tzatziki', name: 'Tzatziki', color: '#F4F8EC', edge: '#C8D6B3', style: 'drizzle', seed: 55, amplitude: 31, waves: 7, specks: '#6E9F3A' },
];

// Hot sauce on the Square menu is measured in drops and lines, so that is what the stage draws.
export const HEAT_LEVELS = [
  { id: 'mild', name: 'Mild', detail: '4 drops', drops: 4 },
  { id: 'one-line', name: 'One line', detail: '1 line', lines: 1 },
  { id: 'medium', name: 'Medium', detail: '2 lines', lines: 2 },
  { id: 'hot', name: 'Hot', detail: '4 lines', lines: 4 },
  { id: 'extra-hot', name: 'Extra hot', detail: '6 lines', lines: 6 },
  { id: 'suicide', name: 'Suicide', detail: '8 lines', lines: 8 },
];

export const HOT_SAUCE_COLOR = '#C62828';
