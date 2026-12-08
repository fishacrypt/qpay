
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, ExternalLink, Inbox, Loader2 } from 'lucide-react'
import { clsx } from 'clsx'
import { explorerAddressUrl, explorerTxUrl, QDAY_CHAIN_ID } from '@/lib/qday'
import { QMS_CHAIN_ID, QMS_EXPLORER_URL } from '@/lib/qms'
import { short, shortHash } from '@/lib/format'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[28px] font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-[65ch] text-pretty text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ title, right, children, className, pad = true }: { title?: string; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={clsx('card animate-fadeUp', className)}>
      {(title || right) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          {title && <h2 className="text-[15px] font-medium">{title}</h2>}
          {right}
        </header>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, sub, loading, tone }: { label: string; value: ReactNode; sub?: ReactNode; loading?: boolean; tone?: 'brand' | 'danger' }) {
  return (
    <div className="card animate-fadeUp p-5">
      <div className="label">{label}</div>
      {loading ? (
        <div className="skeleton mt-3 h-8 w-28" />
      ) : (
        <div className={clsx('num mt-2 text-[26px] font-medium leading-none tracking-[-0.02em]', tone === 'brand' && 'text-brand', tone === 'danger' && 'text-danger')}>{value}</div>
      )}
      {sub && <div className="mt-2 text-xs text-ink-3">{sub}</div>}
    </div>
  )
}

const BADGE: Record<string, string> = {
  paid: 'bg-brand-soft text-brand',
  success: 'bg-brand-soft text-brand',
  confirmed: 'bg-brand-soft text-brand',
  pending: 'bg-warn-soft text-warn',
  unpaid: 'bg-info-soft text-info',
  draft: 'bg-wash-3 text-ink-2',
  expired: 'bg-wash-3 text-ink-3',
  cancelled: 'bg-danger-soft text-danger',
  failed: 'bg-danger-soft text-danger',
  neutral: 'bg-wash-3 text-ink-2',
}

export function Badge({ status, children }: { status: string; children?: ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em]', BADGE[status] ?? BADGE.neutral)}>
      {children ?? status}
    </span>
  )
}

export function CopyButton({ value, label, className }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      aria-label={label ?? 'Copy'}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setDone(true)
          setTimeout(() => setDone(false), 1400)
        })
      }}
      className={clsx('inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-wash-3 hover:text-white', className)}
    >
      {done ? <Check size={14} className="text-brand" /> : <Copy size={14} />}
    </button>
  )
}

export function AddressLink({ address, full, className }: { address: string; full?: boolean; className?: string }) {
  return (
    <Link to={`/address/${address}`} className={clsx('num text-brand hover:underline', className)} title={address}>
      {full ? address : short(address)}
    </Link>
  )
}

export function TxLink({ hash, className, chainId = QDAY_CHAIN_ID }: { hash: string; className?: string; chainId?: number }) {
  if (chainId === QMS_CHAIN_ID) {
    return (
      <a
        href={`${QMS_EXPLORER_URL}/tx/${hash}`}
        target="_blank"
        rel="noopener noreferrer"
        className={clsx('num text-brand hover:underline', className)}
        title={hash}
      >
        {shortHash(hash)}
      </a>
    )
  }

  return (
    <Link to={`/tx/${hash}`} className={clsx('num text-brand hover:underline', className)} title={hash}>
      {shortHash(hash)}
    </Link>
  )
}

export function ExtLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={clsx('inline-flex items-center gap-1.5 text-brand hover:underline', className)}>
      {children}
      <ExternalLink size={13} />
    </a>
  )
}

export const ExplorerTx = ({ hash, chainId = QDAY_CHAIN_ID }: { hash: string; chainId?: number }) =>
  chainId === QMS_CHAIN_ID
    ? <ExtLink href={`${QMS_EXPLORER_URL}/tx/${hash}`}>View on QMSScan</ExtLink>
    : <ExtLink href={explorerTxUrl(hash)}>View on QDay Explorer</ExtLink>

export const ExplorerAddr = ({ address }: { address: string }) => (
  <ExtLink href={explorerAddressUrl(address)}>View on QDay Explorer</ExtLink>
)

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-wash-2 text-ink-3">
        <Inbox size={20} />
      </span>
      <p className="mt-1 text-[15px] font-medium">{title}</p>
      {body && <p className="max-w-[48ch] text-pretty text-sm text-ink-3">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <div className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{children}</div>
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 size={16} className={clsx('animate-spin', className)} />
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div role="tablist" className="inline-flex rounded-xl bg-[#E9EFED] p-1">
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={clsx(
            'min-h-[32px] rounded-lg px-3 font-mono text-xs font-semibold transition-colors',
            value === o.id
              ? 'bg-white text-[#008F79] shadow-sm'
              : 'text-[#53615D] hover:bg-white/70 hover:text-[#17211F]'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse">
        <thead>
          <tr className="border-b border-line">
            {head.map((h, i) => (
              <th key={i} className="th">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr:nth-child(odd)]:bg-wash-2 [&>tr]:transition-colors [&>tr:hover]:bg-wash-3">{children}</tbody>
      </table>
    </div>
  )
}

export function Rows({ n = 5 }: { n?: number }) {
  return (
    <div className="space-y-2 p-5">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skeleton h-9 w-full" />
      ))}
    </div>
  )
}

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-xs text-danger">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-ink-3">{hint}</span> : null}
    </label>
  )
}

export function KV({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line px-5 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:gap-6">
      <div className="label w-40 shrink-0">{k}</div>
      <div className="num min-w-0 break-all text-[13px]">{children}</div>
    </div>
  )
}
