# QPay: audit and implementation plan

Status: awaiting your approval before further structural work. Nothing has been deployed onchain.

## 1. Repository audit (before any QPay work)

| Area | Finding |
| --- | --- |
| Framework | Vite 6 + React 18 + TypeScript. Not Next.js. |
| Package manager | bun (`bun.lock`). npm and npx are not used. |
| Styling | Tailwind CSS 3 (`tailwind.config.js`, `src/index.css`). |
| Web3 stack | wagmi 2, viem 2.57.5, ConnectKit, TanStack Query. Injected wallet connector only (MetaMask and compatible). |
| Network config | `src/config.ts` shipped with **Arc Testnet** (chain 5042002) and Ethereum mainnet. Nothing for QDay. |
| Existing tUSD8 payment flow | **None exists in this workspace.** `src/App.tsx` was the empty starter placeholder, there is no component, hook, script or contract that references tUSD8 or chain 44005. |
| Existing contracts | Only the Foundry starter scripts `contracts/script/Create2Factory.sol` and `DeployCreate2.s.sol`. `contracts/test` is empty. |
| API routes / backend | None. |
| Database | None configured. No Drizzle, no Postgres client. |
| Contract addresses | None stored. |

Consequence: the instruction to preserve "the existing working tUSD8 payment flow" cannot be followed literally, because the flow is not in this project. If it lives in another repository, give me the repository and I will port it instead of using the transfer flow I wrote.

## 2. Verified chain facts (not guessed)

Taken from QDay's official pages (qday.io/official-links, qday.io/build, the aevum-starter-kit repository) and confirmed live:

- Chain ID 44005 (`eth_chainId` returned `0xabe5`).
- RPC `https://rpc-test.qday.info`. The public RPC rejects `eth_getLogs` ranges above 1,000 blocks.
- Explorer `https://explorer-test.qday.info` (Blockscout, with a CORS-open `/api/v2`).
- tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals (confirmed by the explorer token API).
- Gas token tQDAY, 18 decimals. Faucet `https://faucet.qday.info/en`.

## 3. Design reference audit

Recorded in `docs/design-spec.md`. Values come from TaoStats' published CSS bundles: `#0E0F11` background, `#18191B` card surface, `#00DBBC` accent, `#FF3D57` error, IBM Plex Mono for data, TWK Everett for UI text, 252px / 66px sidebar, 1600px content width.

Limits you should know about:
- No graphical browser exists in this sandbox, so I could not take screenshots or read computed styles from a live page. Values were read from the stylesheets.
- TWK Everett is a commercial font. QPay substitutes Hanken Grotesk.

## 4. Architecture plan

### Reuse
- Vite, React, Tailwind, wagmi, viem, ConnectKit, TanStack Query. No framework change.

### Modify
- `src/config.ts`: QDay Aevum Testnet replaces Arc Testnet.
- `src/main.tsx`: router and ConnectKit theme. The share-sync call is kept.
- `index.html`, `tailwind.config.js`, `src/index.css`: fonts and design tokens.
- `vite.config.ts`: `/api` proxy to the QPay server.

### Create
- Frontend: app shell with the requested navigation, UI kit, SVG charts, wallet and data hooks, pages for every nav entry.
- Server (`server/`): Bun HTTP API with wallet-signature sessions, invoice CRUD, payment verification, background reconciliation.
- No new smart contract.

### Smart contract decision
No Invoice Registry contract. Direct non-custodial tUSD8 transfers plus server-side receipt verification already give the guarantees needed (exact token, recipient, amount, success status, no replay). A registry would add gas cost and a deploy for little extra assurance. I would only add one if you want invoices to be verifiable without trusting the QPay server. Nothing will be deployed without your approval of a deployment plan.

### Payment verification (server-side only)
For `POST /invoices/:ref/payments` the server trusts only the transaction hash and re-reads everything from the RPC:
1. RPC is chain 44005.
2. Transaction and receipt exist, receipt status is success.
3. Transaction `to` is the tUSD8 contract.
4. A `Transfer` log emitted by the tUSD8 contract has `to` equal to the merchant and `value` at least the invoice amount.
5. Block timestamp is after invoice creation and before expiry.
6. Invoice is unpaid or pending, not cancelled or expired.
7. One database transaction inserts the payment and flips the status. `payments.tx_hash` and `payments.invoice_id` are UNIQUE, so a replay or a second invoice cannot reuse a payment.

There is no endpoint that sets "paid" directly. Merchant actions require a wallet-signed session, and the merchant address always comes from that session, never from the request body. A 15-second reconciler re-checks hashes that were submitted but not yet confirmed.

### Data storage
SQLite via `bun:sqlite` (WAL, synchronous FULL, one process owns the file). This differs from your Postgres preference. It is fine for a testnet demo, and the schema and constraints carry over directly to Postgres. Say the word and I will move it to Postgres in a container with Drizzle.

### Dependencies added (and why)
- `react-router-dom`: multi-page routing (not preinstalled).
- `qrcode` and `@types/qrcode`: QR generation for receive requests, links and invoices.
- `@types/bun`: types for the server.
Charts are plain SVG, no chart library.

## 5. Risks

| Risk | Mitigation |
| --- | --- |
| The `tx.to == tUSD8` rule rejects payments made through a smart-contract wallet or router | Documented limitation. Can be relaxed to log-only checks if you want it. |
| Public RPC and explorer index are rate-limited and the explorer is third-party | Explorer data is used for history display only. Payment verification uses the RPC. |
| Dashboard totals come from the most recent transfers (up to 300), not the full history | The UI states when a figure is based on recent transfers only. |
| Webhooks with signed deliveries are not built yet | Will be labelled "coming soon" until implemented. |
| No rate limiting yet | To be added on invoice, auth and payment endpoints. |
| The preview iframe may not expose MetaMask | Wallet flows can only be fully exercised in a browser with an injected wallet. |

## 6. What has already been written (before your workflow instruction)

These changes are additive and not yet wired together, so the app does not run yet (`src/App.tsx` is still the starter placeholder).

- Design spec, fonts, Tailwind tokens, global CSS.
- `src/config.ts` switched to QDay, `src/main.tsx` router and theme, Vite proxy, `.gitignore`, `package.json` server script.
- `server/` (database, auth, chain verification, payments, HTTP routes). The server is running on port 3001. Only `/health` and an unauthenticated rejection have been smoke tested.
- `src/lib`, `src/hooks`, `src/components` and the Dashboard, Send, Receive, Payment Links and Activity pages.

Nothing has been type-checked or tested in a browser yet. I am not claiming any of it works.

## 7. Remaining build stages (after approval)

1. Invoices (create, list, detail, cancel, publish) and the public checkout page.
2. Merchant overview, customers, payment history and analytics, with date filters and success rate.
3. Explorer: transaction, address and invoice-reference pages, token and network information.
4. Developers pages (API docs, integration guide, webhooks marked coming soon), wallet and settings pages.
5. App routing, `.env.example`, rate limiting, README.
6. Checks and tests: lint and typecheck, server tests for verification and duplicate prevention against the live RPC, responsive review, then a written test report.

## 8. Future AI payment agent

The server and hooks are kept free of any AI dependency. The planned path:
- Invoice, verification and analytics logic sit behind plain HTTP endpoints, so an agent can call them like any client.
- Agent actions would be proposals (draft invoice, prepared transfer) that a wallet owner approves. Execution would use QDay's documented session-key or agent-wallet features with recipient allow-lists and spend caps, and the model would never hold keys.
- x402 support can be added as a separate paywall route that reuses the same verification module.

## 9. Decisions I need from you

1. Does the working tUSD8 flow exist in another repository? If yes, share it and I will port it.
2. Keep SQLite for now, or move to Postgres with Drizzle?
3. Continue building on the foundations already written, or revert them and start from your plan?
