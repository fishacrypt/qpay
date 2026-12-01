import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConnectKitButton } from 'connectkit'
import { RefreshCw, Wallet } from 'lucide-react'
import { Card, Empty, ErrorNote, PageHeader, Rows, Segmented, Stat } from '@/components/ui'
import { BarChart } from '@/components/Chart'
import { NetworkStatus } from '@/components/NetworkStatus'
import { TransferTable } from '@/components/TransferTable'
import { useAddressTransfers, useMyInvoices } from '@/hooks/data'
import { useWallet } from '@/hooks/wallet'
import { useSession } from '@/hooks/session'
import { bucketize, summarize, type Direction, type Granularity, type Range } from '@/lib/activity'
import { formatTusd8 } from '@/lib/qday'

export function ConnectPrompt({ text }: { text: string }) {
  return (
    <div className="card">
      <Empty
        title="Connect your wallet"
        body={text}
        action={
          <ConnectKitButton.Custom>
            {({ show }) => (
              <button onClick={show} className="btn btn-primary">
                <Wallet size={16} /> Connect wallet
              </button>
            )}
          </ConnectKitButton.Custom>
        }
      />
    </div>
  )
}

export function Dashboard() {
  const { address, tusd8Balance, tusd8Loading, onQday } = useWallet()
  const { session } = useSession()
  const transfers = useAddressTransfers(address)
  const invoices = useMyInvoices()
  const [gran, setGran] = useState<Granularity>('day')
  const [range, setRange] = useState<Range>('30')
  const [dir, setDir] = useState<Direction>('all')
  const [metric, setMetric] = useState<'volume' | 'count'>('volume')

  const items = useMemo(() => transfers.data?.items ?? [], [transfers.data])
  const sum = useMemo(() => (address && transfers.data ? summarize(items, address) : null), [items, address, transfers.data])
  const points = useMemo(() => {
    const p = bucketize(items, address, gran, range, dir)
    return metric === 'count' ? p.map((x) => ({ ...x, value: x.secondary ?? 0, secondary: undefined })) : p
  }, [items, address, gran, range, dir, metric])
  const rangeTotal = points.reduce((total, point) => total + point.value, 0)
  const inv = invoices.data
  const dash = <span className="text-ink-3">—</span>
  const historyNote = transfers.isError && !transfers.data
    ? 'Explorer data unavailable'
    : transfers.data?.truncated
      ? 'Most recent 300 indexed transfers'
      : 'Indexed transfer history for this wallet'
  const refreshActivity = () => { void transfers.refetch() }

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Your tUSD8 payment activity on QDay Aevum Testnet, read live from the chain." actions={
        <>
          <Link to="/send" className="btn btn-primary">Send payment</Link>
          <Link to="/invoices" className="btn btn-ghost">New invoice</Link>
        </>
      } />

      {!address ? (
        <div className="mb-6"><ConnectPrompt text="Connect a wallet to see your balance, payments and invoices. Network status below is public." /></div>
      ) : (
        <>
          {!onQday && <div className="mb-4 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">Your wallet is on another network. Switch to QDay Aevum Testnet to send payments.</div>}
          {transfers.isError && !transfers.data && <div className="mb-4"><ErrorNote>Wallet activity could not be loaded from the QDay explorer. Your onchain balance is separate and may still be available. <button type="button" onClick={refreshActivity} className="ml-2 inline-flex items-center gap-1 font-medium underline underline-offset-2"><RefreshCw size={13} /> Retry</button></ErrorNote></div>}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <Stat label="tUSD8 balance" value={tusd8Balance !== undefined ? formatTusd8(tusd8Balance) : dash} loading={tusd8Loading} tone="brand" sub="Onchain balance" />
            <Stat label="Received" value={sum ? formatTusd8(sum.received) : dash} loading={transfers.isLoading} sub={historyNote} />
            <Stat label="Sent" value={sum ? formatTusd8(sum.sent) : dash} loading={transfers.isLoading} sub={historyNote} />
            <Stat label="Transactions" value={sum ? sum.count.toLocaleString('en-US') : dash} loading={transfers.isLoading} sub={historyNote} />
            <Stat label="Pending invoices" value={inv ? inv.filter((i) => ['unpaid', 'pending'].includes(i.status)).length : dash} loading={!!session && invoices.isLoading} sub={session ? invoices.isError ? 'Could not load invoice data' : 'Unpaid or awaiting confirmation' : 'Sign in on Invoices to view'} />
            <Stat label="Completed invoices" value={inv ? inv.filter((i) => i.status === 'paid').length : dash} loading={!!session && invoices.isLoading} sub={session ? invoices.isError ? 'Could not load invoice data' : 'Verified onchain' : 'Sign in on Invoices to view'} />
          </div>
        </>
      )}

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Payment activity"
          right={
            <div className="flex flex-wrap gap-2">
              <Segmented value={metric} onChange={setMetric} options={[{ id: 'volume', label: 'Volume' }, { id: 'count', label: 'Txns' }]} />
              <Segmented value={gran} onChange={setGran} options={[{ id: 'day', label: 'Daily' }, { id: 'week', label: 'Weekly' }, { id: 'month', label: 'Monthly' }]} />
            </div>
          }
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="label">{metric === 'volume' ? 'Volume in selected range' : 'Transactions in selected range'}</div>
              <div className="num mt-1 text-2xl font-medium tracking-[-0.02em]">
                {address ? rangeTotal.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—'} <span className="text-sm text-ink-3">{metric === 'volume' ? 'tUSD8' : 'txns'}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Segmented value={dir} onChange={setDir} options={[{ id: 'all', label: 'All' }, { id: 'in', label: 'In' }, { id: 'out', label: 'Out' }]} />
              <Segmented value={range} onChange={setRange} options={[{ id: '7', label: '7D' }, { id: '30', label: '30D' }, { id: '90', label: '90D' }, { id: 'all', label: 'All' }]} />
            </div>
          </div>
          {!address ? (
            <Empty title="No wallet connected" body="Connect a wallet to chart your own payment volume." />
          ) : transfers.isLoading ? (
            <div className="skeleton h-60 w-full" />
          ) : transfers.isError && !transfers.data ? (
            <Empty title="Could not load activity" body="The QDay explorer index did not respond. Try again shortly." />
          ) : items.length === 0 ? (
            <Empty title="No tUSD8 activity yet" body="Payments you send or receive will be charted here. Use the faucet or ask a peer for test tUSD8." />
          ) : (
            <>
              <BarChart data={points} unit={metric === 'volume' ? 'tUSD8' : 'txns'} />
              <p className="mt-2 text-xs text-ink-3">{transfers.data?.truncated ? 'Chart uses the most recent 300 indexed transfers; older activity may be excluded.' : 'Chart uses the indexed transfer history returned for this wallet.'}</p>
            </>
          )}
        </Card>
        <NetworkStatus />
      </div>

      <Card title="Recent transactions" pad={false} right={<Link to="/activity" className="text-sm text-brand hover:underline">View all</Link>}>
        {!address ? (
          <Empty title="Connect a wallet" body="Your latest tUSD8 transfers will appear here." />
        ) : transfers.isLoading ? (
          <Rows />
        ) : transfers.isError && !transfers.data ? (
          <Empty title="Recent transactions unavailable" body="The explorer did not return this wallet's transfers. Retry the request to load the latest activity." action={<button type="button" onClick={refreshActivity} className="btn btn-ghost"><RefreshCw size={14} /> Retry</button>} />
        ) : items.length === 0 ? (
          <Empty title="No transactions yet" body="Once this wallet sends or receives tUSD8, the transfers are listed here." />
        ) : (
          <TransferTable items={items.slice(0, 10)} me={address} />
        )}
      </Card>
    </>
  )
}
