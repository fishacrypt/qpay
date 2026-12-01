import { useState, type ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { ConnectKitButton } from 'connectkit'
import { Wallet } from 'lucide-react'
import type { Address } from 'viem'
import { ConnectButton, Logo } from '@/components/Shell'
import { Badge, Card, ErrorNote, Field, KV, TxLink, AddressLink } from '@/components/ui'
import { TransferStatus } from '@/components/TransferFlow'
import { VerificationNote, VerifyHashForm } from '@/components/VerifyHash'
import { useInvoice } from '@/hooks/data'
import { useSubmitPayment } from '@/hooks/payment'
import { useTusd8Transfer, useWallet } from '@/hooks/wallet'
import { fmtDateTime, timeUntil } from '@/lib/format'
import { TUSD8_ADDRESS, formatTusd8, parseTusd8, toAddress } from '@/lib/qday'

function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-app">
      <header className="flex h-16 items-center justify-between border-b border-line px-[var(--gutter)]">
        <Logo />
        <ConnectButton />
      </header>
      <main className="mx-auto w-full max-w-[560px] px-4 py-8 sm:py-12">{children}</main>
      <p className="pb-10 text-center text-xs text-ink-3">Non-custodial. Payments go straight from your wallet to the merchant on QDay Aevum Testnet.</p>
    </div>
  )
}

function PayButton({ amount, to, onPaid, label }: { amount: bigint; to: Address; onPaid: (hash: string) => void; label: string }) {
  const w = useWallet()
  const { state, send } = useTusd8Transfer((hash) => {
    w.refetch()
    onPaid(hash)
  })
  const busy = state.phase === 'signing' || state.phase === 'confirming'
  const short = w.tusd8Balance !== undefined && w.tusd8Balance < amount
  const noGas = w.gasBalance !== undefined && w.gasBalance === 0n

  return (
    <div className="space-y-3">
      {!w.isConnected ? (
        <ConnectKitButton.Custom>
          {({ show }) => <button className="btn btn-primary w-full !min-h-[48px]" onClick={show}><Wallet size={16} /> Connect wallet to pay</button>}
        </ConnectKitButton.Custom>
      ) : !w.onQday ? (
        <button className="btn w-full !min-h-[48px] bg-warn-soft text-warn" disabled={w.switching} onClick={() => void w.switchToQday().catch(() => undefined)}>Switch to QDay Aevum Testnet</button>
      ) : (
        state.phase !== 'success' && (
          <button className="btn btn-primary w-full !min-h-[48px] text-base" disabled={busy || short || noGas} onClick={() => void send(to, amount)}>
            {busy ? 'Processing…' : label}
          </button>
        )
      )}
      {w.isConnected && w.onQday && short && <ErrorNote>Your balance is {formatTusd8(w.tusd8Balance ?? 0n, 6)} tUSD8, which is less than this payment.</ErrorNote>}
      {w.isConnected && w.onQday && noGas && <ErrorNote>You need a little tQDAY for gas. Get some from the QDay faucet.</ErrorNote>}
      <TransferStatus state={state} to={to} amount={amount} />
    </div>
  )
}

/** Public invoice checkout: /pay/:ref */
export function Checkout() {
  const { ref } = useParams()
  const q = useInvoice(ref)
  const { v, submit } = useSubmitPayment(ref ?? '')
  const inv = q.data

  return (
    <PublicLayout>
      {q.isLoading ? <div className="skeleton h-80 w-full" /> : q.isError || !inv ? (
        <Card><div className="py-6 text-center"><p className="text-lg font-medium">Invoice not found</p><p className="mt-1 text-sm text-ink-3">Check the link you were sent.</p></div></Card>
      ) : (
        <Card pad={false}>
          <div className="border-b border-line p-6">
            <div className="flex items-center justify-between"><span className="label">{inv.number}</span><Badge status={inv.status} /></div>
            <div className="num mt-4 text-[44px] font-medium leading-none tracking-[-0.03em]">{formatTusd8(inv.amount, 6)}<span className="ml-2 text-lg text-ink-3">tUSD8</span></div>
            <p className="mt-3 text-pretty text-sm text-ink-2">{inv.description}</p>
          </div>
          <KV k="Pay to"><AddressLink address={inv.merchant} /></KV>
          <KV k="Billed to">{inv.customerName}</KV>
          <KV k="Network">QDay Aevum Testnet · 44005</KV>
          <KV k="Token">tUSD8 · <span className="text-ink-3">{TUSD8_ADDRESS.slice(0, 10)}…</span></KV>
          <KV k="Due">{inv.status === 'unpaid' || inv.status === 'pending' ? timeUntil(inv.expiresAt) : fmtDateTime(inv.expiresAt)}</KV>

          <div className="space-y-4 p-6">
            {inv.status === 'paid' && inv.payment ? (
              <div className="space-y-2 rounded-xl bg-brand-soft p-4 text-sm text-brand">
                <p className="font-medium">Paid and verified onchain</p>
                <p className="num text-xs text-white/80"><TxLink hash={inv.payment.txHash} /> · {fmtDateTime(inv.payment.blockTime)}</p>
              </div>
            ) : inv.status === 'unpaid' || inv.status === 'pending' ? (
              <>
                {inv.status === 'pending' && inv.pendingTx && <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">A payment is awaiting confirmation (<TxLink hash={inv.pendingTx} />). This page updates automatically.</div>}
                <PayButton amount={BigInt(inv.amount)} to={inv.merchant as Address} label={`Pay ${formatTusd8(inv.amount, 6)} tUSD8`} onPaid={(h) => void submit(h)} />
                <VerificationNote v={v} />
                <details className="text-sm text-ink-2">
                  <summary className="cursor-pointer text-ink-3 hover:text-white">Already paid from another wallet or app?</summary>
                  <div className="mt-3"><VerifyHashForm busy={v.phase === 'verifying'} onSubmit={(h) => void submit(h)} /></div>
                </details>
              </>
            ) : (
              <ErrorNote>This invoice is {inv.status} and can no longer be paid. Contact the merchant for a new one.</ErrorNote>
            )}
          </div>
        </Card>
      )}
    </PublicLayout>
  )
}

/** Public reusable payment link: /p?to=&amount=&memo= (not tracked by the server). */
export function PayLink() {
  const [sp] = useSearchParams()
  const to = toAddress(sp.get('to') ?? '')
  const fixed = sp.get('amount') ? parseTusd8(sp.get('amount') as string) : null
  const memo = (sp.get('memo') ?? '').slice(0, 80)
  const [custom, setCustom] = useState('')
  const customRaw = parseTusd8(custom)
  const amount = fixed ?? customRaw

  return (
    <PublicLayout>
      {!to ? (
        <Card><p className="py-6 text-center text-sm text-ink-3">This payment link is missing a valid recipient address.</p></Card>
      ) : (
        <Card pad={false}>
          <div className="border-b border-line p-6">
            <span className="label">Payment request</span>
            <div className="num mt-4 text-[44px] font-medium leading-none tracking-[-0.03em]">{fixed ? formatTusd8(fixed, 6) : amount ? formatTusd8(amount, 6) : '—'}<span className="ml-2 text-lg text-ink-3">tUSD8</span></div>
            {memo && <p className="mt-3 text-sm text-ink-2">{memo}</p>}
          </div>
          <KV k="Pay to"><AddressLink address={to} /></KV>
          <KV k="Network">QDay Aevum Testnet · 44005</KV>
          <div className="space-y-4 p-6">
            {!fixed && (
              <Field label="Amount (tUSD8)" error={custom && !customRaw ? 'Enter a positive amount with up to 6 decimals.' : null}>
                <input className="field num text-lg" inputMode="decimal" placeholder="0.00" value={custom} onChange={(e) => setCustom(e.target.value)} />
              </Field>
            )}
            {amount ? <PayButton amount={amount} to={to} label={`Pay ${formatTusd8(amount, 6)} tUSD8`} onPaid={() => undefined} /> : <button className="btn btn-primary w-full !min-h-[48px]" disabled>Enter an amount</button>}
            <p className="text-xs text-ink-3">This is a plain payment link. QPay confirms the transfer on chain for you here but does not track it against an invoice.</p>
          </div>
        </Card>
      )}
    </PublicLayout>
  )
}
