
import { useMemo, useState } from 'react'
import { Card, CopyButton, Field, PageHeader } from '@/components/ui'
import { QR, useShareLink } from '@/components/QR'
import { ConnectPrompt } from './Dashboard'
import { useWallet } from '@/hooks/wallet'
import { paymentUri, parseTusd8, QDAY_CHAIN_ID } from '@/lib/qday'
import { QMS_CHAIN_ID, QMS_TOKEN, QMS_EXPLORER_URL } from '@/lib/qms'

type ReceiveChainId = typeof QDAY_CHAIN_ID | typeof QMS_CHAIN_ID

export function payPath(to: string, amount: string, memo: string): string {
  const q = new URLSearchParams({ to })
  if (amount) q.set('amount', amount)
  if (memo) q.set('memo', memo)
  return `/p?${q.toString()}`
}

function qmsPaymentUri(to: string, amount?: bigint): string {
  const base = `ethereum:${QMS_TOKEN.address}@${QMS_CHAIN_ID}/transfer`
  if (amount === undefined) return base

  const params = new URLSearchParams({
    address: to,
    uint256: amount.toString(),
  })

  return `${base}?${params.toString()}`
}

export function Receive() {
  const { address } = useWallet()
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [mode, setMode] = useState<'wallet' | 'link'>('wallet')
  const [chainId, setChainId] = useState<ReceiveChainId | null>(null)

  const isSelected = chainId !== null
  const isQms = chainId === QMS_CHAIN_ID

  const tokenSymbol = !isSelected
    ? ''
    : isQms
      ? QMS_TOKEN.symbol
      : 'tUSD8'

  const networkName = !isSelected
    ? ''
    : isQms
      ? 'QMS Testnet'
      : 'QDay Aevum Testnet'

  const tokenAddress = isQms ? QMS_TOKEN.address : undefined

  const raw = amount ? parseTusd8(amount) : null
  const amountErr = amount && (!raw || raw <= 0n)
    ? 'Enter a positive amount with up to 6 decimals.'
    : null

  const path = useMemo(
    () => address && chainId === QDAY_CHAIN_ID && !amountErr
      ? payPath(address, amount, memo.trim())
      : null,
    [address, chainId, amount, amountErr, memo],
  )

  const link = useShareLink(path)

  const uri = address && chainId !== null && !amountErr
    ? isQms
      ? qmsPaymentUri(address, raw ?? undefined)
      : paymentUri(address, raw ?? undefined)
    : null

  const qrValue = mode === 'wallet'
    ? uri
    : chainId === QDAY_CHAIN_ID
      ? link
      : null

  if (!address) {
    return (
      <>
        <PageHeader
          title="Receive payment"
          subtitle="Share your address or payment request to get paid on QPay."
        />
        <ConnectPrompt text="Connect your wallet to generate your receive address and payment requests." />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Receive payment"
        subtitle="Generate a network-specific receive address, wallet QR code or payment request."
      />

      <div className="mb-6">
        <Field label="Receiving network">
          <select
            className="field"
            value={chainId === null ? '' : String(chainId)}
            onChange={(e) => {
              const value = e.target.value
              setChainId(
                value === ''
                  ? null
                  : Number(value) as ReceiveChainId,
              )
            }}
          >
            <option value="" disabled>
              Select a network
            </option>
            <option value={String(QDAY_CHAIN_ID)}>
              QDay Aevum · tUSD8
            </option>
            <option value={String(QMS_CHAIN_ID)}>
              QMS Testnet · qUSD
            </option>
          </select>
        </Field>
      </div>

      {!isSelected ? (
        <Card title="Choose a receiving network">
          <p className="text-sm text-ink-3">
            Select QDay Aevum or QMS Testnet above to generate your
            network-specific receiving address, payment QR code and
            payment request.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Card title="Your receive address">
              <div className="num break-all rounded-xl bg-wash px-4 py-3.5 text-[13px]">
                {address}
              </div>

              <div className="mt-3 flex items-center gap-2 text-xs text-ink-3">
                <CopyButton value={address} label="Copy address" />
                <span>
                  Only send {tokenSymbol} on {networkName} (chain {chainId}) to this address.
                </span>
              </div>

              {isQms && tokenAddress && (
                <div className="mt-3 break-all text-xs text-ink-3">
                  Token contract: {tokenAddress}
                  <a
                    href={`${QMS_EXPLORER_URL}/address/${tokenAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-accent"
                  >
                    View token
                  </a>
                </div>
              )}
            </Card>

            <Card title="Payment request">
              <div className="space-y-4">
                <Field
                  label={`Requested amount (optional) · ${tokenSymbol}`}
                  error={amountErr}
                  hint="Leave empty to let the payer choose."
                >
                  <input
                    className="field num"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </Field>

                <Field label="Note (optional)">
                  <input
                    className="field"
                    maxLength={80}
                    placeholder="What is this payment for?"
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                  />
                </Field>

                <Field label="Shareable payment link">
                  {isQms ? (
                    <p className="rounded-xl bg-wash px-3 py-3 text-xs text-ink-3">
                      QMS payment-link checkout is not enabled yet.
                      Use the Wallet QR or share your address for now.
                    </p>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        className="field num min-w-0 text-xs"
                        value={link ?? 'Preparing link…'}
                      />
                      <CopyButton
                        value={link ?? ''}
                        label="Copy payment link"
                        className="!h-11 !w-11 shrink-0 bg-wash-2"
                      />
                    </div>
                  )}
                </Field>
              </div>
            </Card>
          </div>

          <Card
            title="QR code"
            right={
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('wallet')}
                  className={`rounded-lg px-3 py-2 text-xs font-medium ${
                    mode === 'wallet'
                      ? 'bg-accent text-white'
                      : 'bg-wash text-ink-3'
                  }`}
                >
                  Wallet
                </button>
                <button
                  type="button"
                  onClick={() => setMode('link')}
                  className={`rounded-lg px-3 py-2 text-xs font-medium ${
                    mode === 'link'
                      ? 'bg-accent text-white'
                      : 'bg-wash text-ink-3'
                  }`}
                >
                  Link
                </button>
              </div>
            }
          >
            <div className="flex flex-col items-center gap-4 py-2">
              {qrValue ? (
                <QR value={qrValue} label="Payment QR code" />
              ) : (
                <div className="flex h-[244px] w-[244px] items-center justify-center rounded-xl bg-wash px-5 text-center text-xs text-ink-3">
                  {mode === 'link' && isQms
                    ? 'QMS payment-link checkout is coming next. Switch to Wallet to display your QMS receive QR code.'
                    : 'Enter a valid amount or check your connection to generate the QR code.'}
                </div>
              )}

              <p className="max-w-[40ch] text-center text-xs text-ink-3">
                {mode === 'wallet'
                  ? `Wallet QR uses ERC-681 and pins chain ${chainId} and the ${tokenSymbol} contract.`
                  : 'Link QR opens the QPay payment page, where the payer connects a wallet and pays.'}
              </p>

              {amount && raw !== null && raw > 0n && (
                <div className="num text-lg">
                  {amount}{' '}
                  <span className="text-ink-3">{tokenSymbol} requested</span>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </>
  )
}
