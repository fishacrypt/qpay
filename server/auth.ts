import { getAddress, isAddress, verifyMessage, type Hex } from 'viem'
import { db, randomHex, sha256Hex } from './db'
import { QDAY_CHAIN_ID } from '../src/lib/qday'

const NONCE_TTL = 10 * 60_000
const SESSION_TTL = 24 * 3600_000

export function signInMessage(address: string, nonce: string, expires: number): string {
  return [
    'Sign in to QPay',
    '',
    'This proves you control the wallet. It costs nothing and sends no transaction.',
    '',
    `Address: ${address}`,
    `Chain: QDay Aevum Testnet (${QDAY_CHAIN_ID})`,
    `Nonce: ${nonce}`,
    `Expires: ${new Date(expires).toISOString()}`,
  ].join('\n')
}

export function createNonce(addressRaw: string): { message: string } | null {
  if (!isAddress(addressRaw, { strict: false })) return null
  const address = getAddress(addressRaw)
  const nonce = randomHex(16)
  const expires = Date.now() + NONCE_TTL
  db.query('INSERT INTO nonces (address, nonce, expires_at) VALUES (?, ?, ?) ON CONFLICT(address) DO UPDATE SET nonce = excluded.nonce, expires_at = excluded.expires_at').run(
    address.toLowerCase(),
    nonce,
    expires,
  )
  return { message: signInMessage(address, nonce, expires) }
}

export async function createSession(addressRaw: string, signature: string): Promise<{ token: string; expiresAt: number } | null> {
  if (!isAddress(addressRaw, { strict: false }) || !/^0x[0-9a-fA-F]+$/.test(signature)) return null
  const address = getAddress(addressRaw)
  const row = db.query<{ nonce: string; expires_at: number }, [string]>('SELECT nonce, expires_at FROM nonces WHERE address = ?').get(address.toLowerCase())
  if (!row || row.expires_at < Date.now()) return null
  const valid = await verifyMessage({ address, message: signInMessage(address, row.nonce, row.expires_at), signature: signature as Hex }).catch(() => false)
  if (!valid) return null
  db.query('DELETE FROM nonces WHERE address = ?').run(address.toLowerCase()) // single use
  const token = randomHex(32)
  const expiresAt = Date.now() + SESSION_TTL
  db.query('INSERT INTO sessions (token_hash, address, expires_at) VALUES (?, ?, ?)').run(sha256Hex(token), address.toLowerCase(), expiresAt)
  db.query('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  return { token, expiresAt }
}

/** Returns the lowercase wallet address bound to a bearer token, or null. */
export function authenticate(req: Request): string | null {
  const h = req.headers.get('authorization')
  if (!h?.startsWith('Bearer ')) return null
  const row = db
    .query<{ address: string; expires_at: number }, [string]>('SELECT address, expires_at FROM sessions WHERE token_hash = ?')
    .get(sha256Hex(h.slice(7)))
  return row && row.expires_at > Date.now() ? row.address : null
}

export function destroySession(req: Request): void {
  const h = req.headers.get('authorization')
  if (h?.startsWith('Bearer ')) db.query('DELETE FROM sessions WHERE token_hash = ?').run(sha256Hex(h.slice(7)))
}
