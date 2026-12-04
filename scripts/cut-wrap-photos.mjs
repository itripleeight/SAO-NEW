// Cuts the kitchen photos in wrap-photos/ into the transparent images the wrap builder uses:
// the bread it builds on, and single pieces of each filling. Writes them to public/wrap-builder/
// and lists their sizes in src/components/wrap-builder/photoPieces.js.
//
//   npm run photos:cut
//   npm run photos:cut -- --debug <folder>   (also saves outline overlays there, for checking the cuts)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const photos = path.join(root, 'wrap-photos');
const out = path.join(root, 'public', 'wrap-builder');
const manifestFile = path.join(root, 'src', 'components', 'wrap-builder', 'photoPieces.js');
const debugAt = process.argv.indexOf('--debug');
const debugDir = debugAt > 0 ? path.resolve(process.argv[debugAt + 1]) : null;

// A slightly blurred copy, so single noisy pixels don't decide where an edge is.
const load = async (file, blur = 1.5) => {
  const { data, info } = await sharp(path.join(photos, file)).removeAlpha().blur(blur).raw().toBuffer({ resolveWithObject: true });
  return { file, data, width: info.width, height: info.height };
};

const colourAt = (img, x, y) => {
  const i = (y * img.width + x) * 3;
  const r = img.data[i];
  const g = img.data[i + 1];
  const b = img.data[i + 2];
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  let hue = 0;
  if (chroma) {
    if (max === r) hue = ((g - b) / chroma + 6) % 6;
    else if (max === g) hue = (b - r) / chroma + 2;
    else hue = (r - g) / chroma + 4;
    hue *= 60;
  }
  return {
    luma: 0.299 * r + 0.587 * g + 0.114 * b,
    chroma,
    sat: max ? chroma / max : 0,
    hue,
    // How much warmer than grey, independent of how bright: shadowed paper stays near 0.
    warmth: (r - b) / (r + g + b + 1),
  };
};

const webp = (pipeline, file) => pipeline.webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(path.join(out, file));

// sharp resizes before it composites, so the overlay is flattened first and shrunk after.
const saveDebug = async (pipeline, file, width = 1000) =>
  sharp(await pipeline.png().toBuffer())
    .resize(width)
    .jpeg({ quality: 82 })
    .toFile(path.join(debugDir, file));

// Adds an alpha channel to raw RGB at full size, then hands back a PNG. (sharp would otherwise
// resize the photo before joining the mask on.)
const withAlpha = (rgb, alpha, width, height) =>
  sharp(rgb, { raw: { width, height, channels: 3 } })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();

// ---------------------------------------------------------------------------------------------
// Bread: one round flatbread lying on the white paper printed with the gold logo. Paper reads
// as neutral grey even in shadow, the print as a strong yellow, the bread as a warm tan.
// Paper in the bread's shadow picks up a little warmth too, hence a threshold above it.
const isBread = (c) => c.warmth >= 0.075 && !(c.sat > 0.5 && c.hue >= 38 && c.hue <= 64);

// Walks in from the paper along each ray and stops at the first solid stretch of bread. Coming
// from outside means a shadow across the bread itself can't end the edge early.
const traceEdge = (img, cx, cy, guess, rays) =>
  Float64Array.from({ length: rays }, (_, k) => {
    const angle = (k / rays) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let run = 0;
    for (let r = guess * 1.2; r > guess * 0.6; r -= 1) {
      const x = Math.round(cx + dx * r);
      const y = Math.round(cy + dy * r);
      if (x >= 0 && y >= 0 && x < img.width && y < img.height && isBread(colourAt(img, x, y))) {
        if (++run >= 12) return r + run - 1;
      } else run = 0;
    }
    return guess;
  });

// The bread is close to round, so a ray that strays far from the median radius hit something
// else. Outward strays are held tighter: a sliver of paper shows on the stage, a trimmed rim doesn't.
const clampRing = (values, inward = 0.04, outward = inward) => {
  const median = Float64Array.from(values).sort()[values.length >> 1];
  return values.map((r) => Math.min(Math.max(r, median * (1 - inward)), median * (1 + outward)));
};

// A median first, so a logo letter touching the bread can't pull the edge out, then a light blur.
const smoothRing = (values, median = 10, mean = 4) => {
  const n = values.length;
  const around = (list, i, d) => list[(i + d + n) % n];
  const medians = Float64Array.from(values, (_, i) => {
    const window = [];
    for (let d = -median; d <= median; d += 1) window.push(around(values, i, d));
    return window.sort((a, b) => a - b)[median];
  });
  return Float64Array.from(medians, (_, i) => {
    let sum = 0;
    for (let d = -mean; d <= mean; d += 1) sum += around(medians, i, d);
    return sum / (2 * mean + 1);
  });
};

// Least-squares circle through the edge points, to re-centre the rays on the bread.
const fitCircle = (points) => {
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
  for (const [x, y] of points) {
    const z = x * x + y * y;
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z;
  }
  const n = points.length;
  const det3 = (m) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const a = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const rhs = [-sxz, -syz, -sz];
  const solve = (col) => det3(a.map((row, i) => row.map((v, j) => (j === col ? rhs[i] : v)))) / det3(a);
  const [d, e, f] = [solve(0), solve(1), solve(2)];
  return { cx: -d / 2, cy: -e / 2, r: Math.sqrt((d * d + e * e) / 4 - f) };
};

const ringPath = (cx, cy, radii, inset, ox, oy) =>
  `${Array.from(radii, (r, k) => {
    const angle = (k / radii.length) * Math.PI * 2;
    return `${k ? 'L' : 'M'}${(cx + Math.cos(angle) * (r - inset) - ox).toFixed(1)},${(cy + Math.sin(angle) * (r - inset) - oy).toFixed(1)}`;
  }).join('')}Z`;

const cutBread = async (file, { size }) => {
  const img = await load(file);
  const rays = 1440;
  let circle = { cx: img.width / 2, cy: img.height / 2, r: Math.min(img.width, img.height) * 0.47 };
  let radii;
  for (let pass = 0; pass < 2; pass += 1) {
    radii = smoothRing(clampRing(traceEdge(img, circle.cx, circle.cy, circle.r, rays), 0.12));
    const points = Array.from(radii, (r, k) => {
      const angle = (k / rays) * Math.PI * 2;
      return [circle.cx + Math.cos(angle) * r, circle.cy + Math.sin(angle) * r];
    });
    circle = fitCircle(points);
  }
  radii = smoothRing(clampRing(traceEdge(img, circle.cx, circle.cy, circle.r, rays), 0.15, 0.012));

  // Pull the cut a few pixels inside the edge so no white paper fringe survives.
  const inset = 3;
  const half = Math.ceil(Math.max(...radii) + 8);
  const side = half * 2;
  const left = Math.round(circle.cx) - half;
  const top = Math.round(circle.cy) - half;
  const pad = half;
  const padded = await sharp(path.join(photos, file))
    .removeAlpha()
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#000000' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const crop = await sharp(padded.data, { raw: padded.info })
    .extract({ left: left + pad, top: top + pad, width: side, height: side })
    .raw()
    .toBuffer();
  const mask = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><rect width="100%" height="100%" fill="#000"/><path d="${ringPath(circle.cx, circle.cy, radii, inset, left, top)}" fill="#fff"/></svg>`,
    ),
  )
    .blur(1.2)
    .extractChannel(0)
    .raw()
    .toBuffer();

  // A touch brighter: the photo was taken in the shadow of whoever held the phone.
  await webp(sharp(await withAlpha(crop, mask, side, side)).resize(size, size).modulate({ brightness: 1.12 }), 'bread.webp');

  if (debugDir) {
    const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.width}" height="${img.height}"><path d="${ringPath(circle.cx, circle.cy, radii, inset, 0, 0)}" fill="none" stroke="#ff0044" stroke-width="3"/></svg>`;
    await saveDebug(sharp(path.join(photos, file)).composite([{ input: Buffer.from(overlay) }]), 'bread-outline.jpg');
  }

  const k = size / side;
  const mean = radii.reduce((sum, r) => sum + r, 0) / radii.length - inset;
  return {
    src: 'wrap-builder/bread.webp',
    size,
    cx: +((circle.cx - left) * k).toFixed(1),
    cy: +((circle.cy - top) * k).toFixed(1),
    r: +(mean * k).toFixed(1),
  };
};

// ---------------------------------------------------------------------------------------------
// Meat: chopped pieces heaped on a white plate. The pieces are warm browns and the plate is
// near-neutral, so warmth finds the heap. A heap is too tight to split on its gaps alone, so it
// is flooded outward from the brightest point of each piece's face. Neighbouring floods meet in
// the dark creases between pieces, and those creases become each piece's edge.

const neighbours = (p, width, height) => {
  const x = p % width;
  return [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p >= width ? p - width : -1, p < width * (height - 1) ? p + width : -1];
};

// Seeds: the brightest point in each patch of the heap, keeping only one per piece-sized area.
const findSeeds = (inside, glow, width, height, spacing, minGlow) => {
  const candidates = [];
  for (let gy = 0; gy < height; gy += spacing) {
    for (let gx = 0; gx < width; gx += spacing) {
      let best = -1;
      for (let y = gy; y < Math.min(gy + spacing, height); y += 1) {
        for (let x = gx; x < Math.min(gx + spacing, width); x += 1) {
          const p = y * width + x;
          if (inside[p] && glow[p] >= minGlow && (best < 0 || glow[p] > glow[best])) best = p;
        }
      }
      if (best >= 0) candidates.push(best);
    }
  }
  const kept = [];
  const apart = (spacing * 0.75) ** 2;
  for (const p of candidates.sort((a, b) => glow[b] - glow[a])) {
    const x = p % width;
    const y = (p - x) / width;
    if (kept.every((q) => (q % width - x) ** 2 + (Math.floor(q / width) - y) ** 2 >= apart)) kept.push(p);
  }
  return kept;
};

// Fills the heap from the seeds in order of brightness, so the floods meet in the darkest pixels.
const flood = (inside, level, seeds, width, height) => {
  const labels = new Int32Array(inside.length);
  const buckets = Array.from({ length: 256 }, () => []);
  seeds.forEach((p, i) => {
    labels[p] = i + 1;
    buckets[level[p]].push(p);
  });
  for (let lv = 0; lv < 256; lv += 1) {
    const bucket = buckets[lv];
    // The bucket grows while it is read: brighter pixels reached from here join straight away.
    for (let k = 0; k < bucket.length; k += 1) {
      const p = bucket[k];
      for (const q of neighbours(p, width, height)) {
        if (q < 0 || labels[q] || !inside[q]) continue;
        labels[q] = labels[p];
        buckets[Math.max(lv, level[q])].push(q);
      }
    }
    buckets[lv] = null;
  }
  return labels;
};

// Size, bounds and edges of each flooded region. A "crease" edge borders another piece; the
// rest borders the plate.
const measure = (labels, level, count, width, height) => {
  const stats = Array.from({ length: count }, (_, i) => ({ id: i + 1, area: 0, x0: width, y0: height, x1: 0, y1: 0, edge: 0, crease: 0, creaseLuma: 0 }));
  for (let p = 0; p < labels.length; p += 1) {
    const id = labels[p];
    if (!id) continue;
    const s = stats[id - 1];
    const x = p % width;
    const y = (p - x) / width;
    s.area += 1;
    s.x0 = Math.min(s.x0, x);
    s.x1 = Math.max(s.x1, x);
    s.y0 = Math.min(s.y0, y);
    s.y1 = Math.max(s.y1, y);
    const around = neighbours(p, width, height).map((q) => (q < 0 ? 0 : labels[q]));
    if (around.some((o) => o !== id)) {
      s.edge += 1;
      if (around.some((o) => o && o !== id)) {
        s.crease += 1;
        s.creaseLuma += 255 - level[p];
      }
    }
  }
  return stats.map((s) => {
    const w = s.x1 - s.x0 + 1;
    const h = s.y1 - s.y0 + 1;
    return { ...s, w, h, fill: s.area / (w * h), aspect: Math.max(w, h) / Math.min(w, h), creaseLuma: s.crease ? s.creaseLuma / s.crease : 0 };
  });
};

const cutPieces = async (file, name, { isPiece, spacing, minGlow, area: [minArea, maxArea], maxCreaseLuma, count, units }) => {
  const img = await load(file, 1.2);
  const soft = await load(file, 6);
  const { width, height } = img;
  const inside = new Uint8Array(width * height);
  const level = new Uint8Array(width * height);
  const glow = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      const c = colourAt(img, x, y);
      inside[p] = isPiece(c) ? 1 : 0;
      level[p] = 255 - Math.min(255, Math.round(c.luma));
      glow[p] = Math.round(colourAt(soft, x, y).luma);
    }
  }

  const seeds = findSeeds(inside, glow, width, height, spacing, minGlow);
  const labels = flood(inside, level, seeds, width, height);
  const margin = 6;
  const keep = measure(labels, level, seeds.length, width, height)
    .filter(
      (r) =>
        r.area >= minArea &&
        r.area <= maxArea &&
        r.x0 > margin && r.y0 > margin && r.x1 < width - margin && r.y1 < height - margin &&
        r.aspect <= 2.6 &&
        r.fill >= 0.5 &&
        r.creaseLuma <= maxCreaseLuma,
    )
    // Prefer pieces whose cut runs through dark creases, with plenty of natural edge on the plate.
    .map((r) => ({ ...r, score: r.fill + (1 - r.crease / r.edge) * 0.6 - r.creaseLuma / 120 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count);

  const raw = await sharp(path.join(photos, file)).removeAlpha().raw().toBuffer();
  const pieces = [];
  for (const [n, r] of keep.entries()) {
    const pad = 3;
    const left = Math.max(r.x0 - pad, 0);
    const top = Math.max(r.y0 - pad, 0);
    const w = Math.min(r.x1 + pad, width - 1) - left + 1;
    const h = Math.min(r.y1 + pad, height - 1) - top + 1;
    const own = new Uint8Array(w * h);
    const dark = new Uint8Array(w * h);
    const rgb = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = (top + y) * width + left + x;
        own[y * w + x] = labels[p] === r.id ? 1 : 0;
        dark[y * w + x] = level[p] > 255 - 30 ? 1 : 0;
        rgb.set(raw.subarray(p * 3, p * 3 + 3), (y * w + x) * 3);
      }
    }
    fillHoles(own, w, h);
    // The flood ends in the darkest part of each crease; peel that shadow off the edge.
    for (let pass = 0; pass < 8; pass += 1) {
      const edge = own.map((v, i) => (v && dark[i] && neighbours(i, w, h).some((q) => q < 0 || !own[q]) ? 1 : 0));
      if (!edge.some(Boolean)) break;
      edge.forEach((v, i) => {
        if (v) own[i] = 0;
      });
    }
    // One pixel in from the crease, so no sliver of the neighbouring piece comes along.
    const alpha = Buffer.from(spread(own, w, h, 1, true).map((v) => v * 255));
    // extractChannel keeps the blurred mask single-channel; sharp hands back RGB otherwise.
    const softAlpha = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
    const fileName = `${name}-${String(n + 1).padStart(2, '0')}.webp`;
    const longest = 220;
    await webp(
      sharp(await withAlpha(rgb, softAlpha, w, h)).resize(w >= h ? { width: Math.min(w, longest) } : { height: Math.min(h, longest) }),
      fileName,
    );
    pieces.push({ fileName, w, h, region: r, left, top });
  }

  // The median piece comes out `units` across; the rest keep their real sizes, within limits.
  const longs = pieces.map((p) => Math.max(p.w, p.h)).sort((a, b) => a - b);
  const median = longs[longs.length >> 1];

  if (debugDir) {
    const tint = Buffer.alloc(width * height * 4);
    const chosen = new Map(keep.map((r) => [r.id, true]));
    for (let p = 0; p < labels.length; p += 1) {
      const id = labels[p];
      if (!id) continue;
      if (neighbours(p, width, height).some((q) => q >= 0 && labels[q] !== id)) {
        tint.set(chosen.has(id) ? [0, 229, 255, 255] : [255, 0, 80, 150], p * 4);
      }
    }
    const overlay = await sharp(tint, { raw: { width, height, channels: 4 } }).png().toBuffer();
    await saveDebug(sharp(path.join(photos, file)).composite([{ input: overlay }]), `${name}-pieces.jpg`, 1100);
    // Every piece on the real bread colour, to judge the edges.
    const cell = 240;
    const columns = 6;
    const rows = Math.max(Math.ceil(pieces.length / columns), 1);
    await sharp({ create: { width: cell * columns, height: cell * rows, channels: 3, background: '#E3D3AE' } })
      .composite(pieces.map((p, i) => ({ input: path.join(out, p.fileName), left: (i % columns) * cell + 10, top: Math.floor(i / columns) * cell + 10 })))
      .jpeg({ quality: 85 })
      .toFile(path.join(debugDir, `${name}-sheet.jpg`));
  }

  console.log(`${name}: ${seeds.length} seeds, kept ${pieces.length} pieces (${pieces.map((p) => p.region.area).join(' ')})`);
  return pieces.map((p) => {
    const size = Math.min(Math.max(Math.max(p.w, p.h) / median, 0.75), 1.35) * units;
    const k = size / Math.max(p.w, p.h);
    return { src: `wrap-builder/${p.fileName}`, w: +(p.w * k).toFixed(1), h: +(p.h * k).toFixed(1) };
  });
};

// Fills gaps inside a piece (glints of plate between its folds), so it doesn't come out holed.
const fillHoles = (mask, width, height) => {
  const outside = new Uint8Array(mask.length);
  const stack = [];
  for (let i = 0; i < mask.length; i += 1) {
    const x = i % width;
    const y = (i - x) / width;
    if ((x === 0 || y === 0 || x === width - 1 || y === height - 1) && !mask[i]) {
      outside[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    for (const q of neighbours(stack.pop(), width, height)) {
      if (q >= 0 && !mask[q] && !outside[q]) {
        outside[q] = 1;
        stack.push(q);
      }
    }
  }
  for (let i = 0; i < mask.length; i += 1) if (!outside[i]) mask[i] = 1;
};

// Grows (or with `shrink`, eats into) a mask by `radius` pixels, as a square.
const spread = (mask, width, height, radius, shrink = false) => {
  const pass = (src, horizontal) => {
    const dst = new Uint8Array(src.length);
    const [outer, inner] = horizontal ? [height, width] : [width, height];
    for (let o = 0; o < outer; o += 1) {
      for (let i = 0; i < inner; i += 1) {
        let hit = shrink ? 1 : 0;
        for (let d = -radius; d <= radius; d += 1) {
          const j = i + d;
          const v = j < 0 || j >= inner ? 0 : horizontal ? src[o * width + j] : src[j * width + o];
          if (shrink ? !v : v) {
            hit = shrink ? 0 : 1;
            break;
          }
        }
        dst[horizontal ? o * width + i : i * width + o] = hit;
      }
    }
    return dst;
  };
  return pass(pass(mask, true), false);
};

// ---------------------------------------------------------------------------------------------
await fs.promises.mkdir(out, { recursive: true });
if (debugDir) await fs.promises.mkdir(debugDir, { recursive: true });

const bread = await cutBread('BREAD.jpeg', { size: 1200 });
console.log('bread', bread);

const beef = await cutPieces('BEEF.jpeg', 'beef', {
  // Pale, oily patches of plate are warm too, but much brighter than any meat.
  isPiece: (c) => c.warmth >= 0.15 && c.luma < 165,
  spacing: 80,
  minGlow: 70,
  area: [2500, 22000],
  maxCreaseLuma: 75,
  count: 18,
  // The bread is 410 units across and about 27 cm, so a 3 cm piece of beef is about 42 units.
  units: 42,
});

const list = (pieces) => pieces.map((p) => `    { src: '${p.src}', w: ${p.w}, h: ${p.h} },`).join('\n');
fs.writeFileSync(
  manifestFile,
  `// Made by scripts/cut-wrap-photos.mjs from the kitchen photos in wrap-photos/. Run that again
// instead of editing this file. Piece sizes are in the stage's thumbnail units (see ingredients.js).
export const BREAD_PHOTO = { src: '${bread.src}', size: ${bread.size}, cx: ${bread.cx}, cy: ${bread.cy}, r: ${bread.r} };

export const PIECE_PHOTOS = {
  beef: [
${list(beef)}
  ],
};
`,
);
