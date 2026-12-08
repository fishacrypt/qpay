
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Badge, Card, CopyButton, ErrorNote, ExplorerTx, KV, PageHeader, Spinner } from '@/components/ui'
import { QR, useShareLink } from '@/components/QR'
import { VerificationNote, VerifyHashForm } from '@/components/VerifyHash'
import { MerchantGate } from '@/components/MerchantGate'
import { useInvoice } from '@/hooks/data'
import { useSubmitPayment } from '@/hooks/payment'
import { api, type Invoice } from '@/lib/api'
import { fmtDateTime, timeUntil } from '@/lib/format'
import { AddressLink, TxLink } from '@/components/ui'
import { formatTusd8 } from '@/lib/qday'
import { QDAY_CHAIN_ID } from '@/lib/qday'
import { QMS_CHAIN_ID, QMS_EXPLORER_URL } from '@/lib/qms'

function Detail({ inv }: { inv: Invoice }) {
  const qc = useQueryClient()
  const link = useShareLink(`/pay/${inv.ref}`)
  const { v, submit } = useSubmitPayment(inv.ref)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const open = inv.status === 'unpaid' || inv.status === 'pending'
  const isQms = inv.chainId === QMS_CHAIN_ID

  const tokenSymbol = inv.tokenSymbol || (isQms ? 'qUSD' : 'tUSD8')
  const networkName = isQms ? 'QMS Testnet' : 'QDay Aevum Testnet'
  const networkId = inv.chainId || QDAY_CHAIN_ID

  const act = async (action: 'publish' | 'cancel') => {
    setBusy(action)
    setErr(null)

    try {
      const out = await api<{ invoice: Invoice }>(
        `/invoices/${inv.ref}/${action}`,
        { method: 'POST', auth: true },
      )

      qc.setQueryData(['invoice', inv.ref], out.invoice)
      void qc.invalidateQueries({ queryKey: ['invoices'] })
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Link
        to="/invoices"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-white"
      >
        <ArrowLeft size={14} /> All invoices
      </Link>

      <PageHeader
        title={inv.number}
        subtitle={inv.description}
        actions={
          <>
            <Badge status={inv.status} />

            {inv.status === 'draft' && (
              <button
                className="btn btn-primary"
                disabled={!!busy}
                onClick={() => void act('publish')}
              >
                {busy === 'publish' && <Spinner />}
                Publish
              </button>
            )}

            {(inv.status === 'draft' || inv.status === 'unpaid') && (
              <button
                className="btn btn-danger"
                disabled={!!busy}
                onClick={() => void act('cancel')}
              >
                {busy === 'cancel' && <Spinner />}
                Cancel invoice
              </button>
            )}
          </>
        }
      />

      {err && (
        <div className="mb-4">
          <ErrorNote>{err}</ErrorNote>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card title="Details" pad={false}>
            <KV k="Reference">
              <span className="inline-flex items-center gap-1">
                {inv.ref}
                <CopyButton value={inv.ref} label="Copy reference" />
              </span>
            </KV>

            <KV k="Amount">
              <span className="text-base">
                {formatTusd8(inv.amount, 6)} {tokenSymbol}
              </span>
            </KV>

            <KV k="Network">
              {networkName} · {networkId}
            </KV>

            <KV k="Token">
              <span className="font-mono text-xs">
                {inv.token || (isQms ? 'QMS token' : 'tUSD8 token')}
              </span>
            </KV>

            <KV k="Customer">
              {inv.customerName}
              {inv.customerEmail ? ` · ${inv.customerEmail}` : ''}
            </KV>

            <KV k="Merchant wallet">
              <AddressLink address={inv.merchant} full />
            </KV>

            <KV k="Created">{fmtDateTime(inv.createdAt)}</KV>

            <KV k="Expires">
              {fmtDateTime(inv.expiresAt)}
              {open && (
                <span className="ml-2 text-ink-3">
                  ({timeUntil(inv.expiresAt)})
                </span>
              )}
            </KV>

            <KV k="Status">
              <Badge status={inv.status} />
            </KV>
          </Card>

          <Card title="Payment record" pad={false}>
            {inv.payment ? (
              <>
                <KV k="Transaction">
                  <TxLink hash={inv.payment.txHash} chainId={inv.chainId} />
                </KV>

                <KV k="Paid by">
                  <AddressLink address={inv.payment.payer} full />
                </KV>

                <KV k="Amount received">
                  {formatTusd8(inv.payment.amount, 6)} {tokenSymbol}
                </KV>

                <KV k="Block">
                  {inv.payment.blockNumber.toLocaleString('en-US')}
                </KV>

                <KV k="Paid at">
                  {fmtDateTime(inv.payment.blockTime)}
                </KV>

                <KV k="Verified by QPay">
                  {fmtDateTime(inv.payment.verifiedAt)}
                </KV>

                <div className="px-5 py-3.5">
                  <ExplorerTx hash={inv.payment.txHash} chainId={inv.chainId} />
                </div>
              </>
            ) : (
              <div className="space-y-4 p-5">
                <p className="text-sm text-ink-2">
                  {inv.status === 'pending' && inv.pendingTx ? (
                    <>
                      A payment is awaiting confirmation:{' '}
                      <TxLink hash={inv.pendingTx} chainId={inv.chainId} />.
                      QPay is re-checking it automatically.
                    </>
                  ) : open ? (
                    'No verified payment yet. If your customer paid, paste the transaction hash and QPay will verify it against the chain.'
                  ) : (
                    `This invoice is ${inv.status}; no payment is recorded.`
                  )}
                </p>

                {open && (
                  <VerifyHashForm
                    busy={v.phase === 'verifying'}
                    onSubmit={(h) => void submit(h)}
                  />
                )}

                <VerificationNote v={v} />
              </div>
            )}
          </Card>
        </div>

        <Card title="Share checkout">
          <div className="flex flex-col items-center gap-4">
            {link ? (
              <QR value={link} label="Invoice checkout QR code" size={200} />
            ) : (
              <div className="skeleton h-[224px] w-[224px]" />
            )}

            <div className="flex w-full items-center gap-2">
              <input
                readOnly
                className="field num min-w-0 text-xs"
                value={link ?? 'Preparing link…'}
                aria-label="Checkout link"
              />

              <CopyButton
                value={link ?? ''}
                label="Copy checkout link"
                className="!h-11 !w-11 shrink-0 bg-wash-2"
              />
            </div>

            <p className="text-center text-xs text-ink-3">
              {inv.status === 'draft'
                ? 'Publish the invoice before sharing: drafts cannot be paid.'
                : `Your customer opens this link, connects a wallet and pays in ${tokenSymbol} on ${networkName}. The invoice flips to Paid only after QPay verifies the transfer onchain.`}
            </p>
          </div>
        </Card>
      </div>
    </>
  )
}

export function InvoiceDetail() {
  const { ref } = useParams()
  const q = useInvoice(ref)

  return (
    <MerchantGate>
      {(me) =>
        q.isLoading ? (
          <div className="skeleton h-64 w-full" />
        ) : q.isError || !q.data ? (
          <ErrorNote>Invoice not found.</ErrorNote>
        ) : q.data.merchant.toLowerCase() !== me.toLowerCase() ? (
          <ErrorNote>
            This invoice belongs to another wallet. Open it from its checkout link instead.
          </ErrorNote>
        ) : (
          <Detail inv={q.data} />
        )
      }
    </MerchantGate>
  )
}
