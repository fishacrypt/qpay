
/**
 * QMS Testnet network and payment token configuration.
 * Source: https://docs.qms.finance/for-developers/network-and-rpc/
 */

import { defineChain } from 'viem'

export const QMS_RPC_URL = 'https://rpc.testnet.qms.finance'
export const QMS_EXPLORER_URL = 'https://testnet.qmsscan.io'
export const QMS_FAUCET_URL = 'https://faucet.testnet.qms.finance'

/**
 * QMS Test USD (qUSD)
 * Testnet-only ERC-20 token. Not backed by real USD.
 */
export const QMS_TOKEN = {
  name: 'QMS Test USD',
  symbol: 'qUSD',
  address: '0x3E853eF91E159Dc69B79b32260948fD878361267' as const,
  decimals: 6,
} as const

export const qmsTestnet = defineChain({
  id: 19480,
  name: 'QMS Testnet',
  nativeCurrency: {
    name: 'QMS',
    symbol: 'QMS',
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [QMS_RPC_URL],
    },
  },
  blockExplorers: {
    default: {
      name: 'QMSScan',
      url: QMS_EXPLORER_URL,
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 0,
    },
  },
  testnet: true,
})

export const QMS_CHAIN_ID = qmsTestnet.id
