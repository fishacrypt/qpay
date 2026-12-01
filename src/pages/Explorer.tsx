import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { usePublicClient, useReadContract } from 'wagmi'
import { erc20Abi, formatEther, isAddressEqual, parseEventLogs, type Hex } from 'viem'
import { Badge, Card, CopyButton, Empty, ErrorNote, ExplorerAddr, ExplorerTx, ExtLink, KV, PageHeader, Rows, Stat, AddressLink, TxLink } from '@/components/ui'
import { TransferTable } from '@/components/TransferTable'
import { NetworkStatus } from '@/components/NetworkStatus'
import { useAddressTransfers, useInvoice, useLatestTransfers, useNetworkStats, useTokenStats } from '@/hooks/data'
import { api, type Invoice } from '@/lib/api'
import { fmtDateTime, timeAgo } from '@/lib/format'
import { QDAY_CHAIN_ID, QDAY_FAUCET_URL, QDAY_RPC_URL, TUSD8_ADDRESS, TUSD8_DECIMALS, explorerTokenUrl, formatTusd8, isHexHash, qdayAevum, toAddress } from '@/lib/qday'

export function Transactions() {
  const q = useLatestTransfers()
  return (
    <>
      <PageHeader title="Transactions" subtitle="Latest tUSD8 transfers on QDay Aevum Testnet. Search any transaction hash, wallet address or invoice reference from the bar above." />
      <Card pad={false} title="Latest tUSD8 transfers">
        {q.isLoading ? <Rows n={8} /> : q.isError ? <Empty title="Could not load transfers" body="The QDay explorer index did not respond. Try again shortly." /> : <TransferTable items={q.data ?? []} />}
      </Card>
    </>
  )
}

export function TxDetail() {
  const { hash = '' } = useParams()
  const client = usePublicClient({ chainId: QDAY_CHAIN_ID })
  const valid = isHexHash(hash)

  const chain = useQuery({
    queryKey: ['tx', hash],
    enabled: valid && !!client,
    refetchInterval: (q) => (q.state.data?.receipt ? false : 4_000),
    queryFn: async () => {
      const c = client!
      const tx = await c.getTransaction({ hash: hash as Hex }).catch(() => null)
      if (!tx) return null
      const receipt = await c.getTransactionReceipt({ hash: hash as Hex }).catch(() => null)
      const block = receipt ? await c.getBlock({ blockNumber: receipt.blockNumber }) : null
      return { tx, receipt, block }
    },
  })
  const assoc = useQuery({
    queryKey: ['assoc', hash],
    enabled: valid,
    queryFn: async () => (await api<{ invoice: Invoice | null }>(`/lookup/tx/${hash}`)).invoice,
  })

  if (!valid) return <><PageHeader title="Transaction" /><ErrorNote>That is not a valid transaction hash.</ErrorNote></>
  const d = chain.data
  const transfers = d?.receipt ? parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: d.receipt.logs }).filter((l) => isAddressEqual(l.address, TUSD8_ADDRESS)) : []
  const status = !d ? 'unknown' : !d.receipt ? 'pending' : d.receipt.status === 'success' ? 'success' : 'failed'
  const fee = d?.receipt ? d.receipt.gasUsed * d.receipt.effectiveGasPrice : undefined

  return (
    <>
      <PageHeader title="Transaction" subtitle="Read directly from the QDay Aevum Testnet RPC." actions={<ExplorerTx hash={hash} />} />
      {chain.isLoading ? <Rows /> : !d ? (
        <Card><Empty title="Transaction not found" body="It may not be broadcast yet, or it belongs to another network. This page checks QDay Aevum Testnet (44005) only." /></Card>
      ) : (
        <div className="space-y-6">
          <Card pad={false}>
            <KV k="Hash"><span className="inline-flex items-center gap-1">{hash}<CopyButton value={hash} /></span></KV>
            <KV k="Status"><Badge status={status}>{status === 'pending' ? 'Pending' : status === 'success' ? 'Confirmed' : 'Failed'}</Badge></KV>
            <KV k="Block">{d.receipt ? d.receipt.blockNumber.toLocaleString('en-US') : '—'}</KV>
            <KV k="Timestamp">{d.block ? fmtDateTime(Number(d.block.timestamp) * 1000) + ` (${timeAgo(Number(d.block.timestamp) * 1000)})` : '—'}</KV>
            <KV k="From"><AddressLink address={d.tx.from} full /></KV>
            <KV k="To">{d.tx.to ? <AddressLink address={d.tx.to} full /> : 'Contract creation'}</KV>
            <KV k="Network">{qdayAevum.name} · {QDAY_CHAIN_ID}</KV>
            {fee !== undefined && <KV k="Fee">{Number(formatEther(fee)).toFixed(6)} tQDAY</KV>}
          </Card>

          <Card title="tUSD8 transfers in this transaction" pad={false}>
            {transfers.length === 0 ? <Empty title="No tUSD8 transfer" body={status === 'pending' ? 'Transfers appear once the transaction is mined.' : 'This transaction did not move tUSD8.'} /> : transfers.map((l) => (
              <div key={l.logIndex} className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line px-5 py-3.5 text-[13px] last:border-0">
                <span className="num"><AddressLink address={l.args.from} /> → <AddressLink address={l.args.to} /></span>
                <span className="num ml-auto text-brand">{formatTusd8(l.args.value, TUSD8_DECIMALS)} tUSD8</span>
              </div>
            ))}
          </Card>

          <Card title="Associated invoice" pad={false}>
            {assoc.isLoading ? <Rows n={1} /> : assoc.data ? (
              <>
                <KV k="Invoice"><Link to={`/ref/${assoc.data.ref}`} className="text-brand hover:underline">{assoc.data.number}</Link></KV>
                <KV k="Description">{assoc.data.description}</KV>
                <KV k="Status"><Badge status={assoc.data.status} /></KV>
              </>
            ) : <Empty title="Not linked to an invoice" body="QPay has not matched this transaction to any invoice." />}
          </Card>
        </div>
      )}
    </>
  )
}

export function AddressPage() {
  const { addr = '' } = useParams()
  const a = toAddress(addr)
  const bal = useReadContract({ address: TUSD8_ADDRESS, abi: erc20Abi, functionName: 'balanceOf', args: a ? [a] : undefined, chainId: QDAY_CHAIN_ID, query: { enabled: !!a } })
  const client = usePublicClient({ chainId: QDAY_CHAIN_ID })
  const gas = useQuery({ queryKey: ['gas', a], enabled: !!a && !!client, queryFn: () => client!.getBalance({ address: a! }) })
  const tx = useAddressTransfers(a ?? undefined, 4)
  if (!a) return <><PageHeader title="Wallet" /><ErrorNote>That is not a valid wallet address.</ErrorNote></>
  return (
    <>
      <PageHeader title="Wallet" subtitle={a} actions={<><CopyButton value={a} label="Copy address" /><ExplorerAddr address={a} /></>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="tUSD8 balance" tone="brand" value={bal.data !== undefined ? formatTusd8(bal.data, 6) : '…'} loading={bal.isLoading} />
        <Stat label="tQDAY (gas)" value={gas.data !== undefined ? Number(formatEther(gas.data)).toFixed(4) : '…'} loading={gas.isLoading} />
        <Stat label="Recent transfers" value={tx.data ? `${tx.data.items.length}${tx.data.truncated ? '+' : ''}` : '…'} loading={tx.isLoading} />
      </div>
      <Card title="tUSD8 transfers" pad={false}>
        {tx.isLoading ? <Rows /> : tx.isError ? <Empty title="Could not load transfers" /> : !tx.data?.items.length ? <Empty title="No tUSD8 transfers" body="This wallet has not sent or received tUSD8." /> : <TransferTable items={tx.data.items} me={a} />}
      </Card>
    </>
  )
}

export function InvoiceRef() {
  const { ref } = useParams()
  const q = useInvoice(ref)
  const inv = q.data
  return (
    <>
      <PageHeader title="Invoice lookup" subtitle={ref} />
      {q.isLoading ? <Rows n={4} /> : !inv ? <Card><Empty title="Invoice not found" body="No invoice matches this reference." /></Card> : (
        <Card pad={false}>
          <KV k="Invoice">{inv.number}</KV>
          <KV k="Status"><Badge status={inv.status} /></KV>
          <KV k="Amount">{formatTusd8(inv.amount, 6)} tUSD8</KV>
          <KV k="Merchant"><AddressLink address={inv.merchant} full /></KV>
          <KV k="Created">{fmtDateTime(inv.createdAt)}</KV>
          <KV k="Transaction">{inv.payment ? <TxLink hash={inv.payment.txHash} /> : <span className="text-ink-3">No verified payment</span>}</KV>
          <div className="px-5 py-3.5"><Link className="text-brand hover:underline" to={`/pay/${inv.ref}`}>Open checkout page</Link></div>
        </Card>
      )}
    </>
  )
}

export function TokenInfo() {
  const t = useTokenStats()
  return (
    <>
      <PageHeader title="Token information" subtitle="tUSD8 is the test stablecoin used for payments on QDay Aevum Testnet. It has no real-world value." actions={<ExtLink href={explorerTokenUrl()}>Token page on QDay Explorer</ExtLink>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Name" value={t.data?.name ?? '…'} loading={t.isLoading} />
        <Stat label="Symbol" value={t.data?.symbol ?? '…'} loading={t.isLoading} />
        <Stat label="Total supply" tone="brand" value={t.data ? formatTusd8(t.data.totalSupply, 0) : '…'} loading={t.isLoading} sub="tUSD8" />
        <Stat label="Holders" value={t.data ? t.data.holders.toLocaleString('en-US') : '…'} loading={t.isLoading} sub="From the explorer index" />
      </div>
      <Card title="Contract" pad={false}>
        <KV k="Address"><span className="inline-flex items-center gap-1"><AddressLink address={TUSD8_ADDRESS} full /><CopyButton value={TUSD8_ADDRESS} /></span></KV>
        <KV k="Standard">ERC-20 (6 decimals)</KV>
        <KV k="Decimals">{t.data?.decimals ?? TUSD8_DECIMALS}</KV>
        <KV k="Network">{qdayAevum.name} · {QDAY_CHAIN_ID}</KV>
        <KV k="Gas token">tQDAY (18 decimals). Gas is paid in tQDAY, not tUSD8.</KV>
        <div className="px-5 py-3.5"><ExtLink href={QDAY_FAUCET_URL}>Get test tokens from the QDay faucet</ExtLink></div>
      </Card>
    </>
  )
}

export function NetworkInfo() {
  const s = useNetworkStats()
  return (
    <>
      <PageHeader title="Network information" subtitle="QDay Aevum Testnet, an EVM-compatible test network." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total blocks" value={s.data ? s.data.totalBlocks.toLocaleString('en-US') : '…'} loading={s.isLoading} />
        <Stat label="Total transactions" value={s.data ? s.data.totalTransactions.toLocaleString('en-US') : '…'} loading={s.isLoading} />
        <Stat label="Transactions today" tone="brand" value={s.data ? s.data.transactionsToday.toLocaleString('en-US') : '…'} loading={s.isLoading} />
        <Stat label="Avg block time" value={s.data ? `${(s.data.avgBlockTimeMs / 1000).toFixed(1)}s` : '…'} loading={s.isLoading} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <NetworkStatus />
        <Card title="Connection parameters" pad={false}>
          <KV k="Network name">{qdayAevum.name}</KV>
          <KV k="Chain ID">{QDAY_CHAIN_ID} (0xABE5)</KV>
          <KV k="RPC URL">{QDAY_RPC_URL}</KV>
          <KV k="Currency">tQDAY · 18 decimals</KV>
          <KV k="Explorer"><ExtLink href={qdayAevum.blockExplorers.default.url}>{qdayAevum.blockExplorers.default.url}</ExtLink></KV>
        </Card>
      </div>
    </>
  )
}
