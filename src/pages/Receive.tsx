import { useMemo, useState } from 'react'
import { Card, CopyButton, Field, PageHeader, Segmented } from '@/components/ui'
import { QR, useShareLink } from '@/components/QR'
import { ConnectPrompt } from './Dashboard'
import { useWallet } from '@/hooks/wallet'
import { paymentUri, parseTusd8 } from '@/lib/qday'

export function payPath(to: string, amount: string, memo: string): string {
  const q = new URLSearchParams({ to })
  if (amount) q.set('amount', amount)
  if (memo) q.set('memo', memo)
  return `/p?${q.toString()}`
}

export function Receive() {
  const { address } = useWallet()
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [mode, setMode] = useState<'wallet' | 'link'>('wallet')
  const raw = amount ? parseTusd8(amount) : null
  const amountErr = amount && !raw ? 'Enter a positive amount with up to 6 decimals.' : null

  const path = useMemo(() => (address && !amountErr ? payPath(address, amount, memo.trim()) : null), [address, amount, amountErr, memo])
  const link = useShareLink(path)
  const uri = address && !amountErr ? paymentUri(address, raw ?? undefined) : null
  const qrValue = mode === 'wallet' ? uri : link

  if (!address) {
    return (
      <>
        <PageHeader title="Receive payment" subtitle="Share your address, QR code or a payment link to get paid in tUSD8." />
        <ConnectPrompt text="Connect your wallet to generate your receive address and payment requests." />
      </>
    )
  }

  return (
    <>
      <PageHeader title="Receive payment" subtitle="Share your address, QR code or a payment link to get paid in tUSD8 on QDay Aevum Testnet." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card title="Your receive address">
            <div className="num break-all rounded-xl bg-wash px-4 py-3.5 text-[13px]">{address}</div>
            <div className="mt-3 flex items-center gap-2 text-xs text-ink-3">
              <CopyButton value={address} label="Copy address" /> Copy address. Only send tUSD8 on QDay Aevum Testnet (chain 44005) to this address.
            </div>
          </Card>
          <Card title="Payment request">
            <div className="space-y-4">
              <Field label="Requested amount (optional)" error={amountErr} hint="Leave empty to let the payer choose.">
                <input className="field num" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </Field>
              <Field label="Note (optional)">
                <input className="field" maxLength={80} placeholder="What is this payment for?" value={memo} onChange={(e) => setMemo(e.target.value)} />
              </Field>
              <Field label="Shareable payment link">
                <div className="flex items-center gap-2">
                  <input readOnly className="field num min-w-0 text-xs" value={link ?? 'Preparing link…'} />
                  <CopyButton value={link ?? ''} label="Copy payment link" className="!h-11 !w-11 shrink-0 bg-wash-2" />
                </div>
              </Field>
            </div>
          </Card>
        </div>
        <Card title="QR code" right={<Segmented value={mode} onChange={setMode} options={[{ id: 'wallet', label: 'Wallet' }, { id: 'link', label: 'Link' }]} />}>
          <div className="flex flex-col items-center gap-4 py-2">
            {qrValue ? <QR value={qrValue} label="Payment QR code" /> : <div className="skeleton h-[244px] w-[244px]" />}
            <p className="max-w-[40ch] text-center text-xs text-ink-3">
              {mode === 'wallet'
                ? 'Wallet QR follows ERC-681 and pins chain 44005 and the tUSD8 contract, so compatible wallets prefill the payment.'
                : 'Link QR opens the QPay payment page, where the payer connects a wallet and pays.'}
            </p>
            {amount && raw !== null && <div className="num text-lg">{amount} <span className="text-ink-3">tUSD8 requested</span></div>}
          </div>
        </Card>
      </div>
    </>
  )
}
