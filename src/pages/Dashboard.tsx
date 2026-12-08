
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConnectKitButton } from 'connectkit'
import { RefreshCw, Wallet } from 'lucide-react'
import { Card, Empty, ErrorNote, PageHeader, Rows, Segmented, Stat } from '@/components/ui'
import { BarChart } from '@/components/Chart'
import { NetworkStatus } from '@/components/NetworkStatus'
import { TransferTable } from '@/components/TransferTable'
import { useAddressTransfers, useMyInvoices } from '@/hooks/data'
import { useNetworkWallet, type SupportedChainId } from '@/hooks/wallet'
import { useSession } from '@/hooks/session'
import { bucketize, summarize, type Direction, type Granularity, type Range } from '@/lib/activity'
import { formatTusd8, QDAY_CHAIN_ID, TUSD8_ADDRESS } from '@/lib/qday'
import { QMS_CHAIN_ID, QMS_TOKEN } from '@/lib/qms'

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
  const { session } = useSession()
  const invoices = useMyInvoices()
  const [selectedChain, setSelectedChain] = useState<SupportedChainId | null>(null)

  const isQms = selectedChain === QMS_CHAIN_ID
  const tokenAddress = isQms ? QMS_TOKEN.address : TUSD8_ADDRESS
  const tokenSymbol = isQms ? QMS_TOKEN.symbol : 'tUSD8'
  const networkName = isQms ? 'QMS Testnet' : 'QDay Aevum Testnet'

  const wallet = useNetworkWallet(
    selectedChain ?? QDAY_CHAIN_ID,
    tokenAddress,
  )

  const address = wallet.address
  const transfers = useAddressTransfers(
    selectedChain === QDAY_CHAIN_ID ? address : undefined,
  )

  const [gran, setGran] = useState<Granularity>('day')
  const [range, setRange] = useState<Range>('30')
  const [dir, setDir] = useState<Direction>('all')
  const [metric, setMetric] = useState<'volume' | 'count'>('volume')

  const items = useMemo(
    () => transfers.data?.items ?? [],
    [transfers.data],
  )

  const sum = useMemo(
    () => selectedChain === QDAY_CHAIN_ID && address && transfers.data
      ? summarize(items, address)
      : null,
    [items, address, transfers.data, selectedChain],
  )

  const points = useMemo(() => {
    if (selectedChain !== QDAY_CHAIN_ID || !address) return []
    const p = bucketize(items, address, gran, range, dir)
    return metric === 'count'
      ? p.map((x) => ({ ...x, value: x.secondary ?? 0, secondary: undefined }))
      : p
  }, [items, address, gran, range, dir, metric, selectedChain])

  const rangeTotal = points.reduce((total, point) => total + point.value, 0)
  const inv = invoices.data
  const dash = <span className="text-ink-3">—</span>

  const historyNote = transfers.isError && !transfers.data
    ? 'Explorer data unavailable'
    : transfers.data?.truncated
      ? 'Most recent 300 indexed transfers'
      : 'Indexed transfer history for this wallet'

  const refreshActivity = () => {
    void transfers.refetch()
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="View your payment balances, activity and merchant invoices across supported networks."
        actions={
          <>
            <Link to="/send" className="btn btn-primary">Send payment</Link>
            <Link to="/invoices" className="btn btn-ghost">New invoice</Link>
          </>
        }
      />

      <Card title="Select network">
        <p className="mb-3 text-sm text-ink-3">
          Choose which network you want to view. QPay does not select a network automatically.
        </p>
        <Segmented
          value={selectedChain === null ? '' : String(selectedChain)}
          onChange={(value) => {
            setSelectedChain(
              value === String(QMS_CHAIN_ID)
                ? QMS_CHAIN_ID
                : value === String(QDAY_CHAIN_ID)
                  ? QDAY_CHAIN_ID
                  : null,
            )
          }}
          options={[
            { id: String(QMS_CHAIN_ID), label: 'QMS Testnet · qUSD' },
            { id: String(QDAY_CHAIN_ID), label: 'QDay Aevum · tUSD8' },
          ]}
        />
      </Card>

      {selectedChain === null ? (
        <div className="mt-6">
          <Empty
            title="Choose a network"
            body="Select QMS Testnet or QDay Aevum above to view the corresponding wallet balance and payment activity."
          />
        </div>
      ) : !address ? (
        <div className="mt-6">
          <ConnectPrompt text={`Connect your wallet to view your ${networkName} balance and payment activity.`} />
        </div>
      ) : (
        <>
          <div className="mb-6 mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
            <Stat
              label={`${tokenSymbol} balance`}
              value={wallet.tokenBalance !== undefined ? formatTusd8(wallet.tokenBalance) : dash}
              sub={`Onchain balance · ${networkName}`}
              tone="brand"
            />
            <Stat
              label="Pending invoices"
              value={inv ? inv.filter((i) => ['unpaid', 'pending'].includes(i.status)).length : dash}
              loading={!!session && invoices.isLoading}
              sub={session ? invoices.isError ? 'Could not load invoice data' : 'Unpaid or awaiting confirmation' : 'Sign in on Invoices to view'}
            />
            <Stat
              label="Completed invoices"
              value={inv ? inv.filter((i) => i.status === 'paid').length : dash}
              loading={!!session && invoices.isLoading}
              sub={session ? invoices.isError ? 'Could not load invoice data' : 'Verified onchain' : 'Sign in on Invoices to view'}
            />
            <Stat
              label="Network"
              value={networkName}
              sub={`Chain ID ${selectedChain}`}
            />
          </div>

          {selectedChain === QDAY_CHAIN_ID ? (
            <>
              {transfers.isError && !transfers.data && (
                <div className="mb-4">
                  <ErrorNote>
                    QDay explorer data unavailable.
                    <button
                      type="button"
                      onClick={refreshActivity}
                      className="ml-2 inline-flex items-center gap-1 font-medium underline underline-offset-2"
                    >
                      <RefreshCw size={13} /> Retry
                    </button>
                  </ErrorNote>
                </div>
              )}

              <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
                <Stat label="Received" value={sum ? formatTusd8(sum.received) : dash} loading={transfers.isLoading} sub={historyNote} />
                <Stat label="Sent" value={sum ? formatTusd8(sum.sent) : dash} loading={transfers.isLoading} sub={historyNote} />
                <Stat label="Transactions" value={sum ? sum.count.toLocaleString('en-US') : dash} loading={transfers.isLoading} sub={historyNote} />
              </div>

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
                        {rangeTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                        <span className="text-sm text-ink-3">{metric === 'volume' ? 'tUSD8' : 'txns'}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Segmented value={dir} onChange={setDir} options={[{ id: 'all', label: 'All' }, { id: 'in', label: 'In' }, { id: 'out', label: 'Out' }]} />
                      <Segmented value={range} onChange={setRange} options={[{ id: '7', label: '7D' }, { id: '30', label: '30D' }, { id: '90', label: '90D' }, { id: 'all', label: 'All' }]} />
                    </div>
                  </div>

                  {transfers.isLoading ? (
                    <div className="skeleton h-60 w-full" />
                  ) : transfers.isError && !transfers.data ? (
                    <Empty title="Could not load activity" body="The QDay explorer index did not respond. Try again shortly." />
                  ) : items.length === 0 ? (
                    <Empty title="No tUSD8 activity yet" body="Payments you send or receive will be charted here." />
                  ) : (
                    <>
                      <BarChart data={points} unit={metric === 'volume' ? 'tUSD8' : 'txns'} />
                      <p className="mt-2 text-xs text-ink-3">
                        {transfers.data?.truncated
                          ? 'Chart uses the most recent 300 indexed transfers.'
                          : 'Chart uses the indexed transfer history returned for this wallet.'}
                      </p>
                    </>
                  )}
                </Card>
                <NetworkStatus />
              </div>

              <Card title="Recent transactions" pad={false} right={<Link to="/activity" className="text-sm text-brand hover:underline">View all</Link>}>
                {transfers.isLoading ? (
                  <Rows />
                ) : transfers.isError && !transfers.data ? (
                  <Empty title="Recent transactions unavailable" body="The explorer did not return this wallet's transfers." action={<button type="button" onClick={refreshActivity} className="btn btn-ghost"><RefreshCw size={14} /> Retry</button>} />
                ) : items.length === 0 ? (
                  <Empty title="No transactions yet" body="Once this wallet sends or receives tUSD8, the transfers are listed here." />
                ) : (
                  <TransferTable items={items.slice(0, 10)} me={address} />
                )}
              </Card>
            </>
          ) : (
            <div className="mt-6 grid gap-6">
              <Card title="QMS payment activity">
                <Empty
                  title="QMS balance is available"
                  body="Your qUSD balance is read from QMS Testnet. QMS transaction indexing is not connected yet, so QMS transfer charts and history will appear after that integration is added."
                />
              </Card>
            </div>
          )}
        </>
      )}
    </>
  )
}
