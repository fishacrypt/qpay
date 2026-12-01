/**
 * Live verification tests against QDay Aevum Testnet (needs network access).
 * Run: bun test server   (uses a temporary database, never data/qpay.db)
 */
import { beforeAll, describe, expect, test } from 'bun:test'
import { getAddress, type Hex } from 'viem'

process.env.QPAY_DB = `/tmp/qpay-test-${Date.now()}.db`

const { db } = await import('./db')
const { verifyTransfer } = await import('./chain')
const { submitPayment } = await import('./payments')
const { QDAY_EXPLORER_API, TUSD8_ADDRESS } = await import('../src/lib/qday')

interface Item { transaction_hash: string; to: { hash: string }; from: { hash: string }; total: { value: string }; method: string | null; timestamp: string }
let direct: Item
let indirect: Item | undefined

beforeAll(async () => {
  const res = await fetch(`${QDAY_EXPLORER_API}/tokens/${TUSD8_ADDRESS}/transfers`)
  const items = ((await res.json()) as { items: Item[] }).items
  direct = items.find((i) => i.method === 'transfer' && BigInt(i.total.value) > 0n) as Item
  indirect = items.find((i) => i.method && i.method !== 'transfer' && i.method !== 'transferFrom')
  expect(direct).toBeDefined()
})

const want = (over: Partial<{ merchant: string; amount: bigint; notBefore: number; notAfter: number }> = {}) => ({
  merchant: getAddress(over.merchant ?? direct.to.hash),
  amount: over.amount ?? BigInt(direct.total.value),
  notBefore: over.notBefore ?? Date.parse(direct.timestamp) - 3_600_000,
  notAfter: over.notAfter ?? Date.parse(direct.timestamp) + 3_600_000,
})

describe('verifyTransfer (reads the real chain)', () => {
  test('accepts a real, successful tUSD8 transfer', async () => {
    const r = await verifyTransfer(direct.transaction_hash as Hex, want())
    expect(r.ok).toBe(true)
  })
  test('rejects an amount above what was transferred', async () => {
    const r = await verifyTransfer(direct.transaction_hash as Hex, want({ amount: BigInt(direct.total.value) + 1n }))
    expect(r).toMatchObject({ ok: false, code: 'insufficient_amount' })
  })
  test('rejects a different merchant wallet', async () => {
    const r = await verifyTransfer(direct.transaction_hash as Hex, want({ merchant: '0x000000000000000000000000000000000000dEaD' }))
    expect(r).toMatchObject({ ok: false, code: 'no_matching_transfer' })
  })
  test('rejects a payment made before the invoice existed', async () => {
    const r = await verifyTransfer(direct.transaction_hash as Hex, want({ notBefore: Date.parse(direct.timestamp) + 600_000, notAfter: Date.parse(direct.timestamp) + 1_200_000 }))
    expect(r).toMatchObject({ ok: false, code: 'too_early' })
  })
  test('rejects a payment made after expiry', async () => {
    const r = await verifyTransfer(direct.transaction_hash as Hex, want({ notBefore: 0, notAfter: Date.parse(direct.timestamp) - 600_000 }))
    expect(r).toMatchObject({ ok: false, code: 'too_late' })
  })
  test('unknown hash is not_found, never success', async () => {
    const r = await verifyTransfer(`0x${'ab'.repeat(32)}` as Hex, want())
    expect(r).toMatchObject({ ok: false, code: 'not_found' })
  })
  test('rejects transactions that did not call the tUSD8 contract', async () => {
    if (!indirect) return
    const r = await verifyTransfer(indirect.transaction_hash as Hex, want({ merchant: indirect.to.hash, amount: 1n, notBefore: 0, notAfter: Date.now() + 1e9 }))
    expect(r.ok).toBe(false)
  })
})

function makeInvoice(ref: string, n: number, merchant: string, amount: bigint, status = 'unpaid') {
  const t = Date.parse(direct.timestamp)
  db.query(
    `INSERT INTO invoices (ref, merchant, number, customer_name, description, amount, status, created_at, expires_at) VALUES (?, ?, ?, 'Test', 'Test', ?, ?, ?, ?)`,
  ).run(ref, merchant.toLowerCase(), n, Number(amount), status, t - 3_600_000, Date.now() + 86_400_000)
}

describe('submitPayment (database integrity)', () => {
  const a = 'a'.repeat(20)
  const b = 'b'.repeat(20)
  const c = 'c'.repeat(20)

  test('marks paid only after verification, and is idempotent for the same invoice', async () => {
    makeInvoice(a, 1, direct.to.hash, BigInt(direct.total.value))
    const first = await submitPayment(a, direct.transaction_hash as Hex)
    expect(first.state).toBe('paid')
    const again = await submitPayment(a, direct.transaction_hash as Hex)
    expect(again.state).toBe('paid')
    expect(db.query('SELECT COUNT(*) AS n FROM payments').get()).toEqual({ n: 1 })
  })
  test('the same transaction cannot settle a second invoice', async () => {
    makeInvoice(b, 2, direct.to.hash, 1n)
    const out = await submitPayment(b, direct.transaction_hash as Hex)
    expect(out).toMatchObject({ state: 'rejected', code: 'duplicate' })
    expect((db.query('SELECT status FROM invoices WHERE ref = ?').get(b) as { status: string }).status).toBe('unpaid')
  })
  test('cancelled invoices cannot be paid', async () => {
    makeInvoice(c, 3, direct.to.hash, 1n, 'cancelled')
    const out = await submitPayment(c, `0x${'cd'.repeat(32)}` as Hex)
    expect(out).toMatchObject({ state: 'rejected', code: 'not_payable' })
  })
  test('an unconfirmed hash leaves the invoice pending, not paid', async () => {
    const d = 'd'.repeat(20)
    makeInvoice(d, 4, direct.to.hash, 1n)
    const out = await submitPayment(d, `0x${'ef'.repeat(32)}` as Hex)
    expect(out.state).toBe('pending')
    expect((db.query('SELECT status FROM invoices WHERE ref = ?').get(d) as { status: string }).status).toBe('pending')
  })
  test('the schema itself rejects a second payment row for the same hash', () => {
    expect(() =>
      db.query(`INSERT INTO payments (invoice_id, tx_hash, log_index, payer, amount, block_number, block_time, verified_at) VALUES (2, ?, 0, 'x', 1, 1, 1, 1)`).run(direct.transaction_hash.toLowerCase()),
    ).toThrow()
  })
})
