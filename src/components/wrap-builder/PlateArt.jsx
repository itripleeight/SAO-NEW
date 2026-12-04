import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IngredientPiece } from './IngredientArt';
import { BOX_WELL, VEGGIES } from './ingredients';
import { blobPath, seededRandom } from './geometry';

// The beds a plate is served on, drawn into the takeout box's well: fries, rice, salad and
// poutine. Each fills the whole well; a half and half clips two of them to one side each.

const { x0, y0, x1, y1 } = BOX_WELL;
const MID = (x0 + x1) / 2;
const WELL_RECT = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };

const RICE_TONES = ['#F6D77F', '#EEC55B', '#FAE7A6', '#E2B04A', '#F3CF6B'];

const riceGrains = (seed, count, width, height) => {
  const rand = seededRandom(seed);
  return Array.from({ length: count }, () => [
    +(3 + rand() * (width - 6)).toFixed(1),
    +(3 + rand() * (height - 6)).toFixed(1),
    Math.round(rand() * 180),
    RICE_TONES[Math.floor(rand() * RICE_TONES.length)],
  ]);
};

const RICE_COARSE = riceGrains(61, 44, 40, 40);
const RICE_FINE = riceGrains(62, 30, 53, 47);

// Gradients and patterns for the plate art, shared by the stage and the picker thumbnails.
// Rendered once and kept off-screen, like WrapArtDefs.
export const PlateArtDefs = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
    <defs>
      {/* Across a fry's width: browned edges, a paler middle. Three tones for variety. */}
      {[
        ['pb-fry-gold', '#B0661C', '#E39E36', '#F6CB62'],
        ['pb-fry-light', '#BE7A2A', '#EDB24B', '#FADA80'],
        ['pb-fry-deep', '#93541A', '#CC8A30', '#E6B451'],
      ].map(([id, edge, body, middle]) => (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={edge} />
          <stop offset="0.24" stopColor={body} />
          <stop offset="0.5" stopColor={middle} />
          <stop offset="0.78" stopColor={body} />
          <stop offset="1" stopColor={edge} />
        </linearGradient>
      ))}
      {/* Yellow rice: two grain patterns of different sizes, so the repeat doesn't show. */}
      <pattern id="pb-rice" patternUnits="userSpaceOnUse" width="40" height="40">
        <rect width="40" height="40" fill="#DDAE45" />
        {RICE_COARSE.map(([x, y, angle, tone]) => (
          <ellipse key={`${x}${y}`} cx={x} cy={y} rx="4" ry="1.55" fill={tone} transform={`rotate(${angle} ${x} ${y})`} />
        ))}
      </pattern>
      <pattern id="pb-rice-fine" patternUnits="userSpaceOnUse" width="53" height="47" patternTransform="rotate(28)">
        {RICE_FINE.map(([x, y, angle, tone]) => (
          <ellipse key={`${x}${y}`} cx={x} cy={y} rx="3.8" ry="1.45" fill={tone} transform={`rotate(${angle} ${x} ${y})`} />
        ))}
      </pattern>
      {/* Heaped food catches light in the middle and sinks into shadow by the box's walls. */}
      <radialGradient id="pb-mound" cx="0.5" cy="0.45" r="0.62">
        <stop offset="0" stopColor="#FFF6D8" stopOpacity="0.1" />
        <stop offset="0.6" stopColor="#FFF6D8" stopOpacity="0" />
        <stop offset="1" stopColor="#2A1A0A" stopOpacity="0.42" />
      </radialGradient>
      <radialGradient id="pb-gravy" cx="0.42" cy="0.38" r="0.7">
        <stop offset="0" stopColor="#8E5528" />
        <stop offset="0.6" stopColor="#6B3B18" />
        <stop offset="1" stopColor="#4E2A10" />
      </radialGradient>
      {/* White foam: the box's outside, the lid's inside, and the raised panel on top. */}
      <linearGradient id="pb-foam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="0.7" stopColor="#F4F3EF" />
        <stop offset="1" stopColor="#DCD9D1" />
      </linearGradient>
      <linearGradient id="pb-foam-inside" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E2DFD7" />
        <stop offset="0.25" stopColor="#F2F0EA" />
        <stop offset="1" stopColor="#FBFAF7" />
      </linearGradient>
      <radialGradient id="pb-foam-dome" cx="0.5" cy="0.4" r="0.7">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#ECEAE4" />
      </radialGradient>
      <filter id="pb-soft-edge" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
    </defs>
  </svg>
);

// Fries the size they're cut, about 55-95 units long and 14-17 thick against a box 344 units
// across, packed two layers deep so the box reads as full. The lower layer sits in shadow.
const FRY_TONES = ['pb-fry-gold', 'pb-fry-light', 'pb-fry-deep'];

const FRIES = (() => {
  const rand = seededRandom(71);
  return Array.from({ length: 150 }, (_, i) => ({
    key: i,
    x: x0 - 20 + rand() * (x1 - x0 + 40),
    y: y0 - 16 + rand() * (y1 - y0 + 32),
    length: 55 + rand() * 40,
    width: 14 + rand() * 3,
    angle: Math.round(rand() * 180),
    tone: i < 60 ? 'pb-fry-deep' : FRY_TONES[Math.floor(rand() * FRY_TONES.length)],
  }));
})();

const Fry = ({ length, width, tone }) => (
  <g>
    <rect x={-length / 2} y={-width / 2} width={length} height={width} rx={width * 0.3} fill={`url(#${tone})`} />
    {/* Browned tips */}
    <rect x={-length / 2} y={-width / 2} width={width * 1.2} height={width} rx={width * 0.3} fill="#8E5019" opacity="0.3" />
    <rect x={length / 2 - width * 1.2} y={-width / 2} width={width * 1.2} height={width} rx={width * 0.3} fill="#8E5019" opacity="0.24" />
  </g>
);

const FriesBed = () => (
  <g>
    <rect {...WELL_RECT} fill="#7E4A1A" />
    <g filter="url(#wb-thumb-shadow)">
      {FRIES.map((fry) => (
        <g key={fry.key} transform={`translate(${fry.x.toFixed(1)} ${fry.y.toFixed(1)}) rotate(${fry.angle})`}>
          <Fry {...fry} />
        </g>
      ))}
    </g>
    <rect {...WELL_RECT} fill="url(#pb-mound)" />
  </g>
);

const RiceBed = () => (
  <g>
    <rect {...WELL_RECT} fill="url(#pb-rice)" />
    <rect {...WELL_RECT} fill="url(#pb-rice-fine)" />
    <rect {...WELL_RECT} fill="url(#pb-mound)" />
  </g>
);

// Chopped greens, using the lettuce piece so it matches the lettuce topping.
const LEAVES = (() => {
  const rand = seededRandom(83);
  return Array.from({ length: 40 }, (_, i) => ({
    key: i,
    x: x0 - 6 + rand() * (x1 - x0 + 12),
    y: y0 - 6 + rand() * (y1 - y0 + 12),
    rotate: Math.round(rand() * 360),
    scale: 1.6 + rand() * 0.5,
    variant: Math.floor(rand() * 6),
  }));
})();

const SaladBed = () => (
  <g>
    <rect {...WELL_RECT} fill="#4E7C2A" />
    <g filter="url(#wb-thumb-shadow)">
      {LEAVES.map((leaf) => (
        <g key={leaf.key} transform={`translate(${leaf.x.toFixed(1)} ${leaf.y.toFixed(1)}) rotate(${leaf.rotate}) scale(${leaf.scale.toFixed(2)})`}>
          <IngredientPiece id="lettuce" variant={leaf.variant} />
        </g>
      ))}
    </g>
    <rect {...WELL_RECT} fill="url(#pb-mound)" opacity="0.8" />
  </g>
);

// Poutine: the fries under pools of gravy and squeaky cheese curds.
const GRAVY = (() => {
  const rand = seededRandom(97);
  return Array.from({ length: 7 }, (_, i) => ({
    key: i,
    x: x0 + 36 + ((i + 0.5) / 7) * (x1 - x0 - 72) + (rand() - 0.5) * 24,
    y: y0 + 48 + rand() * (y1 - y0 - 96),
    body: blobPath(rand, 40 + rand() * 18, 26 + rand() * 12, { points: 12, wobble: 0.32 }),
    rotate: Math.round(rand() * 360),
  }));
})();

const CURDS = (() => {
  const rand = seededRandom(101);
  return Array.from({ length: 24 }, (_, i) => ({
    key: i,
    x: x0 + 16 + rand() * (x1 - x0 - 32),
    y: y0 + 16 + rand() * (y1 - y0 - 32),
    body: blobPath(rand, 10 + rand() * 4, 8 + rand() * 3, { points: 9, wobble: 0.28 }),
    rotate: Math.round(rand() * 360),
  }));
})();

const PoutineBed = () => (
  <g>
    <FriesBed />
    {GRAVY.map((pool) => (
      <g key={pool.key} transform={`translate(${pool.x.toFixed(1)} ${pool.y.toFixed(1)}) rotate(${pool.rotate})`}>
        <path d={pool.body} fill="url(#pb-gravy)" opacity="0.95" />
        <path d={pool.body} fill="none" stroke="#FFE8C8" strokeWidth="1.6" opacity="0.18" transform="scale(0.7)" />
      </g>
    ))}
    <g filter="url(#wb-thumb-shadow)">
      {CURDS.map((curd) => (
        <path
          key={curd.key}
          d={curd.body}
          fill="#F5EDDB"
          stroke="#D6C59F"
          strokeWidth="0.9"
          transform={`translate(${curd.x.toFixed(1)} ${curd.y.toFixed(1)}) rotate(${curd.rotate})`}
        />
      ))}
    </g>
  </g>
);

const BEDS = { fries: FriesBed, rice: RiceBed, salad: SaladBed, poutine: PoutineBed };

// The plate's base, filling the box's well. Changing it pours the new one in over the old.
export const BaseLayer = ({ bases, reduceMotion }) => {
  const key = bases.map(({ id }) => id).join('+');
  const [first, second] = bases.map(({ id }) => BEDS[id]);

  return (
    <>
      <defs>
        <clipPath id="pb-half-left">
          <rect x={x0} y={y0} width={MID - x0} height={y1 - y0} />
        </clipPath>
        <clipPath id="pb-half-right">
          <rect x={MID} y={y0} width={x1 - MID} height={y1 - y0} />
        </clipPath>
      </defs>
      <AnimatePresence initial={false}>
        {first && (
          <motion.g
            key={key}
            initial={reduceMotion ? false : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3, delay: 0.25 } }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            {second ? (
              <>
                <g clipPath="url(#pb-half-left)">{React.createElement(first)}</g>
                <g clipPath="url(#pb-half-right)">{React.createElement(second)}</g>
                <path d={`M${MID},${y0} V${y1}`} stroke="#2A1A0A" strokeWidth="5" opacity="0.25" filter="url(#pb-soft-edge)" />
              </>
            ) : (
              React.createElement(first)
            )}
          </motion.g>
        )}
      </AnimatePresence>
    </>
  );
};

// Picker thumbnails, in the same 64 x 64 viewBox as the ingredient thumbnails.
const THUMB_FRIES = [[-12, -8, 40, 28, 'pb-fry-gold'], [6, -9, 38, 72, 'pb-fry-light'], [-4, 3, 42, 152, 'pb-fry-deep'], [10, 7, 36, 18, 'pb-fry-gold'], [-11, 11, 34, 106, 'pb-fry-light'], [2, -1, 44, 96, 'pb-fry-gold']];

const ThumbFries = () =>
  THUMB_FRIES.map(([x, y, length, angle, tone]) => (
    <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Fry length={length} width={7.5} tone={tone} />
    </g>
  ));

const LETTUCE = VEGGIES.find(({ id }) => id === 'lettuce');

const THUMBS = {
  fries: ThumbFries,
  rice: () => (
    <g>
      <ellipse cy="4" rx="25" ry="17" fill="url(#pb-rice)" />
      <ellipse cy="4" rx="25" ry="17" fill="url(#pb-mound)" />
    </g>
  ),
  salad: () =>
    LETTUCE.thumb.map(([x, y, rotate, scale, variant]) => (
      <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
        <IngredientPiece id="lettuce" variant={variant} />
      </g>
    )),
  poutine: () => (
    <g>
      <ThumbFries />
      <path d={GRAVY[2].body} fill="url(#pb-gravy)" transform="scale(0.42) rotate(20)" />
      {[[-9, -4], [7, -8], [3, 8], [-4, 10]].map(([x, y]) => (
        <path key={`${x}${y}`} d={CURDS[0].body} fill="#F5EDDB" stroke="#D6C59F" strokeWidth="0.8" transform={`translate(${x} ${y}) scale(0.6)`} />
      ))}
    </g>
  ),
};

export const BaseThumb = ({ base, className = '' }) => {
  const Thumb = THUMBS[base.id];
  return (
    <svg viewBox="-32 -32 64 64" className={className} aria-hidden="true" focusable="false">
      <g filter="url(#wb-thumb-shadow)">
        <Thumb />
      </g>
    </svg>
  );
};
