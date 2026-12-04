import React, { useEffect, useState } from 'react';
import { AnimatePresence, animate, useReducedMotion } from 'framer-motion';
import { BaseLayer } from './PlateArt';
import { HeatLayer, PLATE_SAUCE_AREA, SauceLayer } from './SauceArt';
import { EmptyHint, FillingLayer, SparkleBurst, StageFrame, Steam, captionFor } from './StageParts';
import { BOX, BOX_WELL, plateTitle } from './ingredients';

// The plate builder's stage: an open takeout box seen from above. The base goes into its well,
// the protein, toppings and sauces land on top, and the lid swings shut to finish.

const BOX_RECT = { x: BOX.x, y: BOX.y, width: BOX.width, height: BOX.height, rx: BOX.rx };
const WELL = { x: BOX_WELL.x0, y: BOX_WELL.y0, width: BOX_WELL.x1 - BOX_WELL.x0, height: BOX_WELL.y1 - BOX_WELL.y0, rx: BOX_WELL.rx };
const HINT_OUTLINE = { x: WELL.x + 22, y: WELL.y + 26, width: WELL.width - 44, height: WELL.height - 52, rx: 22 };
const WELL_AREA = { x: WELL.x, y: WELL.y, width: WELL.width, height: WELL.height };
const BOX_AREA = { x: BOX.x - 10, y: BOX.y - 20, width: BOX.width + 20, height: BOX.height + 30 };
const LOGO = `${import.meta.env.BASE_URL}shawarma-alley-logo.png`;

// The lid hinges on the box's back edge. Open, it leans back past upright, so from above it
// shows foreshortened behind the box: a flip of -0.5. Closed, it lies over the box: 1.
const HINGE = BOX.y;
const OPEN = -0.5;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// The tongue on the lid's front edge that tucks into the box's latch.
const LATCH = `M${BOX.x + BOX.width / 2 - 26},${BOX.y + BOX.height - 2} h52 q2,15 -10,15 h-32 q-12,0 -10,-15 Z`;

const LidInside = () => (
  <g>
    <rect {...BOX_RECT} fill="url(#pb-foam-inside)" stroke="#D3D0C7" strokeWidth="1.4" />
    <rect x={BOX.x + 16} y={BOX.y + 16} width={BOX.width - 32} height={BOX.height - 32} rx={BOX.rx - 10} fill="#EFEDE7" stroke="#DCD8CE" strokeWidth="1.2" />
    {/* The ribs moulded into the inside of a foam lid */}
    <g stroke="#E1DDD3" strokeWidth="2" strokeLinecap="round">
      {[0.3, 0.5, 0.7].map((t) => (
        <path key={t} d={`M${BOX.x + 44},${BOX.y + BOX.height * t} H${BOX.x + BOX.width - 44}`} />
      ))}
    </g>
    <path d={LATCH} fill="#F4F2EC" stroke="#D3D0C7" strokeWidth="1.2" />
  </g>
);

const LidOutside = () => (
  <g>
    <rect {...BOX_RECT} fill="url(#pb-foam)" stroke="#D3D0C7" strokeWidth="1.4" />
    <rect x={BOX.x + 18} y={BOX.y + 18} width={BOX.width - 36} height={BOX.height - 36} rx={BOX.rx - 10} fill="url(#pb-foam-dome)" stroke="#E2DFD7" strokeWidth="1.4" />
    <path d={LATCH} fill="url(#pb-foam)" stroke="#D3D0C7" strokeWidth="1.2" />
    {/* A Shawarma Alley sticker seals the box. */}
    <g transform={`translate(${BOX.x + BOX.width / 2} ${BOX.y + BOX.height / 2})`}>
      <circle r="44" fill="#000000" opacity="0.12" cy="3" filter="url(#pb-soft-edge)" />
      <circle r="42" fill="#FFF8E1" stroke="#C9A43A" strokeWidth="3" />
      <circle r="36" fill="none" stroke="#E4CB7A" strokeWidth="1" />
      <image href={LOGO} x="-31" y="-28" width="62" height="54" />
    </g>
  </g>
);

// Owns the lid's swing so its 60fps updates only re-render the lid, not every filling.
const LidLayer = ({ mode, reduceMotion, onClosed, onOpened }) => {
  const [timeline, setTimeline] = useState(mode === 'done' ? 1 : 0);

  useEffect(() => {
    if (mode === 'build') setTimeline(0);
    if (mode !== 'rolling' && mode !== 'unrolling') return undefined;

    const closing = mode === 'rolling';
    const controls = animate(closing ? 0 : 1, closing ? 1 : 0, {
      duration: reduceMotion ? 0.01 : 1.4,
      ease: 'linear',
      onUpdate: setTimeline,
      onComplete: closing ? onClosed : onOpened,
    });
    return () => controls.stop();
  }, [mode, reduceMotion, onClosed, onOpened]);

  const flip = OPEN + (1 - OPEN) * easeInOutCubic(timeline);
  // Edge-on the lid is only a sliver; keep it from vanishing altogether.
  const scale = Math.abs(flip) < 0.015 ? 0.015 : flip;
  // It catches less light as it turns edge-on.
  const shade = (1 - Math.min(Math.abs(flip) / 0.6, 1)) * 0.4;

  return (
    <g transform={`translate(0 ${HINGE}) scale(1 ${scale.toFixed(4)}) translate(0 ${-HINGE})`}>
      {flip < 0 ? <LidInside /> : <LidOutside />}
      {shade > 0.005 && <rect {...BOX_RECT} fill="#2A2118" opacity={shade.toFixed(3)} />}
    </g>
  );
};

const describe = (bases, protein, veggies, sauces, heat, mode) => {
  if (mode === 'done') return `${plateTitle(protein, bases)}, boxed up`;
  if (!bases.length) return 'An empty takeout box, ready for a base';
  const names = [protein, ...veggies.map(({ ingredient }) => ingredient), ...sauces]
    .filter(Boolean)
    .map(({ name }) => name.toLowerCase());
  if (heat) names.push(`${heat.name.toLowerCase()} hot sauce`);
  const base = bases.map(({ name }) => name.toLowerCase()).join(' and ');
  return names.length ? `Open box of ${base} topped with ${names.join(', ')}` : `Open box of ${base}`;
};

const PlateStage = ({
  bases,
  protein,
  veggies,
  sauces,
  heat,
  size,
  mode,
  event,
  resetKey,
  onClosed,
  onOpened,
  className = '',
}) => {
  const reduceMotion = useReducedMotion();
  const isBuilding = mode === 'build';
  let empty = 'Start with a base';
  if (bases.length) empty = protein ? 'No toppings yet' : 'Now pick a protein';

  return (
    <StageFrame
      label={describe(bases, protein, veggies, sauces, heat, mode)}
      title={bases.length || protein ? `${size === 'large' ? 'Large ' : ''}${plateTitle(protein, bases)}` : 'Your Plate'}
      caption={captionFor({ veggies, sauces, heat, empty })}
      event={event}
      className={className}
    >
      <defs>
        <clipPath id="pb-well">
          <rect {...WELL} />
        </clipPath>
      </defs>

      {/* The box: its shadow on the table, the white foam tray and the well inside it */}
      <rect x={BOX.x + 8} y={BOX.y + 16} width={BOX.width - 16} height={BOX.height} rx={BOX.rx} fill="#0D0704" opacity="0.55" filter="url(#wb-blur)" />
      <rect {...BOX_RECT} fill="url(#pb-foam)" stroke="#D3D0C7" strokeWidth="1.4" />
      <rect {...WELL} fill="url(#pb-foam-inside)" stroke="#D9D5CC" strokeWidth="1.2" />

      <g key={`base-${resetKey}`} clipPath="url(#pb-well)">
        <BaseLayer bases={bases} reduceMotion={reduceMotion} />
        {/* The well's walls throw a soft shadow onto whatever is in it */}
        <rect {...WELL} fill="none" stroke="#3B2A1A" strokeOpacity="0.3" strokeWidth="12" filter="url(#pb-soft-edge)" />
      </g>

      <AnimatePresence>
        {!bases.length && isBuilding && <EmptyHint key="hint" text="Choose a base to start" outline={HINT_OUTLINE} />}
      </AnimatePresence>

      {/* Keyed so "Start over" clears the old fillings at once instead of lifting them off. */}
      <g key={`fillings-${resetKey}`}>
        <AnimatePresence>
          {protein && (
            <FillingLayer key={protein.id} ingredient={protein} layout={protein.plateLayout} delay={0} reduceMotion={reduceMotion} />
          )}
          {veggies.map(({ ingredient, delay }) => (
            <FillingLayer
              key={ingredient.id}
              ingredient={ingredient}
              layout={ingredient.plateLayout}
              delay={delay}
              reduceMotion={reduceMotion}
            />
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {sauces.map((sauce) => (
            <SauceLayer key={sauce.id} sauce={sauce} area={PLATE_SAUCE_AREA} />
          ))}
          {heat && <HeatLayer key={heat.id} level={heat} area={PLATE_SAUCE_AREA} />}
        </AnimatePresence>
      </g>

      {!reduceMotion && (
        <AnimatePresence>
          {(protein || bases.length > 0) && isBuilding && <Steam key="steam" x={250} y={262} spread={190} />}
          {mode === 'done' && <Steam key="box-steam" x={250} y={BOX.y + 6} spread={240} />}
        </AnimatePresence>
      )}

      {!reduceMotion && event?.kind === 'add' && isBuilding && <SparkleBurst key={event.id} seed={event.id} area={WELL_AREA} />}

      <LidLayer mode={mode} reduceMotion={reduceMotion} onClosed={onClosed} onOpened={onOpened} />

      {!reduceMotion && mode === 'done' && <SparkleBurst key="done" seed={2024} area={BOX_AREA} />}
    </StageFrame>
  );
};

export default PlateStage;
