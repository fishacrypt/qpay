/**
 * wagmi configuration: QDay Aevum Testnet only.
 * Built with Arc Studio — https://studio.arc.io
 */

import { http, createConfig } from 'wagmi'
import { injected } from 'wagmi/connectors'
import { registerChain } from './tracing'
import { qdayAevum, QDAY_RPC_URL } from './lib/qday'

registerChain(qdayAevum.id, QDAY_RPC_URL)

export const config = createConfig({
  chains: [qdayAevum],
  connectors: [injected()],
  transports: {
    [qdayAevum.id]: http(QDAY_RPC_URL),
  },
})
