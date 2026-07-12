// End-to-end smoke: mint a profile with the ADMIN_KEY signer, then read it
// back through the on-chain views. Usage:
//   node scripts/smoke.js <handle> "<name>" "<bio>" [label=url ...]
import { TezosToolkit } from "@taquito/taquito";
import { InMemorySigner } from "@taquito/signer";
import { stringToBytes } from "@taquito/utils";
import { seedFor, nounDataUri } from "../src/nouns.js";
import "dotenv/config";

const CONTRACT = process.env.VITE_CONTRACT;
if (!CONTRACT) throw new Error("Set VITE_CONTRACT in .env first (run deploy.js)");

const [handle = "mike", name = "Mike", bio = "broadcasting from El Segundo", ...rest] =
  process.argv.slice(2);
const links = rest.length
  ? rest.map((s) => { const i = s.indexOf("="); return [s.slice(0, i), s.slice(i + 1)]; })
  : [["PointCast", "https://pointcast.xyz"], ["stampz", "https://stampz.xyz"]];

const Tezos = new TezosToolkit(process.env.RPC || "https://rpc.shadownet.teztnets.com");
Tezos.setSignerProvider(await InMemorySigner.fromSecretKey(process.env.ADMIN_KEY));

const c = await Tezos.contract.at(CONTRACT);
const seed = seedFor(handle);
const art = stringToBytes(await nounDataUri(seed));
console.log(`Minting @${handle} (noun ${seed}, art ${art.length / 2} bytes)…`);
const op = await c.methodsObject.mint({
  handle,
  name: stringToBytes(name),
  bio: stringToBytes(bio),
  links: links.map(([l, u]) => ({ 0: stringToBytes(l), 1: stringToBytes(u) })),
  art,
}).send();
await op.confirmation(1);
console.log("Minted in", op.hash);

const res = await c.contractViews.resolve(handle).executeView({ viewCaller: CONTRACT });
const id = res?.Some ?? res; // option<nat> arrives as {Some: n}
console.log("resolve:", handle, "->", id?.toString());
const prof = await c.contractViews.get_profile(id).executeView({ viewCaller: CONTRACT });
const utf8 = (hex) => Buffer.from(hex, "hex").toString("utf8");
console.log("get_profile:", JSON.stringify({
  handle: prof.handle, name: utf8(prof.name), bio: utf8(prof.bio),
  links: prof.links.map((p) => [utf8(p[0]), utf8(p[1])]),
  art_bytes: prof.art.length / 2,
}, null, 2));
const owner = await c.contractViews.owner_of_token(id).executeView({ viewCaller: CONTRACT });
console.log("owner:", owner);
