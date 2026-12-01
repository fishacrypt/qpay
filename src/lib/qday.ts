/**
 * QDay Aevum Testnet facts.
 * Sources (verified 2026-11-30): https://qday.io/official-links, https://qday.io/build,
 * https://github.com/qday-io/aevum-starter-kit, and live checks (eth_chainId = 0xabe5, tUSD8 decimals = 6).
 * Shared by the browser app and the Bun server.
 */
import { defineChain, formatUnits, getAddress, isAddress, parseUnits, type Address } from 'viem'

export const QDAY_RPC_URL = 'https://rpc-test.qday.info'
export const QDAY_EXPLORER_URL = 'https://explorer-test.qday.info'
export const QDAY_EXPLORER_API = `${QDAY_EXPLORER_URL}/api/v2`
export const QDAY_FAUCET_URL = 'https://faucet.qday.info/en'

export const qdayAevum = defineChain({
  id: 44005,
  name: 'QDay Aevum Testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: { default: { http: [QDAY_RPC_URL] } },
  blockExplorers: { default: { name: 'QDay Explorer', url: QDAY_EXPLORER_URL } },
  testnet: true,
})

export const QDAY_CHAIN_ID = qdayAevum.id

export const TUSD8_ADDRESS: Address = '0x456569838f1d43009A91ebA4263147Afd7233483'
export const TUSD8_DECIMALS = 6
export const TUSD8_SYMBOL = 'tUSD8'

/** Public RPC rejects eth_getLogs ranges above 1000 blocks. */
export const MAX_LOG_RANGE = 1000n

export const explorerTxUrl = (hash: string) => `${QDAY_EXPLORER_URL}/tx/${hash}`
export const explorerAddressUrl = (addr: string) => `${QDAY_EXPLORER_URL}/address/${addr}`
export const explorerTokenUrl = () => `${QDAY_EXPLORER_URL}/token/${TUSD8_ADDRESS}`

export const isHexHash = (v: string): boolean => /^0x[0-9a-fA-F]{64}$/.test(v)

export function toAddress(v: string): Address | null {
  const t = v.trim()
  return isAddress(t, { strict: false }) ? getAddress(t) : null
}

/** Strict tUSD8 amount parser: positive decimal, at most 6 fractional digits. Returns base units or null. */
export function parseTusd8(input: string): bigint | null {
  const t = input.trim()
  if (!/^\d+(\.\d{1,6})?$/.test(t)) return null
  const v = parseUnits(t, TUSD8_DECIMALS)
  return v > 0n ? v : null
}

export function formatTusd8(raw: bigint | string | number, maxFraction = 2): string {
  const s = formatUnits(BigInt(raw), TUSD8_DECIMALS)
  const [i, f = ''] = s.split('.')
  const frac = f.slice(0, maxFraction).replace(/0+$/, '')
  const whole = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac ? `${whole}.${frac}` : whole
}

/** Full-precision string, trimmed of trailing zeros, for input prefills and QR payloads. */
export const plainTusd8 = (raw: bigint | string | number) => formatUnits(BigInt(raw), TUSD8_DECIMALS)

/** ERC-681 request URI with the chain id pinned so a wallet cannot pay on the wrong network. */
export function paymentUri(to: string, amountRaw?: bigint): string {
  const base = `ethereum:${TUSD8_ADDRESS}@${QDAY_CHAIN_ID}/transfer?address=${to}`
  return amountRaw ? `${base}&uint256=${amountRaw.toString()}` : base
}
