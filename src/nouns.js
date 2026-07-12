// dotpath — noun publishes. Every handle deterministically picks one of the
// 1,200 real on-chain Nouns (seeds 0-1199, the same pool as PointCast's
// Visit Nouns FA2). Same handle, same noun, forever. Art comes from
// noun.pics (CC0, CORS *) and is inlined on-chain at mint as a data URI.
// Runs in browser and node. CC0.

export const NOUN_POOL = 1200;

// xmur3 string hash — same family as the old mark generator, so it's cheap
// and deterministic across browser + node.
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export const seedFor = (handle) => xmur3("dotpath:" + handle) % NOUN_POOL;

export const nounUrl = (seed) => `https://noun.pics/${seed}.svg`;

// Inline the noun as a data URI for on-chain storage. noun.pics SVGs are
// generated markup (double-quoted attrs, hex fills) — swapping quotes and
// %23-escaping '#' is safe for this format and keeps the URI compact.
export async function nounDataUri(seed) {
  const res = await fetch(nounUrl(seed));
  if (!res.ok) throw new Error(`noun.pics ${res.status}`);
  const svg = await res.text();
  return "data:image/svg+xml;utf8," +
    svg.replaceAll('"', "'").replaceAll("#", "%23");
}
