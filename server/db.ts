import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'

/**
 * Single-process SQLite store (see docker skill: one process per .db file, WAL + FULL sync).
 * Integrity rules live in the schema so no code path can bypass them:
 *  - payments.tx_hash is UNIQUE: one transaction can settle at most one invoice.
 *  - payments.invoice_id is UNIQUE: one invoice has at most one settling payment.
 *  - status is constrained to the allowed set.
 * The only code that writes status = 'paid' is server/payments.ts after onchain verification.
 */
const dir = `${import.meta.dir}/../data`
mkdirSync(dir, { recursive: true })

export const db = new Database(process.env.QPAY_DB || `${dir}/qpay.db`, { create: true })
db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;')

db.exec(`
CREATE TABLE IF NOT EXISTS invoices (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ref           TEXT NOT NULL UNIQUE,
  merchant      TEXT NOT NULL,
  number        INTEGER NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  description   TEXT NOT NULL,
  amount        INTEGER NOT NULL CHECK (amount > 0),
  status        TEXT NOT NULL CHECK (status IN ('draft','unpaid','pending','paid','expired','cancelled')),
  created_at    INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL,
  paid_at       INTEGER,
  pending_tx    TEXT,
  pending_since INTEGER,
  UNIQUE (merchant, number)
);
CREATE INDEX IF NOT EXISTS idx_invoices_merchant ON invoices (merchant, created_at DESC);

CREATE TABLE IF NOT EXISTS payments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id   INTEGER NOT NULL UNIQUE REFERENCES invoices (id),
  tx_hash      TEXT NOT NULL UNIQUE,
  log_index    INTEGER NOT NULL,
  payer        TEXT NOT NULL,
  amount       INTEGER NOT NULL CHECK (amount > 0),
  block_number INTEGER NOT NULL,
  block_time   INTEGER NOT NULL,
  verified_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  address    TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS nonces (
  address    TEXT PRIMARY KEY,
  nonce      TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
`)

export type InvoiceStatus = 'draft' | 'unpaid' | 'pending' | 'paid' | 'expired' | 'cancelled'

export interface InvoiceRow {
  id: number
  ref: string
  merchant: string
  number: number
  customer_name: string
  customer_email: string | null
  description: string
  amount: number
  status: InvoiceStatus
  created_at: number
  expires_at: number
  paid_at: number | null
  pending_tx: string | null
  pending_since: number | null
}

export interface PaymentRow {
  id: number
  invoice_id: number
  tx_hash: string
  log_index: number
  payer: string
  amount: number
  block_number: number
  block_time: number
  verified_at: number
}

export const sha256Hex = (v: string) => new Bun.CryptoHasher('sha256').update(v).digest('hex')
export const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')
