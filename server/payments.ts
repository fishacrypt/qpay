import { getAddress, type Hex } from 'viem'
import { db, type InvoiceRow, type PaymentRow } from './db'
import { verifyTransfer, type VerifyFailure } from './chain'

/** Moves unpaid invoices past their expiry to 'expired'. Pending invoices are left for the verifier. */
export function sweepExpired(now = Date.now()): void {
  db.query(`UPDATE invoices SET status = 'expired' WHERE status = 'unpaid' AND expires_at < ?`).run(now)
}

export const getInvoiceByRef = (ref: string): InvoiceRow | null => {
  sweepExpired()
  return db.query<InvoiceRow, [string]>('SELECT * FROM invoices WHERE ref = ?').get(ref)
}

export const getPaymentForInvoice = (invoiceId: number): PaymentRow | null =>
  db.query<PaymentRow, [number]>('SELECT * FROM payments WHERE invoice_id = ?').get(invoiceId)

export type SubmitOutcome =
  | { state: 'paid'; payment: PaymentRow }
  | { state: 'pending'; message: string }
  | { state: 'rejected'; code: VerifyFailure | 'duplicate' | 'not_payable'; message: string }

const FINAL_FAILURES: VerifyFailure[] = ['reverted', 'wrong_contract', 'no_matching_transfer', 'insufficient_amount', 'too_early', 'too_late']

/**
 * The single path that can mark an invoice paid. It re-reads the invoice, verifies the chain, then
 * writes payment + status in one transaction guarded by UNIQUE constraints.
 */
export async function submitPayment(ref: string, txHash: Hex): Promise<SubmitOutcome> {
  const inv = getInvoiceByRef(ref)
  if (!inv) return { state: 'rejected', code: 'not_payable', message: 'Invoice not found.' }
  if (inv.status === 'paid') {
    const p = getPaymentForInvoice(inv.id)
    if (p && p.tx_hash === txHash.toLowerCase()) return { state: 'paid', payment: p }
    return { state: 'rejected', code: 'not_payable', message: 'This invoice has already been paid.' }
  }
  if (inv.status !== 'unpaid' && inv.status !== 'pending') {
    return { state: 'rejected', code: 'not_payable', message: `This invoice is ${inv.status} and cannot be paid.` }
  }

  const hash = txHash.toLowerCase()
  const taken = db.query<{ invoice_id: number }, [string]>('SELECT invoice_id FROM payments WHERE tx_hash = ?').get(hash)
  if (taken) return { state: 'rejected', code: 'duplicate', message: 'This transaction has already been applied to an invoice.' }

  const result = await verifyTransfer(txHash, {
    merchant: getAddress(inv.merchant),
    amount: BigInt(inv.amount),
    notBefore: Math.floor(inv.created_at / 1000) * 1000,
    notAfter: inv.expires_at,
  })

  if (!result.ok) {
    if (result.code === 'not_found') {
      db.query(`UPDATE invoices SET status = 'pending', pending_tx = ?, pending_since = COALESCE(pending_since, ?) WHERE id = ? AND status IN ('unpaid','pending')`).run(
        hash,
        Date.now(),
        inv.id,
      )
      return { state: 'pending', message: result.message }
    }
    if (FINAL_FAILURES.includes(result.code) && inv.status === 'pending' && inv.pending_tx === hash) {
      db.query(`UPDATE invoices SET status = 'unpaid', pending_tx = NULL, pending_since = NULL WHERE id = ? AND status = 'pending'`).run(inv.id)
    }
    return { state: 'rejected', code: result.code, message: result.message }
  }

  try {
    const settle = db.transaction(() => {
      const fresh = db.query<InvoiceRow, [number]>('SELECT * FROM invoices WHERE id = ?').get(inv.id)
      if (!fresh || (fresh.status !== 'unpaid' && fresh.status !== 'pending')) throw new Error('NOT_PAYABLE')
      db.query(
        `INSERT INTO payments (invoice_id, tx_hash, log_index, payer, amount, block_number, block_time, verified_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(inv.id, hash, result.logIndex, result.payer.toLowerCase(), Number(result.amount), Number(result.blockNumber), result.blockTime, Date.now())
      db.query(`UPDATE invoices SET status = 'paid', paid_at = ?, pending_tx = NULL, pending_since = NULL WHERE id = ?`).run(result.blockTime, inv.id)
    })
    settle()
  } catch (e) {
    const msg = e instanceof Error ? e.message : ''
    if (msg.includes('UNIQUE')) return { state: 'rejected', code: 'duplicate', message: 'This transaction has already been applied to an invoice.' }
    if (msg === 'NOT_PAYABLE') return { state: 'rejected', code: 'not_payable', message: 'This invoice can no longer be paid.' }
    throw e
  }
  const payment = getPaymentForInvoice(inv.id)
  if (!payment) throw new Error('payment row missing after settle')
  return { state: 'paid', payment }
}

/** Re-checks invoices whose customer submitted a hash that was not yet confirmed. */
export async function reconcilePending(): Promise<void> {
  const rows = db.query<InvoiceRow, []>(`SELECT * FROM invoices WHERE status = 'pending' AND pending_tx IS NOT NULL`).all()
  for (const inv of rows) {
    try {
      const out = await submitPayment(inv.ref, inv.pending_tx as Hex)
      const stale = inv.pending_since != null && Date.now() - inv.pending_since > 10 * 60_000
      if (out.state === 'pending' && stale) {
        db.query(`UPDATE invoices SET status = 'unpaid', pending_tx = NULL, pending_since = NULL WHERE id = ? AND status = 'pending'`).run(inv.id)
      }
    } catch (e) {
      console.error('[reconcile]', inv.ref, e instanceof Error ? e.message : e)
    }
  }
  sweepExpired()
}
