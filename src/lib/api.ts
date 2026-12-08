
import { QDAY_EXPLORER_API, TUSD8_ADDRESS } from './qday'

/* ---------- QPay server (invoices, verification) ---------- */

export type InvoiceStatus = 'draft' | 'unpaid' | 'pending' | 'paid' | 'expired' | 'cancelled'

export interface Invoice {
  ref: string
  number: string
  merchant: string
  customerName: string
  customerEmail: string | null
  description: string
  amount: string // base units
  status: InvoiceStatus
  createdAt: number
  expiresAt: number
  paidAt: number | null
  pendingTx: string | null

  // Payment network and token
  chainId: number
  token: string
  tokenSymbol: string
  tokenName: string

  payment: {
    txHash: string
    payer: string
    amount: string
    blockNumber: number
    blockTime: number
    verifiedAt: number
  } | null
}

const TOKEN_KEY = 'qpay.session'

export interface Session {
  token: string
  address: string
  expiresAt: number
}

export function loadSession(address?: string): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as Session | null
    if (!s || s.expiresAt < Date.now()) return null
    if (address && s.address.toLowerCase() !== address.toLowerCase()) return null
    return s
  } catch {
    return null
  }
}

export const saveSession = (s: Session) =>
  localStorage.setItem(TOKEN_KEY, JSON.stringify(s))

export const clearSession = () =>
  localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message)
  }
}

export async function api<T>(
  path: string,
  init: RequestInit & { json?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers = new Headers(init.headers)

  if (init.json !== undefined) {
    headers.set('content-type', 'application/json')
  }

  if (init.auth) {
    const s = loadSession()
    if (s) headers.set('authorization', `Bearer ${s.token}`)
  }

  let res: Response

  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    })
  } catch {
    throw new ApiError('Cannot reach the QPay server.', 0)
  }

  const body = (await res.json().catch(() => ({}))) as {
    error?: string
    message?: string
  }

  if (!res.ok && res.status !== 422 && res.status !== 409) {
    throw new ApiError(body.error ?? 'Request failed.', res.status, body)
  }

  if (!res.ok) {
    throw new ApiError(body.message ?? body.error ?? 'Request failed.', res.status, body)
  }

  return body as T
}

/* ---------- QDay explorer indexer (read-only history) ---------- */

export interface Transfer {
  hash: string
  from: string
  to: string
  value: string // base units
  block: number
  time: number // ms
  logIndex: number
  method: string | null
}

interface BsTransfer {
  transaction_hash: string
  from: { hash: string }
  to: { hash: string }
  total: { value: string }
  block_number: number
  timestamp: string
  log_index: number
  method: string | null
}

interface BsPage {
  items: BsTransfer[]
  next_page_params: Record<string, string | number> | null
}

const mapTransfer = (t: BsTransfer): Transfer => ({
  hash: t.transaction_hash,
  from: t.from.hash,
  to: t.to.hash,
  value: t.total.value,
  block: t.block_number,
  time: Date.parse(t.timestamp),
  logIndex: t.log_index,
  method: t.method,
})

async function bs<T>(
  path: string,
  params?: Record<string, string | number>,
): Promise<T> {
  const qs = params
    ? `?${new URLSearchParams(
        Object.entries(params).map(([k, v]) => [k, String(v)]),
      ).toString()}`
    : ''

  const res = await fetch(`${QDAY_EXPLORER_API}${path}${qs}`)

  if (!res.ok) {
    throw new Error(`Explorer index returned ${res.status}`)
  }

  return (await res.json()) as T
}

/** Fetches up to `maxPages` pages (50 each) of tUSD8 transfers for an address, newest first. */
export async function fetchAddressTransfers(
  address: string,
  maxPages = 6,
): Promise<{ items: Transfer[]; truncated: boolean }> {
  const items: Transfer[] = []
  let cursor: Record<string, string | number> | null = {}
  let pages = 0

  while (cursor && pages < maxPages) {
    const page: BsPage = await bs<BsPage>(
      `/addresses/${address}/token-transfers`,
      {
        type: 'ERC-20',
        token: TUSD8_ADDRESS,
        ...cursor,
      },
    )

    items.push(...page.items.map(mapTransfer))
    cursor = page.next_page_params
    pages += 1
  }

  return { items, truncated: cursor !== null }
}

export async function fetchLatestTransfers(): Promise<Transfer[]> {
  const page = await bs<BsPage>(`/tokens/${TUSD8_ADDRESS}/transfers`)
  return page.items.map(mapTransfer)
}

export interface TokenStats {
  holders: number
  totalSupply: string
  decimals: number
  name: string
  symbol: string
}

export async function fetchTokenStats(): Promise<TokenStats> {
  const t = await bs<{
    holders: string
    total_supply: string
    decimals: string
    name: string
    symbol: string
  }>(`/tokens/${TUSD8_ADDRESS}`)

  return {
    holders: Number(t.holders),
    totalSupply: t.total_supply,
    decimals: Number(t.decimals),
    name: t.name,
    symbol: t.symbol,
  }
}

export interface NetworkStats {
  totalBlocks: number
  totalTransactions: number
  totalAddresses: number
  avgBlockTimeMs: number
  transactionsToday: number
}

export async function fetchNetworkStats(): Promise<NetworkStats> {
  const s = await bs<{
    total_blocks: string
    total_transactions: string
    total_addresses: string
    average_block_time: number
    transactions_today: string
  }>('/stats')

  return {
    totalBlocks: Number(s.total_blocks),
    totalTransactions: Number(s.total_transactions),
    totalAddresses: Number(s.total_addresses),
    avgBlockTimeMs: s.average_block_time,
    transactionsToday: Number(s.transactions_today),
  }
}
