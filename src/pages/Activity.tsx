import { useMemo, useState } from 'react'
import { Card, Empty, PageHeader, Rows, Segmented } from '@/components/ui'
import { TransferTable } from '@/components/TransferTable'
import { ConnectPrompt } from './Dashboard'
import { useAddressTransfers } from '@/hooks/data'
import { useWallet } from '@/hooks/wallet'
import { dirOf, type Direction } from '@/lib/activity'

const PAGE = 25

export function Activity() {
  const { address } = useWallet()
  const q = useAddressTransfers(address, 20)
  const [dir, setDir] = useState<Direction>('all')
  const [text, setText] = useState('')
  const [page, setPage] = useState(0)

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase()
    return (q.data?.items ?? []).filter((x) => {
      if (address && dir !== 'all' && dirOf(x, address) !== dir) return false
      return !t || x.hash.toLowerCase().includes(t) || x.from.toLowerCase().includes(t) || x.to.toLowerCase().includes(t)
    })
  }, [q.data, dir, text, address])
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))

  return (
    <>
      <PageHeader title="Payment activity" subtitle="Every tUSD8 transfer to or from your wallet, newest first." />
      {!address ? (
        <ConnectPrompt text="Connect a wallet to see its tUSD8 transfer history." />
      ) : (
        <Card
          pad={false}
          title={`${rows.length.toLocaleString('en-US')} transfers`}
          right={
            <div className="flex flex-wrap items-center gap-2">
              <input className="field num !w-56 !py-2 text-xs" placeholder="Filter hash or address" value={text} onChange={(e) => { setText(e.target.value); setPage(0) }} />
              <Segmented value={dir} onChange={(v) => { setDir(v); setPage(0) }} options={[{ id: 'all', label: 'All' }, { id: 'in', label: 'Received' }, { id: 'out', label: 'Sent' }]} />
            </div>
          }
        >
          {q.isLoading ? <Rows n={8} /> : q.isError ? <Empty title="Could not load transfers" body="The QDay explorer index did not respond. Try again shortly." /> : rows.length === 0 ? (
            <Empty title="No matching transfers" body={q.data?.items.length ? 'Adjust your filters.' : 'This wallet has no tUSD8 transfers yet.'} />
          ) : (
            <>
              <TransferTable items={rows.slice(page * PAGE, (page + 1) * PAGE)} me={address} />
              <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-ink-3">
                <span className="num">Page {page + 1} / {pages}{q.data?.truncated ? ' · older transfers not loaded' : ''}</span>
                <div className="flex gap-2">
                  <button className="btn btn-ghost !min-h-[32px] !px-3" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                  <button className="btn btn-ghost !min-h-[32px] !px-3" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}
    </>
  )
}
