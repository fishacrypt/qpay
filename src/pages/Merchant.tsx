import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { MerchantGate } from '@/components/MerchantGate'
import { BarChart } from '@/components/Chart'
import { InvoiceTable } from './Invoices'
import { AddressLink, Card, Empty, PageHeader, Rows, Segmented, Stat, Table, TxLink } from '@/components/ui'
import { useMyInvoices } from '@/hooks/data'
import { bucketize, type Granularity, type Range } from '@/lib/activity'
import type { Invoice, Transfer } from '@/lib/api'
import { fmtDate, fmtDateTime, timeAgo } from '@/lib/format'
import { formatTusd8, plainTusd8 } from '@/lib/qday'

type Paid = Invoice & { payment: NonNullable<Invoice['payment']> }
const isPaid = (i: Invoice): i is Paid => i.status === 'paid' && !!i.payment

function useData() {
  const q = useMyInvoices()
  return useMemo(() => {
    const invoices = q.data ?? []
    const paid = invoices.filter(isPaid)
    const volume = paid.reduce((a, i) => a + BigInt(i.payment.amount), 0n)
    const open = invoices.filter((i) => i.status === 'unpaid' || i.status === 'pending')
    const openValue = open.reduce((a, i) => a + BigInt(i.amount), 0n)
    return { q, invoices, paid, volume, open, openValue }
  }, [q])
}

const asTransfers = (paid: Paid[]): Transfer[] =>
  paid.map((i) => ({ hash: i.payment.txHash, from: i.payment.payer, to: i.merchant, value: i.payment.amount, block: i.payment.blockNumber, time: i.payment.blockTime, logIndex: 0, method: null }))

function customersOf(invoices: Invoice[]) {
  const map = new Map<string, { name: string; email: string | null; invoices: number; paid: number; total: bigint; last: number }>()
  for (const i of invoices) {
    if (i.status === 'draft') continue
    const key = (i.customerEmail || i.customerName).toLowerCase()
    const c = map.get(key) ?? { name: i.customerName, email: i.customerEmail, invoices: 0, paid: 0, total: 0n, last: 0 }
    c.invoices += 1
    if (isPaid(i)) {
      c.paid += 1
      c.total += BigInt(i.payment.amount)
    }
    c.last = Math.max(c.last, i.createdAt)
    map.set(key, c)
  }
  return [...map.values()].sort((a, b) => b.last - a.last)
}

function NoInvoices() {
  return (
    <Empty
      title="No invoices yet"
      body="Merchant figures are built from invoices that QPay has verified onchain. Create your first invoice to get started."
      action={<Link to="/invoices" className="btn btn-primary"><Plus size={16} /> Create invoice</Link>}
    />
  )
}

function OverviewBody() {
  const d = useData()
  return (
    <>
      <PageHeader title="Merchant overview" subtitle="Invoice revenue verified onchain. Only payments QPay has confirmed against the chain are counted." actions={<Link to="/invoices" className="btn btn-primary"><Plus size={16} /> New invoice</Link>} />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Verified revenue" tone="brand" loading={d.q.isLoading} value={`${formatTusd8(d.volume)}`} sub="tUSD8 from paid invoices" />
        <Stat label="Paid invoices" loading={d.q.isLoading} value={d.paid.length} sub={`of ${d.invoices.filter((i) => i.status !== 'draft').length} issued`} />
        <Stat label="Outstanding" loading={d.q.isLoading} value={d.open.length} sub={`${formatTusd8(d.openValue)} tUSD8 awaiting payment`} />
        <Stat label="Customers" loading={d.q.isLoading} value={customersOf(d.invoices).length} sub="Unique billed customers" />
      </div>
      <Card title="Recent invoices" pad={false} right={<Link to="/invoices" className="text-sm text-brand hover:underline">View all</Link>}>
        {d.q.isLoading ? <Rows /> : d.invoices.length === 0 ? <NoInvoices /> : <InvoiceTable items={d.invoices.slice(0, 8)} />}
      </Card>
    </>
  )
}

function CustomersBody() {
  const d = useData()
  const rows = useMemo(() => customersOf(d.invoices), [d.invoices])
  return (
    <>
      <PageHeader title="Customers" subtitle="People and businesses you have billed, grouped by email or name." />
      <Card pad={false}>
        {d.q.isLoading ? <Rows /> : rows.length === 0 ? <NoInvoices /> : (
          <Table head={['Customer', 'Invoices', 'Paid', 'Total paid', 'Last invoice']}>
            {rows.map((c) => (
              <tr key={c.email ?? c.name} className="border-b border-line last:border-0">
                <td className="td font-sans"><div>{c.name}</div>{c.email && <div className="text-xs text-ink-3">{c.email}</div>}</td>
                <td className="td">{c.invoices}</td>
                <td className="td">{c.paid}</td>
                <td className="td">{formatTusd8(c.total)} <span className="text-ink-3">tUSD8</span></td>
                <td className="td text-ink-2">{fmtDate(c.last)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  )
}

function HistoryBody() {
  const d = useData()
  const [text, setText] = useState('')
  const t = text.trim().toLowerCase()
  const rows = d.paid.filter((i) => !t || [i.number, i.customerName, i.payment.txHash, i.payment.payer].some((v) => v.toLowerCase().includes(t))).sort((a, b) => b.payment.blockTime - a.payment.blockTime)
  return (
    <>
      <PageHeader title="Payment history" subtitle="Every invoice payment QPay has verified against the chain." />
      <Card pad={false} title={`${rows.length} payment${rows.length === 1 ? '' : 's'}`} right={<input className="field num !w-56 !py-2 text-xs" placeholder="Filter invoice, customer, hash" value={text} onChange={(e) => setText(e.target.value)} />}>
        {d.q.isLoading ? <Rows /> : d.paid.length === 0 ? (
          <Empty title="No verified payments yet" body="Payments appear here once a customer pays an invoice and QPay confirms the transfer onchain." />
        ) : rows.length === 0 ? <Empty title="No matching payments" /> : (
          <Table head={['Invoice', 'Customer', 'Payer', 'Tx hash', 'Amount', 'Paid']}>
            {rows.map((i) => (
              <tr key={i.ref} className="border-b border-line last:border-0">
                <td className="td"><Link className="text-brand hover:underline" to={`/invoices/${i.ref}`}>{i.number}</Link></td>
                <td className="td font-sans">{i.customerName}</td>
                <td className="td"><AddressLink address={i.payment.payer} /></td>
                <td className="td"><TxLink hash={i.payment.txHash} /></td>
                <td className="td whitespace-nowrap text-brand">+{formatTusd8(i.payment.amount, 4)} <span className="text-ink-3">tUSD8</span></td>
                <td className="td whitespace-nowrap text-ink-2" title={fmtDateTime(i.payment.blockTime)}>{timeAgo(i.payment.blockTime)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  )
}

function AnalyticsBody() {
  const d = useData()
  const [range, setRange] = useState<Range>('30')
  const [gran, setGran] = useState<Granularity>('day')
  const [now] = useState(() => Date.now())
  const cutoff = range === 'all' ? 0 : now - Number(range) * 86_400_000
  const inRange = useMemo(() => d.paid.filter((i) => i.payment.blockTime >= cutoff), [d.paid, cutoff])
  const volume = inRange.reduce((a, i) => a + BigInt(i.payment.amount), 0n)
  const avg = inRange.length ? volume / BigInt(inRange.length) : 0n
  const issued = d.invoices.filter((i) => i.status !== 'draft' && i.createdAt >= cutoff)
  const rangeExpired = issued.filter((i) => i.status === 'expired').length
  const rate = inRange.length + rangeExpired ? (inRange.length / (inRange.length + rangeExpired)) * 100 : null
  const points = useMemo(() => bucketize(asTransfers(inRange), undefined, gran, range, 'all'), [inRange, gran, range])
  const recent = useMemo(() => customersOf(d.invoices).slice(0, 6), [d.invoices])
  const statusCounts = (['paid', 'pending', 'unpaid', 'expired', 'cancelled'] as const).map((s) => ({ s, n: issued.filter((i) => i.status === s).length }))
  const maxN = Math.max(1, ...statusCounts.map((x) => x.n))
  const bar: Record<string, string> = { paid: 'bg-brand', pending: 'bg-warn', unpaid: 'bg-info', expired: 'bg-ink-4', cancelled: 'bg-danger' }

  return (
    <>
      <PageHeader title="Analytics" subtitle="Computed from invoices and onchain-verified payments. Direct transfers to your wallet that are not tied to an invoice are not included." actions={
        <>
          <Segmented value={gran} onChange={setGran} options={[{ id: 'day', label: 'Daily' }, { id: 'week', label: 'Weekly' }, { id: 'month', label: 'Monthly' }]} />
          <Segmented value={range} onChange={setRange} options={[{ id: '7', label: '7D' }, { id: '30', label: '30D' }, { id: '90', label: '90D' }, { id: 'all', label: 'All' }]} />
        </>
      } />
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Stat label="Payment volume" tone="brand" loading={d.q.isLoading} value={formatTusd8(volume)} sub="tUSD8 in range" />
        <Stat label="Successful payments" loading={d.q.isLoading} value={inRange.length} sub="Verified onchain" />
        <Stat label="Outstanding" loading={d.q.isLoading} value={d.open.length} sub={`${formatTusd8(d.openValue)} tUSD8 unpaid`} />
        <Stat label="Average payment" loading={d.q.isLoading} value={inRange.length ? formatTusd8(avg) : '—'} sub="tUSD8 per payment" />
        <Stat label="Success rate" loading={d.q.isLoading} value={rate === null ? '—' : `${rate.toFixed(0)}%`} sub="Paid ÷ (paid + expired)" />
      </div>
      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Card title="Payment volume over time" className="xl:col-span-2">
          {d.q.isLoading ? <div className="skeleton h-60 w-full" /> : inRange.length === 0 ? (
            <Empty title="No verified payments in this range" body={d.invoices.length === 0 ? 'Create an invoice and share its checkout link to start collecting payments.' : 'Try a longer date range, or wait for outstanding invoices to be paid.'} />
          ) : <BarChart data={points} unit="tUSD8" />}
        </Card>
        <Card title="Invoices by status">
          {issued.length === 0 ? <Empty title="No invoices in this range" /> : (
            <ul className="space-y-4">
              {statusCounts.map(({ s, n }) => (
                <li key={s}>
                  <div className="mb-1.5 flex justify-between font-mono text-xs"><span className="capitalize text-ink-2">{s}</span><span className="num">{n}</span></div>
                  <div className="h-2 rounded-full bg-wash-2"><div className={`h-2 rounded-full ${bar[s]}`} style={{ width: `${(n / maxN) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card title="Most recent customers" pad={false}>
        {d.q.isLoading ? <Rows n={3} /> : recent.length === 0 ? <NoInvoices /> : (
          <Table head={['Customer', 'Invoices', 'Total paid', 'Last invoice']}>
            {recent.map((c) => (
              <tr key={c.email ?? c.name} className="border-b border-line last:border-0">
                <td className="td font-sans">{c.name}</td>
                <td className="td">{c.invoices}</td>
                <td className="td">{plainTusd8(c.total)} <span className="text-ink-3">tUSD8</span></td>
                <td className="td text-ink-2">{timeAgo(c.last)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  )
}

export const MerchantOverview = () => <MerchantGate>{() => <OverviewBody />}</MerchantGate>
export const Customers = () => <MerchantGate>{() => <CustomersBody />}</MerchantGate>
export const PaymentHistory = () => <MerchantGate>{() => <HistoryBody />}</MerchantGate>
export const Analytics = () => <MerchantGate>{() => <AnalyticsBody />}</MerchantGate>
