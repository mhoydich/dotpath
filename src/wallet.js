// Wallet + contract writes. This module is heavy (Taquito + Beacon,
// ~1.7MB gzipped) — main.js dynamic-imports it only when someone connects
// or already has a Beacon session to resume.
import { TezosToolkit } from "@taquito/taquito";
import { BeaconWallet } from "@taquito/beacon-wallet";
import { NetworkType } from "@airgap/beacon-sdk";
import { seedFor, nounDataUri, nounUrl } from "./nouns.js";

const NETWORK = import.meta.env.VITE_NETWORK || "shadownet";
const RPC = import.meta.env.VITE_RPC || "https://rpc.shadownet.teztnets.com";
export const CONTRACT = import.meta.env.VITE_CONTRACT || "";

export const Tezos = new TezosToolkit(RPC);
export const wallet = new BeaconWallet({
  name: "dotpath",
  // Beacon v4: network is set on the client, not on requestPermissions()
  network: NETWORK === "mainnet"
    ? { type: NetworkType.MAINNET, rpcUrl: RPC }
    : { type: NetworkType.CUSTOM, name: "Shadownet", rpcUrl: RPC },
  featuredWallets: ["kukai", "temple", "umami"],
});
Tezos.setWalletProvider(wallet);

export const getActiveAccount = () => wallet.client.getActiveAccount();

export async function connect() {
  await wallet.requestPermissions();
  return (await getActiveAccount())?.address;
}

export async function disconnect() {
  await wallet.clearActiveAccount();
}

// utf-8 -> hex, for michelson bytes params
const hex = (s) =>
  Array.from(new TextEncoder().encode(s))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

// links: [[label, url], ...]
export async function mintProfile({ handle, name, bio, links }, onStatus) {
  const c = await Tezos.wallet.at(CONTRACT);
  onStatus?.("Fetching your Noun…");
  // inline the real on-chain Noun as a data URI; if noun.pics is
  // unreachable, mint the https URL instead so the token still has art
  const seed = seedFor(handle);
  const art = await nounDataUri(seed).catch(() => nounUrl(seed));
  onStatus?.("Waiting for your wallet…");
  const op = await c.methodsObject.mint({
    handle,
    name: hex(name),
    bio: hex(bio),
    links: links.map(([l, u]) => ({ 0: hex(l), 1: hex(u) })),
    art: hex(art),
  }).send();
  onStatus?.("Painting your path on-chain…");
  await op.confirmation(1);
  return op.opHash;
}

export async function updateProfile({ tokenId, name, bio, links }, onStatus) {
  const c = await Tezos.wallet.at(CONTRACT);
  onStatus?.("Waiting for your wallet…");
  const op = await c.methodsObject.update_profile({
    token_id: tokenId,
    name: hex(name),
    bio: hex(bio),
    links: links.map(([l, u]) => ({ 0: hex(l), 1: hex(u) })),
  }).send();
  onStatus?.("Updating your page on-chain…");
  await op.confirmation(1);
  return op.opHash;
}
