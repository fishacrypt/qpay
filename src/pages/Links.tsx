import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Card, CopyButton, Empty, Field, PageHeader, Table } from '@/components/ui'
import { QR, useShareLink } from '@/components/QR'
import { ConnectPrompt } from './Dashboard'
import { payPath } from './Receive'
import { useWallet } from '@/hooks/wallet'
import { fmtDate, short } from '@/lib/format'
import { parseTusd8 } from '@/lib/qday'

interface SavedLink { id: string; path: string; label: string; amount: string; to: string; createdAt: number }
const KEY = 'qpay.links'
const load = (): SavedLink[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedLink[] } catch { return [] }
}

function LinkRow({ l, onDelete, onOpen }: { l: SavedLink; onDelete: () => void; onOpen: () => void }) {
  const link = useShareLink(l.path)
  return (
    <tr className="border-b border-line last:border-0">
      <td className="td font-sans">{l.label || <span className="text-ink-3">Untitled</span>}</td>
      <td className="td">{l.amount ? `${l.amount} tUSD8` : <span className="text-ink-3">Any amount</span>}</td>
      <td className="td">{short(l.to)}</td>
      <td className="td text-ink-2">{fmtDate(l.createdAt)}</td>
      <td className="td">
        <div className="flex items-center gap-1">
          <button className="rounded-lg px-2 py-1 text-xs text-brand hover:bg-wash-3" onClick={onOpen}>QR</button>
          <CopyButton value={link ?? ''} label="Copy link" />
          <button aria-label="Delete link" className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 hover:bg-danger-soft hover:text-danger" onClick={onDelete}><Trash2 size={14} /></button>
        </div>
      </td>
    </tr>
  )
}

export function Links() {
  const { address } = useWallet()
  const [links, setLinks] = useState<SavedLink[]>(load)
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [shown, setShown] = useState<SavedLink | null>(null)
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(links)), [links])
  const amountErr = amount && !parseTusd8(amount) ? 'Enter a positive amount with up to 6 decimals.' : null
  const shownLink = useShareLink(shown?.path ?? null)

  if (!address) {
    return (
      <>
        <PageHeader title="Payment links" subtitle="Create reusable links that open a ready-to-pay page." />
        <ConnectPrompt text="Connect your wallet so links pay out to your address." />
      </>
    )
  }
  const mine = links.filter((l) => l.to.toLowerCase() === address.toLowerCase())

  return (
    <>
      <PageHeader title="Payment links" subtitle="Reusable pay-me links. Anyone who opens one can connect a wallet and pay you in tUSD8." />
      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card title="Create a link" className="lg:col-span-1">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (amountErr) return
              const l: SavedLink = { id: crypto.randomUUID(), label: label.trim(), amount: amount.trim(), to: address, createdAt: Date.now(), path: payPath(address, amount.trim(), label.trim()) }
              setLinks([l, ...links])
              setShown(l)
              setLabel('')
              setAmount('')
            }}
          >
            <Field label="Label"><input className="field" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Coffee, design work…" /></Field>
            <Field label="Fixed amount (optional)" error={amountErr}><input className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Any amount" /></Field>
            <button className="btn btn-primary w-full" disabled={!!amountErr}>Create link</button>
            <p className="text-xs text-ink-3">Links are saved in this browser. They are static payment requests: they are not tracked or verified by QPay. Use invoices when you need verified settlement.</p>
          </form>
        </Card>
        <Card title="Your links" pad={false} className="lg:col-span-2">
          {mine.length === 0 ? (
            <Empty title="No payment links yet" body="Create your first link to start accepting tUSD8 from anyone." />
          ) : (
            <Table head={['Label', 'Amount', 'Pays to', 'Created', '']}>
              {mine.map((l) => (
                <LinkRow key={l.id} l={l} onOpen={() => setShown(l)} onDelete={() => { setLinks(links.filter((x) => x.id !== l.id)); if (shown?.id === l.id) setShown(null) }} />
              ))}
            </Table>
          )}
        </Card>
      </div>
      {shown && (
        <Card title={shown.label || 'Payment link'}>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {shownLink ? <QR value={shownLink} label="Payment link QR" /> : <div className="skeleton h-[244px] w-[244px]" />}
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-2"><input readOnly className="field num text-xs" value={shownLink ?? 'Preparing link…'} /><CopyButton value={shownLink ?? ''} className="!h-11 !w-11 shrink-0 bg-wash-2" /></div>
              <p className="text-sm text-ink-2">{shown.amount ? `Requests ${shown.amount} tUSD8.` : 'The payer chooses the amount.'}</p>
            </div>
          </div>
        </Card>
      )}
    </>
  )
}
