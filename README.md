# QPay

Stablecoin payments and programmable commerce powered by QDay. QPay lets merchants and individuals request, receive, verify and manage tUSD8 payments on QDay Aevum Testnet: send and receive payments, QR codes and payment links, invoices with a customer checkout page, merchant analytics, and a built-in transaction explorer.

Built with [Arc Studio](https://studio.arc.io)

## Tech stack

- React 18, Vite, TypeScript, Tailwind CSS
- wagmi, viem, ConnectKit (injected wallets such as MetaMask)
- Bun HTTP server with SQLite for invoices and payment verification
- Network: QDay Aevum Testnet (chain ID 44005), token tUSD8 (6 decimals)

## Development

Prerequisites: [Bun](https://bun.sh).

```bash
bun install
bun run server   # QPay API on http://localhost:3001
bun run dev      # app on http://localhost:5173 (proxies /api to the server)
```

Other commands:

```bash
bun run check              # lint and typecheck the app
bunx tsc -p server --noEmit  # typecheck the server
bun run test:server        # server tests (use the live QDay RPC and a temporary database)
bun run build              # production build
```

### Environment variables

Copy `.env.example` to `.env`. All are optional.

| Name | Purpose |
| --- | --- |
| `QPAY_PORT` | Port for the API server (default 3001) |
| `QDAY_RPC_URL` | Your own QDay Aevum Testnet RPC for server-side verification (default: the public RPC) |
| `QPAY_DB` | Path of the SQLite database file (default `data/qpay.db`) |

## Notes

- Wallets: you need tQDAY for gas (QDay faucet) and tUSD8 to pay.
- Webhooks are not implemented yet.
- Design notes are in `docs/design-spec.md`, and the architecture plan is in `docs/audit-and-plan.md`.
