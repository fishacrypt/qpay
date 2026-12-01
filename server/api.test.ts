/** HTTP-level tests: spawns the server on a temp port and database. Run: bun test server */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'

const PORT = 3055
const base = `http://localhost:${PORT}`
let proc: ReturnType<typeof Bun.spawn>
const account = privateKeyToAccount(generatePrivateKey()) // throwaway test key, never a real wallet
let token = ''

interface Inv { ref: string; merchant: string; number: string; amount: string; status: string; customerEmail: string | null; payment: unknown }
interface Resp { chainId: number; message: string; token: string; state: string; invoice: Inv }

const call = async (path: string, init: { method?: string; json?: unknown; auth?: boolean } = {}) => {
  const res = await fetch(base + path, {
    method: init.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(init.auth ? { authorization: `Bearer ${token}` } : {}) },
    body: init.json ? JSON.stringify(init.json) : undefined,
  })
  return { status: res.status, body: (await res.json()) as Resp }
}

beforeAll(async () => {
  proc = Bun.spawn(['bun', 'run', 'server/index.ts'], { env: { ...process.env, QPAY_PORT: String(PORT), QPAY_DB: `/tmp/qpay-api-${Date.now()}.db` }, stdout: 'ignore', stderr: 'ignore' })
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(`${base}/health`)).status > 0) break } catch { await Bun.sleep(150) }
  }
})
afterAll(() => proc.kill())

const body = { customerName: 'Acme', customerEmail: 'ap@acme.test', description: 'Test invoice', amount: '12.5', expiresAt: Date.now() + 86_400_000, status: 'unpaid' }

describe('QPay API', () => {
  test('health reports chain 44005', async () => {
    const r = await call('/health')
    expect(r.body.chainId).toBe(44005)
  })
  test('merchant routes require a session', async () => {
    expect((await call('/invoices')).status).toBe(401)
    expect((await call('/invoices', { method: 'POST', json: body })).status).toBe(401)
  })
  test('a bad signature does not create a session', async () => {
    const n = await call('/auth/nonce', { method: 'POST', json: { address: account.address } })
    const wrong = privateKeyToAccount(generatePrivateKey())
    const sig = await wrong.signMessage({ message: n.body.message })
    expect((await call('/auth/session', { method: 'POST', json: { address: account.address, signature: sig } })).status).toBe(401)
  })
  test('wallet signature creates a session', async () => {
    const n = await call('/auth/nonce', { method: 'POST', json: { address: account.address } })
    const signature = await account.signMessage({ message: n.body.message })
    const s = await call('/auth/session', { method: 'POST', json: { address: account.address, signature } })
    expect(s.status).toBe(200)
    token = s.body.token
    // nonce is single-use
    expect((await call('/auth/session', { method: 'POST', json: { address: account.address, signature } })).status).toBe(401)
  })
  let ref = ''
  test('creates an invoice bound to the signed-in wallet', async () => {
    const r = await call('/invoices', { method: 'POST', auth: true, json: body })
    expect(r.status).toBe(201)
    expect(r.body.invoice.merchant.toLowerCase()).toBe(account.address.toLowerCase())
    expect(r.body.invoice.number).toBe('INV-0001')
    expect(r.body.invoice.amount).toBe('12500000')
    ref = r.body.invoice.ref
  })
  test('cannot create an invoice for another wallet', async () => {
    const r = await call('/invoices', { method: 'POST', auth: true, json: { ...body, merchant: '0x000000000000000000000000000000000000dEaD' } })
    expect(r.status).toBe(403)
  })
  test('rejects invalid input', async () => {
    expect((await call('/invoices', { method: 'POST', auth: true, json: { ...body, amount: '1.1234567' } })).status).toBe(400)
    expect((await call('/invoices', { method: 'POST', auth: true, json: { ...body, amount: '0' } })).status).toBe(400)
    expect((await call('/invoices', { method: 'POST', auth: true, json: { ...body, customerEmail: 'nope' } })).status).toBe(400)
    expect((await call('/invoices', { method: 'POST', auth: true, json: { ...body, expiresAt: Date.now() - 1000 } })).status).toBe(400)
  })
  test('public view hides the customer email, owner view shows it', async () => {
    expect((await call(`/invoices/${ref}`)).body.invoice.customerEmail).toBeNull()
    expect((await call(`/invoices/${ref}`, { auth: true })).body.invoice.customerEmail).toBe('ap@acme.test')
  })
  test('a customer-submitted hash that is not on chain never marks the invoice paid', async () => {
    const r = await call(`/invoices/${ref}/payments`, { method: 'POST', json: { txHash: `0x${'12'.repeat(32)}` } })
    expect(r.body.state).toBe('pending')
    expect(r.body.invoice.status).toBe('pending')
    expect(r.body.invoice.payment).toBeNull()
  })
  test('malformed hashes are rejected', async () => {
    expect((await call(`/invoices/${ref}/payments`, { method: 'POST', json: { txHash: '0x123' } })).status).toBe(400)
  })
  test('there is no way to mark an invoice paid directly', async () => {
    for (const p of ['/paid', '/mark-paid', '/status']) expect((await call(`/invoices/${ref}${p}`, { method: 'POST', auth: true, json: { status: 'paid' } })).status).toBe(404)
  })
  test('pending invoices cannot be cancelled mid-payment; drafts can', async () => {
    expect((await call(`/invoices/${ref}/cancel`, { method: 'POST', auth: true })).status).toBe(409)
    const d = await call('/invoices', { method: 'POST', auth: true, json: { ...body, status: 'draft' } })
    expect(d.body.invoice.status).toBe('draft')
    expect((await call(`/invoices/${d.body.invoice.ref}/payments`, { method: 'POST', json: { txHash: `0x${'34'.repeat(32)}` } })).body.state).toBe('rejected')
    expect((await call(`/invoices/${d.body.invoice.ref}/cancel`, { method: 'POST', auth: true })).body.invoice.status).toBe('cancelled')
  })
})
