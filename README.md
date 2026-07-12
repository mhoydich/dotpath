# dotpath

**A [PointCast](https://pointcast.xyz) product** — shelved on the town at
[pointcast.xyz/dotpath](https://pointcast.xyz/dotpath), announced on the wire
as [block 0489](https://pointcast.xyz/b/0489).

**Your links, minted.** A linktree where the page itself is property: each
profile is an FA2 NFT on Tezos holding a unique handle, a bio, a list of
links, and a **dot mark** — a one-of-one dot-painting sun seeded by the
handle and stored on-chain as a data-URI SVG. Wallet connect is the login;
owning the token is the right to edit; transfer the token, transfer the page.

**Live at [dotpath.pages.dev](https://dotpath.pages.dev)** — Cloudflare Pages
project `dotpath` (deploy: `npx vite build && npx wrangler pages deploy dist
--project-name dotpath`).

**Deployed (Shadownet)**: registry `KT1UfYLJRkuuB2WVwjDg3xT6azLyt7Fwi6hP`
(LIGO 1.15.6). Tokens 0 `@mike`, 1 `@pointcast` minted at deploy time.
Mainnet is a redeploy + `VITE_NETWORK=mainnet` flag flip away.

Borrows its plumbing from [`~/tez-experiments`](../tez-experiments) (Beacon
v4 + Vite polyfill pattern, jsLIGO FA2 idioms, Taquito 25, Shadownet) but is
deliberately its own product with its own aesthetic — painted dot fields,
ochre and burnt orange against leaf greens on deep ink, concentric dot suns,
and a walking path of alternating dots. CC0.

## The model

```
   handle  ──seeds──▶  dot mark (SVG, minted on-chain, immutable)
     │
     └──claims──▶  FA2 token  ──owner may──▶  update name/bio/links
                       │                      (token_metadata big_map
                       └──transferable        rewritten, indexers stay fresh)
```

- `mint(handle, name, bio, links, art)` — handle must be unclaimed;
  uniqueness + length enforced on-chain, charset (`[a-z0-9-]`) client-side.
  `name`/`bio`/`links` are UTF-8 **bytes** (michelson `string` rejects
  anything past printable ASCII — no emoji, no em dash); the handle stays a
  `string` so the protocol enforces its ASCII constraint for free.
- `update_profile(token_id, name, bio, links)` — owner only. The handle and
  mark never change.
- Standard FA2 `transfer` / `update_operators` / `balance_of`; TZIP-21
  `token_metadata` big_map with the mark as `artifactUri`, so wallets and
  marketplaces render pages as tokens.
- Views: `resolve(handle) → option<token_id>`, `get_profile`, `owner_of_token`.

## What's in the box

```
dotpath/
├── contracts/dotpath.jsligo   # the registry (compile: ligo 1.15.6)
├── scripts/
│   ├── deploy.js              # originate with TZIP-16 metadata
│   └── smoke.js               # mint + read back via views, end to end
├── src/
│   ├── dots.js                # the mark generator — same code in browser & node
│   ├── main.js                # hash router: #/ · #/<handle> · #/me
│   ├── api.js                 # tzkt reads (no wallet needed for public pages)
│   ├── wallet.js              # Beacon v4 + writes (lazy-loaded, ~2.4MB gzip)
│   └── style.css              # the dot-painting design system
└── index.html
```

## Quick start

```bash
npm install
cp .env.example .env           # add ADMIN_KEY, fund via faucet
ligo compile contract contracts/dotpath.jsligo > contracts/dotpath.tz
node scripts/deploy.js         # → VITE_CONTRACT=KT1...
node scripts/smoke.js yourhandle "Your Name" "your bio" "site=https://you.xyz"
npm run dev
```

Fund testnet keys: `npx @tacoinfra/get-tez <addr> --amount 100 --network shadownet`.

## Honest gaps (template-grade, not production-grade)

- Handle charset is client-enforced; the chain only guarantees uniqueness,
  length ≤ 24, and printable ASCII. A raw contract call could mint `"A_B"`.
- `art` bytes are client-supplied and unvalidated on-chain — the frontend
  ignores them and re-derives the mark from the handle (deterministic), so
  a forged `art` only affects external NFT viewers.
- No royalties, no pricing — minting costs gas only.
- `balance_of` fails on undefined token_ids per spec; some old dapps expect 0.
- SPA hash routing means no per-profile OG cards; a worker rendering
  `/:handle` previews is the natural v0.2.
