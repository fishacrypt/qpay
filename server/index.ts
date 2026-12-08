import { getAddress, isAddress } from 'viem'
import { db, randomHex, type InvoiceRow, type PaymentRow } from './db'
import { authenticate, createNonce, createSession, destroySession } from './auth'
import { client, assertCorrectNetwork } from './chain'
import { getInvoiceByRef, getPaymentForInvoice, reconcilePending, submitPayment, sweepExpired } from './payments'
import {
  QDAY_CHAIN_ID,
  TUSD8_ADDRESS,
  isHexHash,
  parseTusd8,
} from '../src/lib/qday'

import {
  QMS_CHAIN_ID,
  QMS_TOKEN,
  QMS_EXPLORER_URL,
} from '../src/lib/qms'
import type { Hex } from 'viem'

const PORT = Number(process.env.QPAY_PORT || process.env.PORT || 3001)
const MAX_AMOUNT = 1_000_000_000n * 1_000_000n // 1e9 tUSD8 in base units
const DAY = 86_400_000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const fail = (status: number, error: string) => json({ error }, status)

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const text = await req.text()
  if (text.length > 8_000) return null
  try {
    const v = JSON.parse(text) as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null)

const serializePayment = (p: PaymentRow | null) =>
  p && {
    txHash: p.tx_hash,
    payer: p.payer,
    amount: String(p.amount),
    blockNumber: p.block_number,
    blockTime: p.block_time,
    verifiedAt: p.verified_at,
  }

/** Public view: never includes the customer email. */
function serializeInvoice(inv: InvoiceRow, owner: boolean) {
  return {
    ref: inv.ref,
    number: `INV-${String(inv.number).padStart(4, '0')}`,
    merchant: getAddress(inv.merchant),
    customerName: inv.customer_name,
    customerEmail: owner ? inv.customer_email : null,
    description: inv.description,
    amount: String(inv.amount),
    status: inv.status,
    createdAt: inv.created_at,
    expiresAt: inv.expires_at,
    paidAt: inv.paid_at,
    pendingTx: inv.pending_tx,
    token: inv.token_address,
chainId: inv.chain_id,
tokenSymbol: inv.chain_id === QMS_CHAIN_ID ? QMS_TOKEN.symbol : 'tUSD8',
tokenName: inv.chain_id === QMS_CHAIN_ID ? QMS_TOKEN.name : 'tUSD8',
explorerUrl:
  inv.chain_id === QMS_CHAIN_ID
    ? QMS_EXPLORER_URL
    : 'https://explorer.testnet.qday.network',
    payment: serializePayment(getPaymentForInvoice(inv.id)),
  }
}

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const m = req.method

  if (m === 'GET' && path === '/health') {
    try {
      await assertCorrectNetwork()
      const block = await client.getBlockNumber()
      return json({ ok: true, chainId: QDAY_CHAIN_ID, latestBlock: block.toString() })
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : 'rpc error' }, 503)
    }
  }

  // ---- auth ----
  if (m === 'POST' && path === '/auth/nonce') {
    const b = await readBody(req)
    const out = typeof b?.address === 'string' ? createNonce(b.address) : null
    return out ? json(out) : fail(400, 'Invalid address.')
  }
  if (m === 'POST' && path === '/auth/session') {
    const b = await readBody(req)
    if (typeof b?.address !== 'string' || typeof b.signature !== 'string') return fail(400, 'Invalid request.')
    const s = await createSession(b.address, b.signature)
    return s ? json({ ...s, address: getAddress(b.address) }) : fail(401, 'Signature could not be verified.')
  }
  if (m === 'POST' && path === '/auth/logout') {
    destroySession(req)
    return json({ ok: true })
  }

  // ---- merchant invoices (authenticated) ----
  if (path === '/invoices' && m === 'GET') {
    const me = authenticate(req)
    if (!me) return fail(401, 'Sign in with your wallet first.')
    sweepExpired()
    const rows = db.query<InvoiceRow, [string]>('SELECT * FROM invoices WHERE merchant = ? ORDER BY created_at DESC LIMIT 500').all(me)
    return json({ invoices: rows.map((r) => serializeInvoice(r, true)) })
  }

  if (path === '/invoices' && m === 'POST') {
    const me = authenticate(req)
    if (!me) return fail(401, 'Sign in with your wallet first.')
    const b = await readBody(req)
    if (!b) return fail(400, 'Invalid request body.')

    const customerName = str(b.customerName, 80)
    const description = str(b.description, 240)
    const email = b.customerEmail ? str(b.customerEmail, 120) : null
    if (!customerName) return fail(400, 'Customer name is required (max 80 characters).')
    if (!description) return fail(400, 'Description is required (max 240 characters).')
    if (b.customerEmail && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return fail(400, 'Customer email is not valid.')
    const amount = typeof b.amount === 'string' ? parseTusd8(b.amount) : null

if (!amount || amount > MAX_AMOUNT) {
  return fail(400, 'Amount must be a positive payment value with up to 6 decimals.')
}

// Existing clients that omit chainId continue using QDay.
const chainId = b.chainId === undefined ? QDAY_CHAIN_ID : b.chainId

if (
  typeof chainId !== 'number' ||
  (chainId !== QDAY_CHAIN_ID && chainId !== QMS_CHAIN_ID)
) {
  return fail(400, 'Unsupported payment network.')
}

// The server selects the token. Never accept a client-supplied token address.
const tokenAddress =
  chainId === QMS_CHAIN_ID ? QMS_TOKEN.address : TUSD8_ADDRESS
    const now = Date.now()
    const expiresAt = typeof b.expiresAt === 'number' ? b.expiresAt : 0
    if (!(expiresAt > now + 60_000 && expiresAt <= now + 365 * DAY)) return fail(400, 'Expiry must be between 1 minute and 365 days from now.')
    const status = b.status === 'draft' ? 'draft' : 'unpaid'
    // The merchant wallet is always the authenticated wallet, never a client-supplied value.
    const merchant = me
    if (typeof b.merchant === 'string' && isAddress(b.merchant, { strict: false }) && b.merchant.toLowerCase() !== me) {
      return fail(403, 'Invoices can only be created for the wallet you are signed in with.')
    }

    const ref = randomHex(10)
    const create = db.transaction(() => {
      const next = db.query<{ n: number }, [string]>('SELECT COALESCE(MAX(number), 0) + 1 AS n FROM invoices WHERE merchant = ?').get(merchant)?.n ?? 1
      db.query(
  `INSERT INTO invoices (
    ref,
    merchant,
    number,
    customer_name,
    customer_email,
    description,
    amount,
    status,
    created_at,
    expires_at,
    chain_id,
    token_address
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(
  ref,
  merchant,
  next,
  customerName,
  email,
  description,
  Number(amount),
  status,
  now,
  expiresAt,
  chainId,
  tokenAddress,
)
    })
    create()
    const inv = getInvoiceByRef(ref)
    return inv ? json({ invoice: serializeInvoice(inv, true) }, 201) : fail(500, 'Could not create invoice.')
  }

  const invMatch = path.match(/^\/invoices\/([a-f0-9]{20})(\/[a-z]+)?$/)
  if (invMatch) {
    const ref = invMatch[1]
    const sub = invMatch[2]
    const inv = getInvoiceByRef(ref)
    if (!inv) return fail(404, 'Invoice not found.')

    if (!sub && m === 'GET') {
      const me = authenticate(req)
      return json({ invoice: serializeInvoice(inv, me === inv.merchant) })
    }

    if (sub === '/publish' && m === 'POST') {
      const me = authenticate(req)
      if (me !== inv.merchant) return fail(403, 'Only the merchant can publish this invoice.')
      if (inv.status !== 'draft') return fail(409, 'Only draft invoices can be published.')
      const expiresAt = inv.expires_at > Date.now() ? inv.expires_at : 0
      if (!expiresAt) return fail(409, 'This draft has already passed its expiry date. Create a new invoice.')
      db.query(`UPDATE invoices SET status = 'unpaid' WHERE id = ? AND status = 'draft'`).run(inv.id)
      return json({ invoice: serializeInvoice(getInvoiceByRef(ref) as InvoiceRow, true) })
    }

    if (sub === '/cancel' && m === 'POST') {
      const me = authenticate(req)
      if (me !== inv.merchant) return fail(403, 'Only the merchant can cancel this invoice.')
      if (inv.status !== 'draft' && inv.status !== 'unpaid') return fail(409, `A ${inv.status} invoice cannot be cancelled.`)
      db.query(`UPDATE invoices SET status = 'cancelled' WHERE id = ? AND status IN ('draft','unpaid')`).run(inv.id)
      return json({ invoice: serializeInvoice(getInvoiceByRef(ref) as InvoiceRow, true) })
    }

    // Anyone (a customer) may submit a hash; the server decides everything from the chain.
    if (sub === '/payments' && m === 'POST') {
      const b = await readBody(req)
      const hash = typeof b?.txHash === 'string' ? b.txHash.trim() : ''
      if (!isHexHash(hash)) return fail(400, 'Enter a valid 32-byte transaction hash.')
      try {
        const out = await submitPayment(ref, hash.toLowerCase() as Hex)
        const fresh = getInvoiceByRef(ref) as InvoiceRow
        const view = serializeInvoice(fresh, authenticate(req) === fresh.merchant)
        if (out.state === 'rejected') return json({ state: 'rejected', code: out.code, message: out.message, invoice: view }, out.code === 'duplicate' ? 409 : 422)
        return json({ state: out.state, message: out.state === 'pending' ? out.message : 'Payment verified onchain.', invoice: view })
      } catch (e) {
        console.error('[payments]', e)
        return fail(502, 'Could not reach the selected network RPC to verify this payment. Try again shortly.')
      }
    }
  }

  // ---- explorer association ----
  const txMatch = path.match(/^\/lookup\/tx\/(0x[0-9a-fA-F]{64})$/)
  if (txMatch && m === 'GET') {
    const row = db
      .query<{ ref: string }, [string]>('SELECT i.ref AS ref FROM payments p JOIN invoices i ON i.id = p.invoice_id WHERE p.tx_hash = ?')
      .get(txMatch[1].toLowerCase())
    const inv = row ? getInvoiceByRef(row.ref) : null
    return json({ invoice: inv ? serializeInvoice(inv, false) : null })
  }

  return fail(404, 'Not found.')
}

/** Fixed-window in-memory limiter. The API is only reachable through the Vite proxy, which forwards the client IP. */
const hits = new Map<string, { n: number; reset: number }>()
function limited(req: Request, ip: string): number {
  const p = new URL(req.url).pathname
  const [group, max] = p.startsWith('/auth') ? ['auth', 20] : req.method === 'POST' && p.startsWith('/invoices') ? ['write', 40] : ['read', 300]
  const key = `${group}:${ip}`
  const now = Date.now()
  const h = hits.get(key)
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + 60_000 })
    return 0
  }
  h.n += 1
  return h.n > max ? Math.ceil((h.reset - now) / 1000) : 0
}
setInterval(() => {
  const now = Date.now()
  for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
}, 60_000)

Bun.serve({
  port: PORT,
  async fetch(req, server) {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || server.requestIP(req)?.address || 'unknown'
    const wait = limited(req, ip)
    if (wait) return new Response(JSON.stringify({ error: 'Too many requests. Slow down.' }), { status: 429, headers: { 'content-type': 'application/json', 'retry-after': String(wait) } })
    try {
      return await handle(req)
    } catch (e) {
      console.error('[server]', e)
      return fail(500, 'Internal error.')
    }
  },
})

setInterval(() => void reconcilePending(), 15_000)
sweepExpired()
console.log(`[qpay] api listening on :${PORT}`)
