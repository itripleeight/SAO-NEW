import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, animate, useReducedMotion } from 'framer-motion';
import WrappedShawarma from './WrappedShawarma';
import { HeatLayer, SauceLayer } from './SauceArt';
import { EmptyHint, FillingLayer, SparkleBurst, StageFrame, Steam, captionFor } from './StageParts';
import { BREAD, BREAD_BASE, HOT_SAUCE_COLOR } from './ingredients';
import { BREAD_PHOTO } from './photoPieces';

// The bread is a photo of the real thing, scaled so its rim lands on BREAD's circle.
const BREAD_IMAGE = (() => {
  const scale = BREAD.r / BREAD_PHOTO.r;
  return {
    href: `${import.meta.env.BASE_URL}${BREAD_PHOTO.src}`,
    x: BREAD.cx - BREAD_PHOTO.cx * scale,
    y: BREAD.cy - BREAD_PHOTO.cy * scale,
    size: BREAD_PHOTO.size * scale,
  };
})();

// The roll runs on one 0 → 1 timeline: the first part rolls the bread up from its bottom edge,
// the rest slides the roll to the centre, where the wrapped shawarma takes over.
const ROLL_SHARE = 0.72;
const END_THICKNESS = 72;
const FINAL = { half: 190, thickness: 92 };

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

const rollGeometry = (timeline) => {
  const rolled = easeInOutCubic(Math.min(timeline / ROLL_SHARE, 1));
  const slid = timeline > ROLL_SHARE ? easeOutCubic((timeline - ROLL_SHARE) / (1 - ROLL_SHARE)) : 0;
  const yStart = BREAD.cy + BREAD.r;
  const yEnd = BREAD.cy - BREAD.r + END_THICKNESS / 2;
  const y = yStart + (yEnd - yStart) * rolled;
  const dy = y - BREAD.cy;
  // Once the roll passes the middle it already holds the bread's full width.
  const half = dy <= 0 ? BREAD.r : Math.sqrt(Math.max(BREAD.r ** 2 - dy ** 2, 0));
  const thickness = 16 + (END_THICKNESS - 16) * rolled;

  // Everything above clipY is still lying flat; everything below is inside the roll.
  let clipY = y;
  if (timeline <= 0) clipY = 600;
  if (slid > 0) clipY = 0;

  return {
    clipY,
    y: y + (BREAD.cy - y) * slid,
    half: half + (FINAL.half - half) * slid,
    thickness: thickness + (FINAL.thickness - thickness) * slid,
  };
};

// The roll wears the bread photo's own texture, shaded like a cylinder.
const RolledBread = ({ y, half, thickness }) => {
  const width = Math.max(half * 2, thickness);
  const left = BREAD.cx - width / 2;
  const top = y - thickness / 2;
  const curl = (x, direction) =>
    `M${x},${top + thickness * 0.18} q${direction * thickness * 0.2},${thickness * 0.32} 0,${thickness * 0.64}`;
  const tube = { x: left, y: top, width, height: thickness, rx: thickness / 2 };

  return (
    <g>
      <ellipse cx={BREAD.cx} cy={y + thickness * 0.55} rx={width / 2 + 4} ry={thickness * 0.3} fill="#120a05" opacity="0.5" filter="url(#wb-blur)" />
      <rect {...tube} fill={BREAD_BASE} />
      <rect {...tube} fill="url(#wb-bread-texture)" />
      <rect {...tube} fill="url(#wb-roll-shade)" />
      {thickness > 26 && (
        <g fill="none" stroke="#7E6440" strokeWidth="1.5" strokeLinecap="round" opacity="0.65">
          <path d={curl(left + thickness * 0.45, -1)} />
          <path d={curl(left + width - thickness * 0.45, 1)} />
        </g>
      )}
    </g>
  );
};

// Owns the roll progress so the 60fps updates only re-render the roll, not every filling.
const RollLayer = ({ mode, reduceMotion, onRolled, onUnrolled }) => {
  const [timeline, setTimeline] = useState(0);

  useEffect(() => {
    if (mode === 'build') setTimeline(0);
    if (mode !== 'rolling' && mode !== 'unrolling') return undefined;

    const rolling = mode === 'rolling';
    const controls = animate(rolling ? 0 : 1, rolling ? 1 : 0, {
      duration: reduceMotion ? 0.01 : 2.3,
      // When unrolling, let the wrapped shawarma fade out first.
      delay: rolling || reduceMotion ? 0 : 0.3,
      ease: 'linear',
      onUpdate: setTimeline,
      onComplete: rolling ? onRolled : onUnrolled,
    });
    return () => controls.stop();
  }, [mode, reduceMotion, onRolled, onUnrolled]);

  const geometry = rollGeometry(timeline);

  return (
    <>
      <defs>
        <clipPath id="wb-roll-clip">
          <rect x="-100" y="-100" width="700" height={geometry.clipY + 100} />
        </clipPath>
      </defs>
      {timeline > 0.001 && mode !== 'done' && <RolledBread {...geometry} />}
    </>
  );
};

const FILLING_AREA = { x: 90, y: 170, width: 320, height: 160 };
const WRAP_AREA = { x: 70, y: 120, width: 380, height: 250 };
const HINT_OUTLINE = { x: 82, y: 198, width: 336, height: 108, rx: 54 };

const StageDefs = () => (
  <defs>
    {/* The bread photo as a fill: lined up with the flat bread for the roll, and centred on
        (0, 0) for the wrapped shawarma, which is drawn around the origin. */}
    {[
      ['wb-bread-texture', BREAD_IMAGE.x, BREAD_IMAGE.y],
      ['wb-bread-texture-centred', BREAD_IMAGE.x - BREAD.cx, BREAD_IMAGE.y - BREAD.cy],
    ].map(([id, x, y]) => (
      <pattern key={id} id={id} patternUnits="userSpaceOnUse" x={x} y={y} width={BREAD_IMAGE.size} height={BREAD_IMAGE.size}>
        <image href={BREAD_IMAGE.href} width={BREAD_IMAGE.size} height={BREAD_IMAGE.size} />
      </pattern>
    ))}
    <linearGradient id="wb-roll-shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#2A170A" stopOpacity="0.65" />
      <stop offset="0.2" stopColor="#2A170A" stopOpacity="0.12" />
      <stop offset="0.42" stopColor="#FFF8E8" stopOpacity="0.22" />
      <stop offset="0.62" stopColor="#2A170A" stopOpacity="0" />
      <stop offset="0.86" stopColor="#2A170A" stopOpacity="0.3" />
      <stop offset="1" stopColor="#1C0F06" stopOpacity="0.7" />
    </linearGradient>
    <radialGradient id="wb-halo">
      <stop offset="0.8" stopColor="#FFB300" stopOpacity="0" />
      <stop offset="0.9" stopColor="#FFB300" stopOpacity="0.2" />
      <stop offset="1" stopColor="#FFB300" stopOpacity="0" />
    </radialGradient>
    <linearGradient id="wb-roll" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#BE8243" />
      <stop offset="0.14" stopColor="#DDAE6C" />
      <stop offset="0.34" stopColor="#F6E0B2" />
      <stop offset="0.58" stopColor="#E8C287" />
      <stop offset="0.86" stopColor="#C68F51" />
      <stop offset="1" stopColor="#9E6731" />
    </linearGradient>
    <linearGradient id="wb-paper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#E4DCCD" />
      <stop offset="0.22" stopColor="#FFFFFF" />
      <stop offset="0.6" stopColor="#F6F1E8" />
      <stop offset="1" stopColor="#D5CABA" />
    </linearGradient>
  </defs>
);

const describe = (protein, veggies, sauces, heat, mode) => {
  if (mode === 'done') return `${protein.wrapName}, rolled and wrapped in paper`;
  const names = [protein, ...veggies.map(({ ingredient }) => ingredient), ...sauces]
    .filter(Boolean)
    .map(({ name }) => name.toLowerCase());
  if (heat) names.push(`${heat.name.toLowerCase()} hot sauce`);
  if (!names.length) return 'An empty flatbread, ready for fillings';
  return `Open flatbread topped with ${names.join(', ')}`;
};

const WrapStage = ({
  protein,
  veggies,
  sauces,
  heat,
  size,
  mode,
  event,
  resetKey,
  onRolled,
  onUnrolled,
  className = '',
}) => {
  const reduceMotion = useReducedMotion();
  const isBuilding = mode === 'build';
  const isEmpty = !protein && !veggies.length && !sauces.length && !heat;

  return (
    <StageFrame
      label={describe(protein, veggies, sauces, heat, mode)}
      title={protein ? `${size === 'large' ? 'Large ' : ''}${protein.wrapName}` : 'Your Shawarma'}
      caption={captionFor({ veggies, sauces, heat, empty: protein ? 'No veggies yet' : 'Start with a protein' })}
      event={event}
      className={className}
    >
      <StageDefs />
      {/* The glow belongs to the open bread; without it the ring would float around nothing. */}
      <motion.circle
        cx={BREAD.cx}
        cy={BREAD.cy}
        r="236"
        fill="url(#wb-halo)"
        animate={{ opacity: isBuilding ? 1 : 0 }}
        transition={{ duration: 0.6 }}
      />

      <g clipPath="url(#wb-roll-clip)">
        <motion.g
          key={`bread-${resetKey}`}
          initial={reduceMotion ? false : { opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <ellipse cx={BREAD.cx} cy={BREAD.cy + 12} rx={BREAD.r} ry={BREAD.r - 6} fill="#0D0704" opacity="0.55" filter="url(#wb-blur)" />
          <image href={BREAD_IMAGE.href} x={BREAD_IMAGE.x} y={BREAD_IMAGE.y} width={BREAD_IMAGE.size} height={BREAD_IMAGE.size} />
        </motion.g>

        <AnimatePresence>
          {isEmpty && isBuilding && <EmptyHint key="hint" text="Choose a protein to start" outline={HINT_OUTLINE} />}
        </AnimatePresence>

        {/* Keyed so "Start over" clears the old fillings at once instead of lifting them off. */}
        <g key={`fillings-${resetKey}`}>
          <AnimatePresence>
            {protein && <FillingLayer key={protein.id} ingredient={protein} delay={0} reduceMotion={reduceMotion} />}
            {veggies.map(({ ingredient, delay }) => (
              <FillingLayer key={ingredient.id} ingredient={ingredient} delay={delay} reduceMotion={reduceMotion} />
            ))}
          </AnimatePresence>
          <AnimatePresence>
            {sauces.map((sauce) => (
              <SauceLayer key={sauce.id} sauce={sauce} />
            ))}
            {heat && <HeatLayer key={heat.id} level={heat} />}
          </AnimatePresence>
        </g>
      </g>

      {!reduceMotion && (
        <AnimatePresence>
          {protein && isBuilding && <Steam key="steam" x={250} y={236} spread={150} />}
          {mode === 'done' && <Steam key="wrap-steam" x={424} y={170} spread={40} />}
        </AnimatePresence>
      )}

      {!reduceMotion && event?.kind === 'add' && isBuilding && (
        <SparkleBurst key={event.id} seed={event.id} area={FILLING_AREA} />
      )}

      <RollLayer mode={mode} reduceMotion={reduceMotion} onRolled={onRolled} onUnrolled={onUnrolled} />

      <AnimatePresence>
        {mode === 'done' && (
          <WrappedShawarma
            key="wrap"
            protein={protein}
            veggies={veggies.map(({ ingredient }) => ingredient)}
            sauceColors={[...sauces.map(({ color }) => color), ...(heat ? [HOT_SAUCE_COLOR] : [])]}
            reduceMotion={reduceMotion}
          />
        )}
      </AnimatePresence>

      {!reduceMotion && mode === 'done' && <SparkleBurst key="done" seed={2018} area={WRAP_AREA} />}
    </StageFrame>
  );
};

export default WrapStage;
