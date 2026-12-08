
import {
  createPublicClient,
  http,
  isAddressEqual,
  parseEventLogs,
  erc20Abi,
  type Address,
  type Hex,
} from 'viem'

import {
  QDAY_CHAIN_ID,
  QDAY_RPC_URL,
  TUSD8_ADDRESS,
  qdayAevum,
} from '../src/lib/qday'

import {
  QMS_CHAIN_ID,
  QMS_RPC_URL,
  QMS_TOKEN,
  qmsTestnet,
} from '../src/lib/qms'

const qdayClient = createPublicClient({
  chain: qdayAevum,
  transport: http(process.env.QDAY_RPC_URL || QDAY_RPC_URL, {
    timeout: 15_000,
    retryCount: 2,
  }),
})

const qmsClient = createPublicClient({
  chain: qmsTestnet,
  transport: http(process.env.QMS_RPC_URL || QMS_RPC_URL, {
    timeout: 15_000,
    retryCount: 2,
  }),
})

// Retained for existing Aevum backend consumers.
export const client = qdayClient

const networks = {
  [QDAY_CHAIN_ID]: {
    name: 'QDay Aevum Testnet',
    client: qdayClient,
    token: TUSD8_ADDRESS,
    tokenName: 'tUSD8',
  },
  [QMS_CHAIN_ID]: {
    name: 'QMS Testnet',
    client: qmsClient,
    token: QMS_TOKEN.address as Address,
    tokenName: 'qUSD',
  },
} as const

type SupportedChainId = typeof QDAY_CHAIN_ID | typeof QMS_CHAIN_ID

function getNetwork(chainId: number) {
  if (chainId === QDAY_CHAIN_ID) return networks[QDAY_CHAIN_ID]
  if (chainId === QMS_CHAIN_ID) return networks[QMS_CHAIN_ID]

  throw new Error(`Unsupported payment network: ${chainId}`)
}

/**
 * Confirms that the selected RPC is connected to its expected network.
 */
export async function assertCorrectNetwork(
  chainId: number = QDAY_CHAIN_ID,
): Promise<void> {
  const network = getNetwork(chainId)
  const actualChainId = await network.client.getChainId()

  if (actualChainId !== chainId) {
    throw new Error(
      `RPC reports chain ${actualChainId}, expected ${chainId} (${network.name})`,
    )
  }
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
      blockTime: number
    }
  | {
      ok: false
      code: VerifyFailure
      message: string
    }

export interface PaymentExpectation {
  merchant: Address
  amount: bigint
  notBefore: number
  notAfter: number
}

/**
 * Independently verifies an ERC-20 payment on the invoice's selected network.
 * The transaction, receipt, token contract, transfer event and block timestamp
 * are all read directly from the selected chain.
 *
 * Defaults to QDay Aevum for backward compatibility.
 */
export async function verifyTransfer(
  hash: Hex,
  want: PaymentExpectation,
  chainId: SupportedChainId = QDAY_CHAIN_ID,
): Promise<VerifyResult> {
  const network = getNetwork(chainId)
  const selectedClient = network.client

  await assertCorrectNetwork(chainId)

  const [tx, receipt] = await Promise.all([
    selectedClient.getTransaction({ hash }).catch((e: Error) =>
      e.name === 'TransactionNotFoundError' ? null : Promise.reject(e),
    ),
    selectedClient.getTransactionReceipt({ hash }).catch((e: Error) =>
      e.name === 'TransactionReceiptNotFoundError' ? null : Promise.reject(e),
    ),
  ])

  if (!tx || !receipt) {
    return {
      ok: false,
      code: 'not_found',
      message: `Transaction is not confirmed on ${network.name} yet.`,
    }
  }

  if (receipt.status !== 'success') {
    return {
      ok: false,
      code: 'reverted',
      message: 'The transaction reverted onchain.',
    }
  }

  if (!tx.to || !isAddressEqual(tx.to, network.token)) {
    return {
      ok: false,
      code: 'wrong_contract',
      message: `The transaction did not call the ${network.tokenName} contract.`,
    }
  }

  const transfers = parseEventLogs({
    abi: erc20Abi,
    eventName: 'Transfer',
    logs: receipt.logs,
  }).filter(
    (log) =>
      isAddressEqual(log.address, network.token) &&
      isAddressEqual(log.args.to, want.merchant),
  )

  if (transfers.length === 0) {
    return {
      ok: false,
      code: 'no_matching_transfer',
      message: `No ${network.tokenName} transfer to the merchant wallet was found.`,
    }
  }

  const match = transfers.find((log) => log.args.value >= want.amount)

  if (!match) {
    return {
      ok: false,
      code: 'insufficient_amount',
      message: 'The transferred amount is lower than the invoice amount.',
    }
  }

  const block = await selectedClient.getBlock({
    blockNumber: receipt.blockNumber,
  })

  const blockTime = Number(block.timestamp) * 1000

  if (blockTime < want.notBefore) {
    return {
      ok: false,
      code: 'too_early',
      message: 'This payment was made before the invoice was created.',
    }
  }

  if (blockTime > want.notAfter) {
    return {
      ok: false,
      code: 'too_late',
      message: 'This payment was made after the invoice expired.',
    }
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
