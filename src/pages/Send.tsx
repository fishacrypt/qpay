
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Card, Field, PageHeader } from '@/components/ui'
import { TransferStatus } from '@/components/TransferFlow'
import { ConnectPrompt } from './Dashboard'
import { useNetworkWallet, useTokenTransfer, type SupportedChainId } from '@/hooks/wallet'
import { TUSD8_ADDRESS, formatTusd8, parseTusd8, plainTusd8, toAddress } from '@/lib/qday'
import { QDAY_CHAIN_ID } from '@/lib/qday'
import { QMS_CHAIN_ID, QMS_TOKEN } from '@/lib/qms'

export function Send() {
  const [params] = useSearchParams()
  const [chainId, setChainId] = useState<SupportedChainId | null>(null)
  const [to, setTo] = useState(params.get('to') ?? '')
  const [amount, setAmount] = useState(params.get('amount') ?? '')
  const [review, setReview] = useState(false)

  // Keep wallet hooks on a valid chain internally until the user selects one.
  const activeChainId = chainId ?? QDAY_CHAIN_ID
  const isQms = chainId === QMS_CHAIN_ID
  const tokenAddress = isQms ? QMS_TOKEN.address : TUSD8_ADDRESS
  const tokenSymbol = chainId === null ? '' : isQms ? QMS_TOKEN.symbol : 'tUSD8'
  const networkName = chainId === null
    ? 'Select a network'
    : isQms ? 'QMS Testnet' : 'QDay Aevum Testnet'
  const gasSymbol = isQms ? 'QMS' : 'tQDAY'

  const w = useNetworkWallet(activeChainId, tokenAddress)
  const { state, send, reset } = useTokenTransfer(
    activeChainId,
    tokenAddress,
    () => w.refetch()
  )

  const addr = toAddress(to)
  const raw = parseTusd8(amount)

  const errors = useMemo(() => {
    const e: { to?: string; amount?: string; gas?: string } = {}

    if (to && !addr) {
      e.to = 'Enter a valid 0x wallet address.'
    } else if (addr && addr.toLowerCase() === tokenAddress.toLowerCase()) {
      e.to = `This is the ${tokenSymbol} token contract. Sending tokens to it would lock them.`
    }

    if (amount && !raw) {
      e.amount = 'Enter a positive amount with up to 6 decimals.'
    } else if (raw && w.tokenBalance !== undefined && raw > w.tokenBalance) {
      e.amount = `Exceeds your balance of ${formatTusd8(w.tokenBalance, 6)} ${tokenSymbol}.`
    }

    if (w.gasBalance !== undefined && w.gasBalance === 0n) {
      e.gas = `You have no ${gasSymbol} for gas. Get testnet gas before sending.`
    }

    return e
  }, [to, addr, tokenAddress, tokenSymbol, amount, raw, w.tokenBalance, w.gasBalance, gasSymbol])

  const valid =
    chainId !== null &&
    !!addr &&
    !!raw &&
    !errors.to &&
    !errors.amount &&
    !errors.gas &&
    w.isConnected &&
    w.onCorrectNetwork

  const busy = state.phase === 'signing' || state.phase === 'confirming'
  const done = state.phase === 'success'

  const submit = async () => {
    if (!addr || !raw || !valid) return
    await send(addr, raw)
  }

  const changeNetwork = (value: string) => {
    if (!value) return
    setChainId(Number(value) as SupportedChainId)
    setReview(false)
    reset()
  }

  return (
    <>
      <PageHeader
        title="Send payment"
        subtitle="Transfer test tokens directly to any wallet. Select the network and token you want to use."
      />

      <div className="mx-auto grid max-w-[1100px] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          {!w.isConnected ? (
            <ConnectPrompt text="Connect your wallet to send a payment." />
          ) : (
            <Card>
              <div className="space-y-5">
                <Field label="Payment network">
                  <select
                    className="field"
                    value={chainId === null ? '' : String(chainId)}
                    onChange={(e) => changeNetwork(e.target.value)}
                    disabled={busy}
                  >
                    <option value="" disabled>Select a network</option>
                    <option value={String(QDAY_CHAIN_ID)}>QDay Aevum Testnet — tUSD8</option>
                    <option value={String(QMS_CHAIN_ID)}>QMS Testnet — qUSD</option>
                  </select>
                </Field>

                {chainId === null ? (
                  <p className="rounded-xl bg-wash px-4 py-5 text-center text-sm text-ink-3">
                    Select a network to choose your recipient, view your token balance and prepare a payment.
                  </p>
                ) : (
                  <>
                    <Field label="Recipient address" error={errors.to}>
                      <input
                        className="field num"
                        placeholder="0x..."
                        value={to}
                        onChange={(e) => {
                          setTo(e.target.value)
                          reset()
                          setReview(false)
                        }}
                        disabled={busy}
                        spellCheck={false}
                        autoComplete="off"
                      />
                    </Field>

                    <Field
                      label={`Amount (${tokenSymbol})`}
                      error={errors.amount}
                      hint={
                        w.tokenBalance !== undefined
                          ? `Balance: ${formatTusd8(w.tokenBalance, 6)} ${tokenSymbol}`
                          : undefined
                      }
                    >
                      <div className="relative">
                        <input
                          className="field num pr-20 text-lg"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={amount}
                          onChange={(e) => {
                            setAmount(e.target.value)
                            reset()
                            setReview(false)
                          }}
                          disabled={busy}
                        />
                        <button
                          type="button"
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-wash-3 px-2.5 py-1 font-mono text-xs text-ink-2 hover:text-white"
                          onClick={() => {
                            if (w.tokenBalance !== undefined) {
                              setAmount(plainTusd8(w.tokenBalance))
                              reset()
                              setReview(false)
                            }
                          }}
                          disabled={busy || w.tokenBalance === undefined}
                        >
                          MAX
                        </button>
                      </div>
                    </Field>

                    {errors.gas && (
                      <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
                        {errors.gas}
                      </div>
                    )}

                    {!w.onCorrectNetwork && (
                      <button
                        className="btn bg-warn-soft text-warn w-full"
                        onClick={() => void w.switchToNetwork().catch(() => undefined)}
                        disabled={w.switching}
                      >
                        {w.switching ? 'Switching network...' : `Switch wallet to ${networkName}`}
                      </button>
                    )}

                    {!review && !done && (
                      <button
                        className="btn btn-primary w-full"
                        disabled={!valid}
                        onClick={() => setReview(true)}
                      >
                        Review payment <ArrowRight size={16} />
                      </button>
                    )}

                    {review && !done && addr && raw !== null && (
                      <div className="space-y-4 rounded-xl border border-line-2 bg-wash p-4">
                        <div className="label">Review</div>
                        <dl className="num space-y-2 text-[13px]">
                          <div className="flex justify-between gap-4">
                            <dt className="text-ink-3">Send</dt>
                            <dd className="text-base text-white">
                              {formatTusd8(raw, 6)} {tokenSymbol}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-4">
                            <dt className="text-ink-3">To</dt>
                            <dd className="break-all text-right">{addr}</dd>
                          </div>
                          <div className="flex justify-between gap-4">
                            <dt className="text-ink-3">Network</dt>
                            <dd>{networkName} · {chainId}</dd>
                          </div>
                          <div className="flex justify-between gap-4">
                            <dt className="text-ink-3">Gas</dt>
                            <dd>Paid in {gasSymbol}</dd>
                          </div>
                        </dl>

                        {state.phase === 'idle' || state.phase === 'failed' ? (
                          <div className="flex gap-2">
                            <button className="btn btn-ghost flex-1" onClick={() => setReview(false)}>
                              Edit
                            </button>
                            <button
                              className="btn btn-primary flex-1"
                              onClick={() => void submit()}
                              disabled={!valid}
                            >
                              Confirm and send
                            </button>
                          </div>
                        ) : null}
                      </div>
                    )}

                    {addr && raw !== null && (
                      <TransferStatus state={state} to={addr} amount={raw} />
                    )}

                    {done && (
                      <button
                        className="btn btn-ghost w-full"
                        onClick={() => {
                          reset()
                          setReview(false)
                          setAmount('')
                          setTo('')
                        }}
                      >
                        Send another payment
                      </button>
                    )}
                  </>
                )}
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card title="Before you send">
            <ul className="space-y-3 text-sm text-ink-2">
              <li>Payments are final once confirmed. Double-check the recipient address.</li>
              <li>The receipt only appears after the chain confirms the transfer, not when your wallet signs.</li>
              {chainId === null ? (
                <li>Select a payment network to see its token and gas requirements.</li>
              ) : (
                <>
                  <li>
                    Each transfer needs a small amount of {gasSymbol} for gas on {networkName}.
                  </li>
                  <li>
                    Make sure the recipient supports {tokenSymbol} on {networkName}.
                  </li>
                </>
              )}
            </ul>
          </Card>
        </aside>
      </div>
    </>
  )
}
