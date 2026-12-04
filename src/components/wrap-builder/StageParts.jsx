import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IngredientPiece } from './IngredientArt';
import { seededRandom } from './geometry';

// Pieces shared by the wrap and plate stages: both are a 500 x 500 SVG on the same dark board.

const pieceVariants = {
  hidden: { opacity: 0, scale: 1.9, y: -52 },
  shown: (delay) => ({
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 380, damping: 19, mass: 0.8, delay },
  }),
  gone: (delay) => ({
    opacity: 0,
    scale: 1.35,
    y: -28,
    transition: { duration: 0.22, delay: delay * 0.35 },
  }),
};

// One ingredient's pieces. They drop on in a sweep and lift off when removed.
export const FillingLayer = ({ ingredient, layout = ingredient.layout, delay, reduceMotion }) => (
  <motion.g initial={reduceMotion ? false : 'hidden'} animate="shown" exit="gone">
    <g filter="url(#wb-piece-shadow)">
      {layout.map((piece) => (
        <g key={piece.key} transform={`translate(${piece.x.toFixed(1)} ${piece.y.toFixed(1)})`}>
          <motion.g variants={pieceVariants} custom={delay + piece.delay}>
            <g transform={`rotate(${piece.rotate.toFixed(1)}) scale(${piece.scale.toFixed(2)})`}>
              <IngredientPiece id={ingredient.id} variant={piece.variant} />
            </g>
          </motion.g>
        </g>
      ))}
    </g>
  </motion.g>
);

const STEAM_PATH = 'M0,0 C-7,-9 7,-17 0,-27 C-7,-37 6,-45 0,-54';

export const Steam = ({ x, y, spread }) => (
  <motion.g
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    filter="url(#wb-steam)"
    pointerEvents="none"
  >
    {[-1, 0, 1].map((offset, i) => (
      <g key={offset} transform={`translate(${x + (offset * spread) / 2} ${y})`}>
        <motion.path
          d={STEAM_PATH}
          fill="none"
          stroke="#FFF8EC"
          strokeWidth="5"
          strokeLinecap="round"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: [0, 0.55, 0], y: [10, -8, -30] }}
          transition={{ duration: 2.8, repeat: Infinity, delay: i * 0.9, ease: 'easeOut' }}
        />
      </g>
    ))}
  </motion.g>
);

const SPARKLE = 'M0,-8 C1,-2 2,-1 8,0 C2,1 1,2 0,8 C-1,2 -2,1 -8,0 C-2,-1 -1,-2 0,-8 Z';

// A little gold twinkle when something lands, after the "magical world" in the logo.
export const SparkleBurst = ({ seed, area }) => {
  const sparkles = useMemo(() => {
    const rand = seededRandom(seed);
    return Array.from({ length: 7 }, (_, i) => ({
      key: i,
      x: area.x + rand() * area.width,
      y: area.y + rand() * area.height,
      scale: 0.6 + rand() * 0.8,
      delay: 0.2 + rand() * 0.45,
    }));
  }, [seed, area]);

  return (
    <g filter="url(#wb-glow)" pointerEvents="none">
      {sparkles.map((sparkle) => (
        <g key={sparkle.key} transform={`translate(${sparkle.x.toFixed(1)} ${sparkle.y.toFixed(1)})`}>
          <motion.path
            d={SPARKLE}
            fill="#FFE082"
            initial={{ scale: 0, opacity: 0, rotate: 0 }}
            animate={{ scale: [0, sparkle.scale, 0], opacity: [0, 1, 0], rotate: 90 }}
            transition={{ duration: 0.9, delay: sparkle.delay, ease: 'easeOut' }}
          />
        </g>
      ))}
    </g>
  );
};

// A dashed outline where the first thing goes, with the step that starts it.
export const EmptyHint = ({ text, outline }) => {
  const cx = outline.x + outline.width / 2;
  const cy = outline.y + outline.height / 2;
  const pill = text.length * 8.6 + 18;
  return (
    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
      <motion.rect
        {...outline}
        fill="none"
        stroke="#5E3B19"
        strokeWidth="2.5"
        strokeDasharray="8 10"
        strokeLinecap="round"
        opacity="0.7"
        animate={{ strokeDashoffset: [0, -36] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
      />
      {/* A pill behind the words keeps them readable on a photo's busy texture. */}
      <rect x={cx - pill / 2} y={cy - 16} width={pill} height="32" rx="16" fill="#FFF8EC" opacity="0.9" />
      <text x={cx} y={cy + 6} textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="17" fontWeight="600" fill="#5E3B19">
        {text}
      </text>
    </motion.g>
  );
};

// What's on so far, for the caption under the stage's title.
export const captionFor = ({ veggies, sauces, heat, empty }) => {
  const extras = [
    ...veggies.map(({ ingredient }) => ingredient.name),
    ...sauces.map(({ name }) => name),
    ...(heat ? [`${heat.name} heat`] : []),
  ];
  return extras.length ? extras.join(' · ') : empty;
};

const SharedDefs = () => (
  <defs>
    <filter id="wb-blur" x="-20%" y="-60%" width="140%" height="220%">
      <feGaussianBlur stdDeviation="9" />
    </filter>
    <filter id="wb-steam" x="-200%" y="-20%" width="500%" height="140%">
      <feGaussianBlur stdDeviation="2.2" />
    </filter>
    <filter id="wb-glow" x="-100%" y="-100%" width="300%" height="300%">
      <feGaussianBlur stdDeviation="2.2" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
);

// The dark board a stage sits on, with a toast naming what just happened and the stage's title
// and caption along the bottom.
export const StageFrame = ({ label, title, caption, event, className = '', children }) => {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!event) return undefined;
    setToast(event);
    const timer = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(timer);
  }, [event]);

  return (
    <div
      className={`relative overflow-hidden rounded-3xl shadow-xl ${className}`}
      style={{ background: 'radial-gradient(120% 95% at 50% 42%, #5B3B27 0%, #2F1D13 58%, #1D120B 100%)' }}
    >
      <svg viewBox="0 0 500 500" className="h-full w-full" role="img" aria-label={label}>
        <SharedDefs />
        {children}
      </svg>

      <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
        <AnimatePresence mode="wait">
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
              className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-1.5 text-sm font-semibold text-neutral-900 shadow-lg"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: toast.color }} />
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-5 pb-4 pt-12 md:px-6 md:pb-5">
        <p className="font-serif text-lg text-white md:text-xl">{title}</p>
        <p className="mt-0.5 truncate text-xs text-primary-100 md:text-sm">{caption}</p>
      </div>
    </div>
  );
};
