// Originate the dotpath registry on Shadownet (or RPC of your choosing).
import { TezosToolkit, MichelsonMap } from "@taquito/taquito";
import { InMemorySigner } from "@taquito/signer";
import { stringToBytes } from "@taquito/utils";
import { readFileSync } from "node:fs";
import "dotenv/config";

const Tezos = new TezosToolkit(process.env.RPC || "https://rpc.shadownet.teztnets.com");
Tezos.setSignerProvider(await InMemorySigner.fromSecretKey(process.env.ADMIN_KEY));

const code = readFileSync("contracts/dotpath.tz", "utf8");
const admin = await Tezos.signer.publicKeyHash();

// TZIP-16 contract metadata, stored on-chain
const meta = new MichelsonMap();
meta.set("", stringToBytes("tezos-storage:content"));
meta.set("content", stringToBytes(JSON.stringify({
  name: "dotpath",
  description: "Your links, minted. Each dotpath profile is an FA2 NFT: a handle, a bio, a list of links, and a dot-mark painted from the handle itself.",
  version: "0.1.0",
  license: { name: "CC0-1.0" },
  interfaces: ["TZIP-012", "TZIP-021"],
  authors: ["dotpath"],
})));

const op = await Tezos.contract.originate({
  code,
  storage: {
    admin,
    next_id: 0,
    ledger: new MichelsonMap(),
    handles: new MichelsonMap(),
    profiles: new MichelsonMap(),
    operators: new MichelsonMap(),
    token_metadata: new MichelsonMap(),
    metadata: meta,
  },
});
console.log("Originating…", op.hash);
const c = await op.contract();
console.log("dotpath registry deployed at:", c.address);
console.log(`Add to .env:  VITE_CONTRACT=${c.address}`);
