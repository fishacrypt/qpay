import { useDisconnect } from 'wagmi'
import { useQueryClient } from '@tanstack/react-query'
import { Card, CopyButton, ExplorerAddr, ExtLink, KV, PageHeader, Stat } from '@/components/ui'
import { ConnectPrompt } from './Dashboard'
import { useWallet } from '@/hooks/wallet'
import { useSession } from '@/hooks/session'
import { useHealth } from '@/hooks/data'
import { QDAY_CHAIN_ID, QDAY_FAUCET_URL, formatTusd8 } from '@/lib/qday'
import { formatEther } from 'viem'
import { fmtDateTime } from '@/lib/format'

export function WalletPage() {
  const w = useWallet()
  const { disconnect } = useDisconnect()
  if (!w.address) return <><PageHeader title="Wallet" /><ConnectPrompt text="Connect MetaMask or another EVM wallet to view balances." /></>
  return (
    <>
      <PageHeader title="Wallet" subtitle="Non-custodial. QPay never sees your keys or seed phrase." actions={<button className="btn btn-ghost" onClick={() => disconnect()}>Disconnect</button>} />
      <div className="mb-6 grid grid-cols-2 gap-3">
        <Stat label="tUSD8 balance" tone="brand" value={w.tusd8Balance !== undefined ? formatTusd8(w.tusd8Balance, 6) : '…'} loading={w.tusd8Loading} sub="Payment token" />
        <Stat label="tQDAY balance" value={w.gasBalance !== undefined ? Number(formatEther(w.gasBalance)).toFixed(4) : '…'} sub="Gas token. Separate from tUSD8." />
      </div>
      <Card pad={false}>
        <KV k="Address"><span className="inline-flex items-center gap-1">{w.address}<CopyButton value={w.address} /></span></KV>
        <KV k="Network">{w.onQday ? <span className="text-brand">QDay Aevum Testnet (connected)</span> : <span className="text-warn">Wrong network. <button className="underline" onClick={() => void w.switchToQday().catch(() => undefined)}>Switch to chain {QDAY_CHAIN_ID}</button></span>}</KV>
        <div className="flex flex-wrap gap-6 px-5 py-3.5"><ExplorerAddr address={w.address} /><ExtLink href={QDAY_FAUCET_URL}>QDay faucet</ExtLink></div>
      </Card>
    </>
  )
}

export function Settings() {
  const { session, signOut } = useSession()
  const health = useHealth()
  const qc = useQueryClient()
  return (
    <>
      <PageHeader title="Settings" subtitle="Session and local preferences. QPay stores no private keys." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Merchant session" pad={false}>
          <KV k="Status">{session ? <span className="text-brand">Signed in</span> : <span className="text-ink-3">Signed out</span>}</KV>
          {session && <KV k="Wallet">{session.address}</KV>}
          {session && <KV k="Expires">{fmtDateTime(session.expiresAt)}</KV>}
          <div className="px-5 py-3.5"><button className="btn btn-ghost" disabled={!session} onClick={() => void signOut().then(() => qc.clear())}>Sign out</button></div>
        </Card>
        <Card title="Server" pad={false}>
          <KV k="QPay API">{health.isLoading ? 'Checking…' : health.data?.ok ? <span className="text-brand">Online</span> : <span className="text-danger">Unreachable</span>}</KV>
          <KV k="Chain check">{health.data ? `${health.data.chainId} · block ${Number(health.data.latestBlock).toLocaleString('en-US')}` : '—'}</KV>
        </Card>
        <Card title="Local data" pad={false}>
          <div className="space-y-3 p-5 text-sm text-ink-2">
            <p>Saved payment links and the sidebar state live in this browser only.</p>
            <button className="btn btn-danger" onClick={() => { localStorage.removeItem('qpay.links'); localStorage.removeItem('qpay.sidebar'); window.location.reload() }}>Clear local data</button>
          </div>
        </Card>
      </div>
    </>
  )
}
