import { CircleCheck, CircleX, LoaderCircle, RefreshCw } from 'lucide-react'
import { QDAY_CHAIN_ID, TUSD8_ADDRESS, qdayAevum } from '@/lib/qday'
import { useLatestBlock } from '@/hooks/data'
import { useWallet } from '@/hooks/wallet'
import { short } from '@/lib/format'
import { AddressLink, Card, CopyButton, KV } from './ui'

export function NetworkStatus() {
  const block = useLatestBlock()
  const { isConnected, onQday, address } = useWallet()
  const rpcOk = block.data !== undefined && !block.isError
  const retry = () => { void block.refetch() }

  return (
    <Card title="Network status" pad={false} right={
      <span className={`flex items-center gap-1.5 font-mono text-xs ${rpcOk ? 'text-brand' : block.isError ? 'text-danger' : 'text-ink-3'}`}>
        {rpcOk ? <CircleCheck size={14} /> : block.isError ? <CircleX size={14} /> : <LoaderCircle size={14} className="animate-spin" />} {rpcOk ? 'RPC reachable' : block.isError ? 'RPC unreachable' : 'Checking RPC'}
        {block.isError && <button type="button" onClick={retry} aria-label="Retry network check" title="Retry network check" className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-wash-3"><RefreshCw size={13} /></button>}
      </span>
    }>
      <KV k="Network">{qdayAevum.name}</KV>
      <KV k="Chain ID">{QDAY_CHAIN_ID}</KV>
      <KV k="Latest block">{block.data !== undefined ? block.data.toLocaleString('en-US') : block.isError ? <span className="text-danger">Unavailable · retry above</span> : 'Checking…'}</KV>
      <KV k="tUSD8 contract">
        <span className="inline-flex items-center gap-1">
          <AddressLink address={TUSD8_ADDRESS} />
          <CopyButton value={TUSD8_ADDRESS} label="Copy contract address" />
        </span>
      </KV>
      <KV k="Wallet">
        {!isConnected ? <span className="text-ink-3">Not connected</span> : (
          <span>
            {short(address ?? '')} · <span className={onQday ? 'text-brand' : 'text-warn'}>{onQday ? 'on QDay Aevum' : 'wrong network'}</span>
          </span>
        )}
      </KV>
    </Card>
  )
}
