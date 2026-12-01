import type { Transfer } from './api'
import type { Point } from '@/components/Chart'
import { plainTusd8 } from './qday'

export type Granularity = 'day' | 'week' | 'month'
export type Range = '7' | '30' | '90' | 'all'
export type Direction = 'all' | 'in' | 'out'

export const dirOf = (t: Transfer, me: string): 'in' | 'out' | 'self' =>
  t.from.toLowerCase() === me.toLowerCase() ? (t.to.toLowerCase() === me.toLowerCase() ? 'self' : 'out') : 'in'

export function summarize(transfers: Transfer[], me: string) {
  let received = 0n
  let sent = 0n
  for (const t of transfers) {
    const d = dirOf(t, me)
    if (d === 'in') received += BigInt(t.value)
    else if (d === 'out') sent += BigInt(t.value)
  }
  return { received, sent, count: transfers.length }
}

const startOf = (ms: number, g: Granularity): Date => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  if (g === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  if (g === 'month') d.setDate(1)
  return d
}
const next = (d: Date, g: Granularity): Date => {
  const n = new Date(d)
  if (g === 'day') n.setDate(n.getDate() + 1)
  if (g === 'week') n.setDate(n.getDate() + 7)
  if (g === 'month') n.setMonth(n.getMonth() + 1)
  return n
}
const lab = (d: Date, g: Granularity) =>
  g === 'month' ? d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })

/** Buckets real transfers into chart points. Empty buckets are kept so gaps in activity are visible. */
export function bucketize(transfers: Transfer[], me: string | undefined, g: Granularity, range: Range, dir: Direction, now = Date.now()): Point[] {
  const rows = transfers.filter((t) => {
    if (!me || dir === 'all') return true
    const d = dirOf(t, me)
    return d === dir || d === 'self'
  })
  const cutoff = range === 'all' ? (rows.length ? Math.min(...rows.map((r) => r.time)) : now) : now - Number(range) * 86_400_000
  const filtered = rows.filter((t) => t.time >= cutoff)
  const map = new Map<number, { v: number; n: number }>()
  for (const t of filtered) {
    const k = startOf(t.time, g).getTime()
    const cur = map.get(k) ?? { v: 0, n: 0 }
    cur.v += Number(plainTusd8(t.value))
    cur.n += 1
    map.set(k, cur)
  }
  const out: Point[] = []
  let cur = startOf(cutoff, g)
  const end = startOf(now, g)
  let guard = 0
  while (cur.getTime() <= end.getTime() && guard++ < 400) {
    const b = map.get(cur.getTime())
    out.push({ label: lab(cur, g), value: b?.v ?? 0, secondary: b?.n ?? 0, detail: g === 'week' ? `Week of ${lab(cur, g)}` : lab(cur, g) })
    cur = next(cur, g)
  }
  return out
}
