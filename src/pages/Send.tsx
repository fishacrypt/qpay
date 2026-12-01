import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Card, Field, PageHeader } from '@/components/ui'
import { TransferStatus } from '@/components/TransferFlow'
import { ConnectPrompt } from './Dashboard'
import { useTusd8Transfer, useWallet } from '@/hooks/wallet'
import { TUSD8_ADDRESS, formatTusd8, parseTusd8, plainTusd8, toAddress } from '@/lib/qday'

export function Send() {
  const [params] = useSearchParams()
  const w = useWallet()
  const [to, setTo] = useState(params.get('to') ?? '')
  const [amount, setAmount] = useState(params.get('amount') ?? '')
  const [review, setReview] = useState(false)
  const { state, send, reset } = useTusd8Transfer(() => w.refetch())

  const addr = toAddress(to)
  const raw = parseTusd8(amount)
  const errors = useMemo(() => {
    const e: { to?: string; amount?: string; gas?: string } = {}
    if (to && !addr) e.to = 'Enter a valid 0x wallet address.'
    else if (addr && addr.toLowerCase() === TUSD8_ADDRESS.toLowerCase()) e.to = 'This is the tUSD8 token contract. Sending tokens to it would lock them.'
    if (amount && !raw) e.amount = 'Enter a positive amount with up to 6 decimals.'
    else if (raw && w.tusd8Balance !== undefined && raw > w.tusd8Balance) e.amount = `Exceeds your balance of ${formatTusd8(w.tusd8Balance, 6)} tUSD8.`
    if (w.gasBalance !== undefined && w.gasBalance === 0n) e.gas = 'You have no tQDAY for gas. Get some from the QDay faucet.'
    return e
  }, [to, addr, amount, raw, w.tusd8Balance, w.gasBalance])

  const valid = !!addr && !!raw && !errors.to && !errors.amount && !errors.gas && w.isConnected && w.onQday
  const busy = state.phase === 'signing' || state.phase === 'confirming'
  const done = state.phase === 'success'

  const submit = async () => {
    if (!addr || !raw) return
    await send(addr, raw)
  }

  return (
    <>
      <PageHeader title="Send payment" subtitle="Transfer tUSD8 to any wallet on QDay Aevum Testnet. tUSD8 is a standard ERC-20, so no spending approval is needed for a direct transfer." />
      <div className="mx-auto grid max-w-[1100px] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          {!w.isConnected ? (
            <ConnectPrompt text="Connect your wallet to send tUSD8." />
          ) : (
            <Card>
              <div className="space-y-5">
                <Field label="Recipient address" error={errors.to}>
                  <input className="field num" placeholder="0x…" value={to} onChange={(e) => { setTo(e.target.value); reset(); setReview(false) }} disabled={busy} spellCheck={false} autoComplete="off" />
                </Field>
                <Field label="Amount (tUSD8)" error={errors.amount} hint={w.tusd8Balance !== undefined ? `Balance: ${formatTusd8(w.tusd8Balance, 6)} tUSD8` : undefined}>
                  <div className="relative">
                    <input className="field num pr-20 text-lg" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => { setAmount(e.target.value); reset(); setReview(false) }} disabled={busy} />
                    <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-wash-3 px-2.5 py-1 font-mono text-xs text-ink-2 hover:text-white" onClick={() => w.tusd8Balance !== undefined && setAmount(plainTusd8(w.tusd8Balance))} disabled={busy}>
                      MAX
                    </button>
                  </div>
                </Field>
                {errors.gas && <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">{errors.gas}</div>}
                {!w.onQday && (
                  <button className="btn bg-warn-soft text-warn w-full" onClick={() => void w.switchToQday().catch(() => undefined)} disabled={w.switching}>
                    Switch wallet to QDay Aevum Testnet
                  </button>
                )}

                {!review && !done && (
                  <button className="btn btn-primary w-full" disabled={!valid} onClick={() => setReview(true)}>
                    Review payment <ArrowRight size={16} />
                  </button>
                )}

                {review && !done && addr && raw !== null && (
                  <div className="space-y-4 rounded-xl border border-line-2 bg-wash p-4">
                    <div className="label">Review</div>
                    <dl className="num space-y-2 text-[13px]">
                      <div className="flex justify-between gap-4"><dt className="text-ink-3">Send</dt><dd className="text-base text-white">{formatTusd8(raw, 6)} tUSD8</dd></div>
                      <div className="flex justify-between gap-4"><dt className="text-ink-3">To</dt><dd className="break-all text-right">{addr}</dd></div>
                      <div className="flex justify-between gap-4"><dt className="text-ink-3">Network</dt><dd>QDay Aevum Testnet · 44005</dd></div>
                      <div className="flex justify-between gap-4"><dt className="text-ink-3">Gas</dt><dd>Paid in tQDAY, estimated by your wallet</dd></div>
                    </dl>
                    {state.phase === 'idle' || state.phase === 'failed' ? (
                      <div className="flex gap-2">
                        <button className="btn btn-ghost flex-1" onClick={() => setReview(false)}>Edit</button>
                        <button className="btn btn-primary flex-1" onClick={() => void submit()}>Confirm and send</button>
                      </div>
                    ) : null}
                  </div>
                )}

                {addr && raw !== null && <TransferStatus state={state} to={addr} amount={raw} />}
                {done && (
                  <button className="btn btn-ghost w-full" onClick={() => { reset(); setReview(false); setAmount(''); setTo('') }}>Send another payment</button>
                )}
              </div>
            </Card>
          )}
        </div>
        <aside className="space-y-4">
          <Card title="Before you send">
            <ul className="space-y-3 text-sm text-ink-2">
              <li>Payments are final once confirmed. Double-check the address.</li>
              <li>The receipt only appears after the chain confirms the transfer, not when your wallet signs.</li>
              <li>Each transfer needs a small amount of tQDAY for gas.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </>
  )
}
