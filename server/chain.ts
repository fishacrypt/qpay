import { createPublicClient, http, isAddressEqual, parseEventLogs, erc20Abi, type Address, type Hex } from 'viem'
import { QDAY_CHAIN_ID, QDAY_RPC_URL, TUSD8_ADDRESS, qdayAevum } from '../src/lib/qday'

export const client = createPublicClient({
  chain: qdayAevum,
  transport: http(process.env.QDAY_RPC_URL || QDAY_RPC_URL, { timeout: 15_000, retryCount: 2 }),
})

let chainOk = false
/** Refuses to verify anything unless the RPC really is QDay Aevum Testnet (44005). */
export async function assertCorrectNetwork(): Promise<void> {
  if (chainOk) return
  const id = await client.getChainId()
  if (id !== QDAY_CHAIN_ID) throw new Error(`RPC reports chain ${id}, expected ${QDAY_CHAIN_ID}`)
  chainOk = true
}

export type VerifyFailure =
  | 'not_found'
  | 'reverted'
  | 'wrong_contract'
  | 'no_matching_transfer'
  | 'insufficient_amount'
  | 'too_early'
  | 'too_late'

export type VerifyResult =
  | {
      ok: true
      payer: Address
      amount: bigint
      logIndex: number
      blockNumber: bigint
      blockTime: number // ms
    }
  | { ok: false; code: VerifyFailure; message: string }

export interface PaymentExpectation {
  merchant: Address
  amount: bigint
  notBefore: number // ms, invoice creation
  notAfter: number // ms, invoice expiry
}

/**
 * Independently verifies a payment against the chain. Nothing from the client is trusted
 * except the hash; every property is re-read from the RPC.
 */
export async function verifyTransfer(hash: Hex, want: PaymentExpectation): Promise<VerifyResult> {
  await assertCorrectNetwork()

  const [tx, receipt] = await Promise.all([
    client.getTransaction({ hash }).catch((e: Error) => (e.name === 'TransactionNotFoundError' ? null : Promise.reject(e))),
    client.getTransactionReceipt({ hash }).catch((e: Error) => (e.name === 'TransactionReceiptNotFoundError' ? null : Promise.reject(e))),
  ])
  if (!tx || !receipt) return { ok: false, code: 'not_found', message: 'Transaction is not confirmed on QDay Aevum Testnet yet.' }

  if (receipt.status !== 'success') return { ok: false, code: 'reverted', message: 'The transaction reverted onchain.' }
  if (!tx.to || !isAddressEqual(tx.to, TUSD8_ADDRESS)) {
    return { ok: false, code: 'wrong_contract', message: 'The transaction did not call the tUSD8 contract.' }
  }

  const transfers = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs }).filter(
    (l) => isAddressEqual(l.address, TUSD8_ADDRESS) && isAddressEqual(l.args.to, want.merchant),
  )
  if (transfers.length === 0) {
    return { ok: false, code: 'no_matching_transfer', message: 'No tUSD8 transfer to the merchant wallet was found in this transaction.' }
  }
  const match = transfers.find((l) => l.args.value >= want.amount)
  if (!match) return { ok: false, code: 'insufficient_amount', message: 'The transferred amount is lower than the invoice amount.' }

  const block = await client.getBlock({ blockNumber: receipt.blockNumber })
  const blockTime = Number(block.timestamp) * 1000
  if (blockTime < want.notBefore) {
    return { ok: false, code: 'too_early', message: 'This payment was made before the invoice was created.' }
  }
  if (blockTime > want.notAfter) {
    return { ok: false, code: 'too_late', message: 'This payment was made after the invoice expired.' }
  }

  return {
    ok: true,
    payer: match.args.from,
    amount: match.args.value,
    logIndex: match.logIndex,
    blockNumber: receipt.blockNumber,
    blockTime,
  }
}
