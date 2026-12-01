export const short = (v: string, head = 6, tail = 4) =>
  v.length <= head + tail + 3 ? v : `${v.slice(0, head)}…${v.slice(-tail)}`

export const shortHash = (v: string) => short(v, 8, 6)

const dtf = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const df = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

export const fmtDateTime = (ms: number) => dtf.format(new Date(ms))
export const fmtDate = (ms: number) => df.format(new Date(ms))

export function timeAgo(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - ms) / 1000))
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

export function timeUntil(ms: number, now = Date.now()): string {
  const s = Math.floor((ms - now) / 1000)
  if (s <= 0) return 'expired'
  const d = Math.floor(s / 86400)
  if (d >= 1) return `${d}d left`
  const h = Math.floor(s / 3600)
  if (h >= 1) return `${h}h left`
  return `${Math.max(1, Math.floor(s / 60))}m left`
}

/** Short, user-facing messages for wallet and RPC errors. */
export function friendlyError(e: unknown): string {
  const err = e as { code?: number; shortMessage?: string; message?: string } | undefined
  const msg = (err?.shortMessage ?? err?.message ?? '').toLowerCase()
  if (err?.code === 4001 || msg.includes('user rejected') || msg.includes('user denied')) return 'Request cancelled in wallet.'
  if (msg.includes('insufficient funds')) return 'Not enough tQDAY to pay for gas.'
  if (msg.includes('exceeds balance') || msg.includes('transfer amount exceeds')) return 'Not enough tUSD8 for this payment.'
  if (msg.includes('reverted')) return 'The transaction was reverted by the contract.'
  if (msg.includes('network') || msg.includes('timeout') || msg.includes('fetch')) return 'Network issue. Check your connection and retry.'
  return err?.shortMessage ?? 'Something went wrong. Please try again.'
}

export const isUserRejection = (e: unknown) => friendlyError(e) === 'Request cancelled in wallet.'
