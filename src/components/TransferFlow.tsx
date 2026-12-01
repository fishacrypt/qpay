import { CheckCircle2, CircleAlert, Clock } from 'lucide-react'
import { formatEther, type Address } from 'viem'
import type { TransferState } from '@/hooks/wallet'
import { formatTusd8 } from '@/lib/qday'
import { Spinner, ExplorerTx, KV } from './ui'
import { Link } from 'react-router-dom'

/** Honest state surface for a transfer: wallet prompt, chain confirmation, receipt, or failure. */
export function TransferStatus({ state, to, amount }: { state: TransferState; to: Address; amount: bigint }) {
  if (state.phase === 'idle') return null
  if (state.phase === 'signing') {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-wash-2 px-4 py-3.5 text-sm">
        <Spinner /> Confirm the transfer in your wallet…
      </div>
    )
  }
  if (state.phase === 'confirming') {
    return (
      <div className="space-y-2 rounded-xl bg-warn-soft px-4 py-3.5 text-sm text-warn">
        <div className="flex items-center gap-3"><Spinner /> Submitted. Waiting for the network to confirm…</div>
        {state.hash && <div className="num break-all text-xs opacity-80">{state.hash}</div>}
      </div>
    )
  }
  if (state.phase === 'unconfirmed') {
    return (
      <div className="space-y-2 rounded-xl bg-warn-soft px-4 py-3.5 text-sm text-warn">
        <div className="flex items-center gap-2"><Clock size={16} /> {state.error}</div>
        {state.hash && <div className="flex items-center gap-4"><Link className="text-brand hover:underline" to={`/tx/${state.hash}`}>Track transaction</Link><ExplorerTx hash={state.hash} /></div>}
      </div>
    )
  }
  if (state.phase === 'failed') {
    return (
      <div className="space-y-2 rounded-xl bg-danger-soft px-4 py-3.5 text-sm text-danger">
        <div className="flex items-center gap-2"><CircleAlert size={16} /> {state.error}</div>
        {state.hash && <ExplorerTx hash={state.hash} />}
      </div>
    )
  }
  const r = state.receipt
  const fee = r ? r.gasUsed * r.effectiveGasPrice : undefined
  return (
    <div className="overflow-hidden rounded-xl border border-brand/30 bg-brand-soft">
      <div className="flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-brand">
        <CheckCircle2 size={18} /> Payment confirmed onchain
      </div>
      <div className="border-t border-brand/20 bg-app/40 text-sm">
        <KV k="Amount">{formatTusd8(amount, 6)} tUSD8</KV>
        <KV k="To">{to}</KV>
        <KV k="Tx hash"><Link to={`/tx/${state.hash}`} className="text-brand hover:underline">{state.hash}</Link></KV>
        {r && <KV k="Block">{r.blockNumber.toString()}</KV>}
        {fee !== undefined && <KV k="Network fee">{Number(formatEther(fee)).toFixed(6)} tQDAY</KV>}
        <div className="px-5 py-3.5">{state.hash && <ExplorerTx hash={state.hash} />}</div>
      </div>
    </div>
  )
}
