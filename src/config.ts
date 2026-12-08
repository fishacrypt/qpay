/**
 * wagmi configuration: QDay Aevum + QMS Testnet.
 * Built with Arc Studio — https://studio.arc.io
 */

import { http, createConfig } from 'wagmi'
import { injected } from 'wagmi/connectors'
import { registerChain } from './tracing'
import { qdayAevum, QDAY_RPC_URL } from './lib/qday'
import { qmsTestnet, QMS_RPC_URL } from './lib/qms'

registerChain(qdayAevum.id, QDAY_RPC_URL)
registerChain(qmsTestnet.id, QMS_RPC_URL)

export const config = createConfig({
  chains: [qdayAevum, qmsTestnet],
  connectors: [injected()],
  transports: {
    [qdayAevum.id]: http(QDAY_RPC_URL),
    [qmsTestnet.id]: http(QMS_RPC_URL),
  },
})