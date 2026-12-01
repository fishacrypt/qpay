import { CopyButton, Card, PageHeader, Badge } from '@/components/ui'
import { TUSD8_ADDRESS } from '@/lib/qday'

function Code({ children }: { children: string }) {
  return (
    <div className="relative rounded-xl border border-line bg-app">
      <div className="absolute right-2 top-2"><CopyButton value={children} label="Copy code" /></div>
      <pre className="num overflow-x-auto p-4 pr-12 text-[12px] leading-relaxed text-ink-2"><code>{children}</code></pre>
    </div>
  )
}

const ENDPOINTS: { m: string; p: string; auth: string; d: string }[] = [
  { m: 'GET', p: '/api/health', auth: 'Public', d: 'RPC connectivity, chain ID and latest block.' },
  { m: 'POST', p: '/api/auth/nonce', auth: 'Public', d: 'Request a sign-in message for a wallet address.' },
  { m: 'POST', p: '/api/auth/session', auth: 'Public', d: 'Exchange the wallet signature for a 24-hour bearer token.' },
  { m: 'GET', p: '/api/invoices', auth: 'Bearer', d: 'List your invoices.' },
  { m: 'POST', p: '/api/invoices', auth: 'Bearer', d: 'Create an invoice. The merchant is always the signed-in wallet.' },
  { m: 'GET', p: '/api/invoices/:ref', auth: 'Public', d: 'Public invoice view (customer email is hidden unless you are the merchant).' },
  { m: 'POST', p: '/api/invoices/:ref/publish', auth: 'Bearer', d: 'Move a draft to unpaid.' },
  { m: 'POST', p: '/api/invoices/:ref/cancel', auth: 'Bearer', d: 'Cancel a draft or unpaid invoice.' },
  { m: 'POST', p: '/api/invoices/:ref/payments', auth: 'Public', d: 'Submit a transaction hash. The server verifies it onchain and decides the result.' },
  { m: 'GET', p: '/api/lookup/tx/:hash', auth: 'Public', d: 'Find the invoice a verified transaction settled, if any.' },
]

export function ApiDocs() {
  return (
    <>
      <PageHeader title="API documentation" subtitle="The same HTTP API the QPay app uses. There is no endpoint that marks an invoice paid directly: only a verified transaction can." />
      <Card title="Endpoints" pad={false} className="mb-6">
        <div className="divide-y divide-line">
          {ENDPOINTS.map((e) => (
            <div key={e.m + e.p} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
              <span className={`num w-12 shrink-0 text-xs ${e.m === 'GET' ? 'text-info' : 'text-brand'}`}>{e.m}</span>
              <code className="num min-w-0 break-all text-[13px]">{e.p}</code>
              <span className="text-sm text-ink-2 sm:ml-auto sm:max-w-[48%] sm:text-right">{e.d}</span>
              <Badge status="neutral">{e.auth}</Badge>
            </div>
          ))}
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Verification rules">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-2">
            <li>The RPC must report chain 44005.</li>
            <li>The transaction and a successful receipt exist.</li>
            <li>The transaction calls the tUSD8 contract ({TUSD8_ADDRESS.slice(0, 10)}…).</li>
            <li>A tUSD8 Transfer event goes to the merchant for at least the invoice amount.</li>
            <li>The block time falls between invoice creation and expiry.</li>
            <li>The invoice is unpaid or pending, and the hash was never used before.</li>
          </ol>
        </Card>
        <Card title="Submit a payment">
          <Code>{`curl -X POST $QPAY/api/invoices/<ref>/payments \\
  -H 'content-type: application/json' \\
  -d '{"txHash":"0x…"}'

# 200 {"state":"paid" | "pending", "invoice":{…}}
# 422 {"state":"rejected","code":"insufficient_amount",…}
# 409 {"code":"duplicate",…}`}</Code>
        </Card>
      </div>
    </>
  )
}

export function Guide() {
  return (
    <>
      <PageHeader title="Integration guide" subtitle="Accept tUSD8 from your own site using QPay invoices." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="1. Create an invoice">
          <p className="mb-3 text-sm text-ink-2">Sign in with your wallet in QPay, then create an invoice. Amounts are decimal strings with up to 6 decimals.</p>
          <Code>{`POST /api/invoices
Authorization: Bearer <session token>
{
  "customerName": "Acme Ltd",
  "description": "November retainer",
  "amount": "25.00",
  "expiresAt": 1767225600000,
  "status": "unpaid"
}`}</Code>
        </Card>
        <Card title="2. Send the customer to checkout">
          <p className="text-sm text-ink-2">Redirect to <code className="num text-brand">/pay/&lt;ref&gt;</code>. The customer connects a wallet and pays directly to you. QPay never holds funds.</p>
        </Card>
        <Card title="3. Pay with a wallet QR">
          <p className="mb-3 text-sm text-ink-2">Wallet QR codes follow ERC-681 and pin the network and token:</p>
          <Code>{`ethereum:${TUSD8_ADDRESS}@44005/transfer
  ?address=<merchant>&uint256=25000000`}</Code>
          <p className="mt-3 text-xs text-ink-3">25 tUSD8 = 25,000,000 base units (6 decimals).</p>
        </Card>
        <Card title="4. Confirm payment">
          <p className="text-sm text-ink-2">Poll <code className="num text-brand">GET /api/invoices/&lt;ref&gt;</code> until <code className="num">status</code> is <code className="num">paid</code>. Never trust a client-side success message. Submit the hash to <code className="num text-brand">/payments</code> if the customer paid outside the checkout page.</p>
        </Card>
      </div>
    </>
  )
}

export function Webhooks() {
  return (
    <>
      <PageHeader title="Webhooks" subtitle="Signed server-to-server notifications for invoice events." actions={<Badge status="pending">Coming soon</Badge>} />
      <Card>
        <div className="space-y-3 text-sm text-ink-2">
          <p className="text-[15px] font-medium text-white">Not available yet</p>
          <p>Webhook delivery is not implemented, so QPay will not send any events today. Use <code className="num text-brand">GET /api/invoices/&lt;ref&gt;</code> to check an invoice status in the meantime.</p>
          <p>Planned: <code className="num">invoice.paid</code>, <code className="num">invoice.expired</code> and <code className="num">invoice.cancelled</code> events, each signed with an HMAC-SHA256 header over the raw body and a timestamp, so receivers can reject forged or replayed deliveries.</p>
        </div>
      </Card>
    </>
  )
}
