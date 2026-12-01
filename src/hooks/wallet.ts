import { useCallback, useState } from 'react'
import { useAccount, useBalance, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from 'wagmi'
import { erc20Abi, type Address, type Hex, type TransactionReceipt } from 'viem'
import { QDAY_CHAIN_ID, TUSD8_ADDRESS } from '@/lib/qday'
import { friendlyError, isUserRejection } from '@/lib/format'

export function useWallet() {
  const { address, isConnected, chainId } = useAccount()
  const { switchChainAsync, isPending: switching } = useSwitchChain()

  const tusd8 = useReadContract({
    address: TUSD8_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: QDAY_CHAIN_ID,
    query: { enabled: !!address, refetchInterval: 10_000 },
  })
  const gas = useBalance({ address, chainId: QDAY_CHAIN_ID, query: { enabled: !!address, refetchInterval: 10_000 } })

  const onQday = chainId === QDAY_CHAIN_ID
  const switchToQday = useCallback(async () => {
    await switchChainAsync({ chainId: QDAY_CHAIN_ID })
  }, [switchChainAsync])

  return {
    address: address,
    isConnected,
    onQday,
    switching,
    switchToQday,
    tusd8Balance: tusd8.data,
    tusd8Loading: tusd8.isLoading,
    gasBalance: gas.data?.value,
    refetch: () => {
      void tusd8.refetch()
      void gas.refetch()
    },
  }
}

export type TransferPhase = 'idle' | 'signing' | 'confirming' | 'success' | 'failed' | 'unconfirmed'

export interface TransferState {
  phase: TransferPhase
  hash?: Hex
  receipt?: TransactionReceipt
  error?: string
}

/**
 * Direct tUSD8 transfer. Success is only reported once the receipt is fetched from the chain and
 * its status is 'success'; a wallet returning a hash is never treated as payment.
 */
export function useTusd8Transfer(onSettled?: (hash: Hex) => void) {
  const { address } = useAccount()
  const client = usePublicClient({ chainId: QDAY_CHAIN_ID })
  const { writeContractAsync } = useWriteContract()
  const [state, setState] = useState<TransferState>({ phase: 'idle' })

  const reset = useCallback(() => setState({ phase: 'idle' }), [])

  const send = useCallback(
    async (to: Address, amount: bigint) => {
      if (!client || !address) return
      setState({ phase: 'signing' })
      let hash: Hex | undefined
      try {
        await client.simulateContract({ account: address, address: TUSD8_ADDRESS, abi: erc20Abi, functionName: 'transfer', args: [to, amount] })
        hash = await writeContractAsync({ address: TUSD8_ADDRESS, abi: erc20Abi, functionName: 'transfer', args: [to, amount], chainId: QDAY_CHAIN_ID })
        setState({ phase: 'confirming', hash })
        const receipt = await client.waitForTransactionReceipt({ hash, timeout: 90_000 })
        if (receipt.status === 'success') {
          setState({ phase: 'success', hash, receipt })
          onSettled?.(hash)
        } else {
          setState({ phase: 'failed', hash, receipt, error: 'The transaction was mined but reverted.' })
        }
      } catch (e) {
        if (isUserRejection(e)) return setState({ phase: 'idle' })
        if (hash) return setState({ phase: 'unconfirmed', hash, error: 'Still waiting for confirmation. It may confirm shortly; check the explorer.' })
        setState({ phase: 'failed', error: friendlyError(e) })
      }
    },
    [client, address, writeContractAsync, onSettled],
  )

  return { state, send, reset }
}
