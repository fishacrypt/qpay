import { useState } from 'react'
import { CheckCircle2, CircleAlert, Clock } from 'lucide-react'
import type { Verification } from '@/hooks/payment'
import { isHexHash } from '@/lib/qday'
import { Spinner } from './ui'

export function VerificationNote({ v }: { v: Verification }) {
  if (v.phase === 'idle') return null
  const map = {
    verifying: { cls: 'bg-wash-2 text-white', icon: <Spinner />, text: 'Verifying the transaction onchain…' },
    paid: { cls: 'bg-brand-soft text-brand', icon: <CheckCircle2 size={16} />, text: v.message ?? 'Payment verified.' },
    pending: { cls: 'bg-warn-soft text-warn', icon: <Clock size={16} />, text: `${v.message ?? ''} QPay keeps checking automatically.` },
    rejected: { cls: 'bg-danger-soft text-danger', icon: <CircleAlert size={16} />, text: v.message ?? 'Payment rejected.' },
    error: { cls: 'bg-danger-soft text-danger', icon: <CircleAlert size={16} />, text: v.message ?? 'Verification failed.' },
  }[v.phase]
  return <div className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${map.cls}`}><span className="mt-0.5">{map.icon}</span><span>{map.text}</span></div>
}

/** Paste a transaction hash; the server verifies it independently. */
export function VerifyHashForm({ onSubmit, busy }: { onSubmit: (hash: string) => void; busy: boolean }) {
  const [hash, setHash] = useState('')
  const valid = isHexHash(hash.trim())
  return (
    <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (valid) onSubmit(hash.trim()) }}>
      <input className="field num min-w-0 flex-1 text-xs" placeholder="0x transaction hash" value={hash} onChange={(e) => setHash(e.target.value)} spellCheck={false} aria-label="Transaction hash" />
      <button className="btn btn-ghost" disabled={!valid || busy}>{busy && <Spinner />} Verify</button>
    </form>
  )
}
