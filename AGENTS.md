# QPay

> Built with Arc Studio

Project memory for agents and developers.

## What this app does

Merchant-focused tUSD8 payment app on QDay Aevum Testnet: send/receive, QR and payment links, invoices with verified onchain settlement, merchant analytics, explorer.

## Chain facts (verified from qday.io official pages and live RPC)

- QDay Aevum Testnet, chain ID 44005, RPC https://rpc-test.qday.info (eth_getLogs max range 1000 blocks)
- Explorer https://explorer-test.qday.info (Blockscout, `/api/v2` is CORS-open)
- tUSD8 0x456569838f1d43009A91ebA4263147Afd7233483, 6 decimals. Gas token tQDAY (18 decimals), separate asset.
- All constants live in `src/lib/qday.ts` (shared by browser and server). Do not use `@/onchain-facts` for QDay; it only knows Circle chains.

## Layout

- `src/pages/*` one file per feature area, `src/components/*` shared UI, `src/hooks/*` wallet, session, data, payment hooks, `src/lib/*` chain constants, API clients, formatting.
- `server/*` Bun API (`bun run server`): `db.ts` schema with UNIQUE constraints, `chain.ts` onchain verification, `payments.ts` the only code that sets an invoice to paid, `auth.ts` wallet-signature sessions, `index.ts` routes and rate limiting.
- Vite proxies `/api` to `localhost:3001`. Restart Vite after changing `vite.config.ts`.
- `server/tsconfig.json` types the server separately (bun types conflict with the app's fetch patching).

## Rules

- Never mark an invoice paid from client input. Only `submitPayment` after `verifyTransfer`.
- Never hardcode a chain id, RPC or token address outside `src/lib/qday.ts`.
- Share links come from `buildShareLink` (`src/lib/share.ts`); keep `installShareSync()` in `src/main.tsx`.
- Design tokens come from TaoStats' published CSS, see `docs/design-spec.md`.
- No new contract is deployed. No deployments recorded.
