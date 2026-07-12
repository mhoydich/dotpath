// dotpath — the dot mark. A profile's identity is a field of painted dots:
// a concentric dot-sun seeded by the handle, scattered country around it,
// and a walking path of dots leaving toward a corner. Same code runs in the
// browser (avatars, live preview) and in node (mint scripts), so the mark
// minted on-chain is exactly the mark the page renders.
// Plain ES module, no deps. CC0.

// deep ink ground + the painted palette
export const INK = "#1c1309";
export const CREAM = "#f2e7cd";
export const WARM = ["#c65f1e", "#a4441a", "#d98a2b", "#eab648", "#f4d06f"];
export const GREEN = ["#7d8c3f", "#55702c", "#2f4a1d", "#a9b872"];
export const PALETTE = [...WARM, ...GREEN, CREAM];

// --- seeded randomness (xmur3 -> mulberry32) ---
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function rngFor(seedStr) {
  return mulberry32(xmur3("dotpath:" + seedStr)());
}

const f1 = (n) => Math.round(n * 10) / 10; // keep the SVG small

// --- the mark ---
// Returns bare inner SVG elements (no <svg> wrapper) on a 320x320 canvas.
export function markBody(handle) {
  const rnd = rngFor(handle);
  const cx = 160, cy = 160;
  const parts = [`<rect width='320' height='320' fill='${INK}'/>`];

  // scattered country — sparse ground dots, denser toward the edges
  const scatter = 90 + Math.floor(rnd() * 40);
  for (let i = 0; i < scatter; i++) {
    const x = rnd() * 320, y = rnd() * 320;
    const d = Math.hypot(x - cx, y - cy);
    if (d < 118) continue; // keep the sun's sky clear
    const c = rnd() < 0.28 ? CREAM : PALETTE[Math.floor(rnd() * PALETTE.length)];
    const r = 1.4 + rnd() * 2.4;
    parts.push(`<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r)}' fill='${c}' opacity='${f1(0.35 + rnd() * 0.45)}'/>`);
  }

  // the dot-sun — concentric rings, warm/green alternation seeded by handle
  const rings = 5 + Math.floor(rnd() * 2); // 5..6
  const warmFirst = rnd() < 0.72;
  const seq = [];
  for (let i = 0; i < rings; i++) {
    const bank = (i % 2 === 0) === warmFirst ? WARM : GREEN;
    seq.push(bank[Math.floor(rnd() * bank.length)]);
  }
  const core = seq[1] || WARM[0];
  parts.push(`<circle cx='${cx}' cy='${cy}' r='9' fill='${core}'/>`);
  parts.push(`<circle cx='${cx}' cy='${cy}' r='3.2' fill='${INK}'/>`);
  let radius = 20;
  for (let i = 0; i < rings; i++) {
    const dotR = 3.4 + rnd() * 2.2;
    radius += dotR * 2 + 3.5 + rnd() * 2.5;
    const n = Math.max(8, Math.round((2 * Math.PI * radius) / (dotR * 2.55)));
    const phase = rnd() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = phase + (k / n) * Math.PI * 2;
      parts.push(`<circle cx='${f1(cx + radius * Math.cos(a))}' cy='${f1(cy + radius * Math.sin(a))}' r='${f1(dotR)}' fill='${seq[i]}'/>`);
    }
  }

  // the path — a curve of alternating cream/color dots walking off-canvas
  const corners = [[318, 318], [2, 318], [318, 2], [2, 2]];
  const [px, py] = corners[Math.floor(rnd() * corners.length)];
  const midx = (cx + px) / 2 + (rnd() - 0.5) * 90;
  const midy = (cy + py) / 2 + (rnd() - 0.5) * 90;
  const start = radius + 12;
  const pathColor = WARM[Math.floor(rnd() * WARM.length)];
  const steps = 12 + Math.floor(rnd() * 5);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    // quadratic bezier from sun edge toward the corner
    const sx = cx + (px - cx) * (start / Math.hypot(px - cx, py - cy) || 0);
    const sy = cy + (py - cy) * (start / Math.hypot(px - cx, py - cy) || 0);
    const x = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * midx + t * t * px;
    const y = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * midy + t * t * py;
    const r = 3 + t * 3.4;
    parts.push(`<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r)}' fill='${k % 2 ? CREAM : pathColor}'/>`);
  }

  return parts.join("");
}

// Full standalone SVG (single quotes only — data-URI friendly).
export function markSvg(handle) {
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 320' width='320' height='320'>${markBody(handle)}</svg>`;
}

// data URI as minted on-chain: utf8 with '#' escaped (the tez-nouns idiom).
export function markDataUri(handle) {
  return "data:image/svg+xml;utf8," + markSvg(handle).replaceAll("#", "%23");
}
