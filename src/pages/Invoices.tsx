
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { MerchantGate } from '@/components/MerchantGate'
import { Badge, Card, Empty, ErrorNote, Field, PageHeader, Rows, Segmented, Spinner, Table } from '@/components/ui'
import { useMyInvoices } from '@/hooks/data'
import { api, type Invoice, type InvoiceStatus } from '@/lib/api'
import { fmtDate, timeUntil } from '@/lib/format'
import { formatTusd8, parseTusd8, QDAY_CHAIN_ID } from '@/lib/qday'
import { QMS_CHAIN_ID } from '@/lib/qms'

function CreateInvoice({ merchant, onClose }: { merchant: string; onClose: () => void }) {
  const nav = useNavigate()
  const qc = useQueryClient()

  const [f, setF] = useState({
    customerName: '',
    customerEmail: '',
    description: '',
    amount: '',
    days: '7',
    chainId: '',
  })

  const [busy, setBusy] = useState<'draft' | 'unpaid' | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [k]: e.target.value })

  const amountErr = f.amount && !parseTusd8(f.amount)
    ? 'Enter a positive amount with up to 6 decimals.'
    : null

  const days = Number(f.days)
  const ok =
    f.customerName.trim() &&
    f.description.trim() &&
    !!f.chainId &&
    parseTusd8(f.amount) &&
    days >= 1 &&
    days <= 365

  const tokenSymbol = f.chainId === String(QMS_CHAIN_ID)
    ? 'qUSD'
    : f.chainId === String(QDAY_CHAIN_ID)
      ? 'tUSD8'
      : null

  const submit = async (status: 'draft' | 'unpaid') => {
    if (!ok || !f.chainId) return

    setBusy(status)
    setErr(null)

    try {
      const { invoice } = await api<{ invoice: Invoice }>('/invoices', {
        method: 'POST',
        auth: true,
        json: {
          customerName: f.customerName,
          customerEmail: f.customerEmail || undefined,
          description: f.description,
          amount: f.amount,
          expiresAt: Date.now() + days * 86_400_000,
          status,
          chainId: Number(f.chainId),
        },
      })

      await qc.invalidateQueries({ queryKey: ['invoices'] })
      void nav(`/invoices/${invoice.ref}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create invoice.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card
      title="New invoice"
      right={
        <button
          aria-label="Close"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-wash-3"
        >
          <X size={16} />
        </button>
      }
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Customer name">
          <input
            className="field"
            maxLength={80}
            value={f.customerName}
            onChange={set('customerName')}
          />
        </Field>

        <Field label="Customer email (optional)">
          <input
            className="field"
            type="email"
            maxLength={120}
            value={f.customerEmail}
            onChange={set('customerEmail')}
          />
        </Field>

        <div className="md:col-span-2">
          <Field label="Payment description">
            <input
              className="field"
              maxLength={240}
              value={f.description}
              onChange={set('description')}
              placeholder="Website design, November retainer…"
            />
          </Field>
        </div>

        <Field label="Payment network">
          <select
            className="field"
            value={f.chainId}
            onChange={set('chainId')}
          >
            <option value="" disabled>
              Select a network
            </option>
            <option value={String(QDAY_CHAIN_ID)}>
              QDay Aevum — tUSD8
            </option>
            <option value={String(QMS_CHAIN_ID)}>
              QMS Testnet — qUSD
            </option>
          </select>
        </Field>

        <Field
          label={`Amount (${tokenSymbol ?? 'Select network first'})`}
          error={amountErr}
        >
          <input
            className="field num"
            inputMode="decimal"
            placeholder="0.00"
            value={f.amount}
            onChange={set('amount')}
          />
        </Field>

        <Field label="Expires in (days)">
          <input
            className="field num"
            inputMode="numeric"
            value={f.days}
            onChange={set('days')}
          />
        </Field>

        <div className="md:col-span-2">
          <Field
            label="Merchant wallet"
            hint="Payments go directly to your signed-in wallet. QPay never holds funds."
          >
            <div className="field num break-all text-[13px] opacity-80">
              {merchant}
            </div>
          </Field>
        </div>
      </div>

      {err && (
        <div className="mt-4">
          <ErrorNote>{err}</ErrorNote>
        </div>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          className="btn btn-ghost"
          disabled={!ok || !!busy}
          onClick={() => void submit('draft')}
        >
          {busy === 'draft' && <Spinner />}
          Save as draft
        </button>

        <button
          className="btn btn-primary"
          disabled={!ok || !!busy}
          onClick={() => void submit('unpaid')}
        >
          {busy === 'unpaid' && <Spinner />}
          Create and publish
        </button>
      </div>
    </Card>
  )
}

export function InvoiceTable({ items }: { items: Invoice[] }) {
  return (
    <Table head={['Invoice', 'Customer', 'Description', 'Amount', 'Status', 'Created', 'Expires']}>
      {items.map((i) => (
        <tr key={i.ref} className="border-b border-line last:border-0">
          <td className="td">
            <Link className="text-brand hover:underline" to={`/invoices/${i.ref}`}>
              {i.number}
            </Link>
          </td>
          <td className="td font-sans">{i.customerName}</td>
          <td className="td max-w-[240px] truncate font-sans text-ink-2">
            {i.description}
          </td>
          <td className="td whitespace-nowrap">
            {formatTusd8(i.amount, 2)}{' '}
            <span className="text-ink-3">{i.tokenSymbol}</span>
          </td>
          <td className="td">
            <Badge status={i.status} />
          </td>
          <td className="td whitespace-nowrap text-ink-2">
            {fmtDate(i.createdAt)}
          </td>
          <td className="td whitespace-nowrap text-ink-2">
            {i.status === 'unpaid' || i.status === 'pending'
              ? timeUntil(i.expiresAt)
              : fmtDate(i.expiresAt)}
          </td>
        </tr>
      ))}
    </Table>
  )
}

function List({ merchant }: { merchant: string }) {
  const q = useMyInvoices()
  const [creating, setCreating] = useState(false)
  const [filter, setFilter] = useState<'all' | InvoiceStatus>('all')

  const items = (q.data ?? []).filter(
    (i) => filter === 'all' || i.status === filter
  )

  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Create invoices, share a checkout link or QR code, and get paid directly in the selected network's payment token. Paid status is set only after QPay verifies the transaction onchain."
        actions={
          !creating && (
            <button className="btn btn-primary" onClick={() => setCreating(true)}>
              <Plus size={16} /> New invoice
            </button>
          )
        }
      />

      {creating && (
        <div className="mb-6">
          <CreateInvoice merchant={merchant} onClose={() => setCreating(false)} />
        </div>
      )}

      <Card
        pad={false}
        title={`${items.length} invoice${items.length === 1 ? '' : 's'}`}
        right={
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'All' },
              { id: 'unpaid', label: 'Unpaid' },
              { id: 'pending', label: 'Pending' },
              { id: 'paid', label: 'Paid' },
              { id: 'draft', label: 'Draft' },
              { id: 'expired', label: 'Expired' },
            ]}
          />
        }
      >
        {q.isLoading ? (
          <Rows />
        ) : q.isError ? (
          <Empty
            title="Could not load invoices"
            body="The QPay server did not respond. Make sure it is running and try again."
          />
        ) : items.length === 0 ? (
          <Empty
            title={q.data?.length ? 'No invoices with this status' : 'No invoices yet'}
            body={
              q.data?.length
                ? undefined
                : 'Create your first invoice to get a checkout link and QR code your customer can pay.'
            }
            action={
              !q.data?.length && !creating ? (
                <button className="btn btn-primary" onClick={() => setCreating(true)}>
                  <Plus size={16} /> New invoice
                </button>
              ) : undefined
            }
          />
        ) : (
          <InvoiceTable items={items} />
        )}
      </Card>
    </>
  )
}

export function Invoices() {
  return <MerchantGate>{(m) => <List merchant={m} />}</MerchantGate>
}
