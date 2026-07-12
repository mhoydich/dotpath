// Reads via the tzkt indexer — no wallet needed, so public pages and the
// directory stay light. Values from big_maps arrive with bytes fields as
// hex strings; links pairs arrive as {bytes_0, bytes_1}.
const INDEXER = import.meta.env.VITE_INDEXER || "https://api.shadownet.tzkt.io";
export const CONTRACT = import.meta.env.VITE_CONTRACT || "";
export const NETWORK = import.meta.env.VITE_NETWORK || "shadownet";

const bm = (name) => `${INDEXER}/v1/contracts/${CONTRACT}/bigmaps/${name}`;

const dec = new TextDecoder();
export const fromHex = (h) => {
  if (!h) return "";
  const a = new Uint8Array(h.length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16);
  return dec.decode(a);
};

const decodeProfile = (tokenId, v) => ({
  tokenId: Number(tokenId),
  handle: v.handle,
  name: fromHex(v.name),
  bio: fromHex(v.bio),
  links: (v.links || []).map((p) => [fromHex(p.bytes_0), fromHex(p.bytes_1)]),
});

async function getJson(url) {
  const r = await fetch(url);
  if (r.status === 204 || r.status === 404) return null;
  if (!r.ok) throw new Error(`indexer ${r.status}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

export const HANDLE_RE = /^[a-z0-9][a-z0-9-]{0,23}$/;

export async function handleAvailable(handle) {
  const k = await getJson(`${bm("handles")}/keys/${encodeURIComponent(handle)}`);
  return !k || k.active === false;
}

export async function fetchDirectory(limit = 24) {
  const rows = await getJson(`${bm("profiles")}/keys?active=true&sort.desc=id&limit=${limit}`);
  return (rows || []).map((r) => decodeProfile(r.key, r.value));
}

export async function fetchProfile(handle) {
  const k = await getJson(`${bm("handles")}/keys/${encodeURIComponent(handle)}`);
  if (!k || k.active === false) return null;
  const tokenId = k.value;
  const [p, o] = await Promise.all([
    getJson(`${bm("profiles")}/keys/${tokenId}`),
    getJson(`${bm("ledger")}/keys/${tokenId}`),
  ]);
  if (!p) return null;
  return { ...decodeProfile(tokenId, p.value), owner: o?.value || null };
}

export async function fetchOwned(address) {
  const rows = await getJson(`${bm("ledger")}/keys?value=${address}&active=true&limit=100`);
  if (!rows?.length) return [];
  const ids = rows.map((r) => r.key);
  const profs = await getJson(`${bm("profiles")}/keys?key.in=${ids.join(",")}&limit=100`);
  return (profs || []).map((r) => decodeProfile(r.key, r.value));
}

export const tzktContractUrl = () =>
  `https://shadownet.tzkt.io/${CONTRACT}/operations`;
export const shortAddr = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
