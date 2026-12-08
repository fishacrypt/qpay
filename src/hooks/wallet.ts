
import { useCallback, useState } from 'react'
import {
  useAccount,
  useBalance,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from 'wagmi'
import {
  erc20Abi,
  type Address,
  type Hex,
  type TransactionReceipt,
} from 'viem'
import { QDAY_CHAIN_ID, TUSD8_ADDRESS } from '@/lib/qday'
import { QMS_CHAIN_ID } from '@/lib/qms'
import { friendlyError, isUserRejection } from '@/lib/format'

export type SupportedChainId = typeof QDAY_CHAIN_ID | typeof QMS_CHAIN_ID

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

  const gas = useBalance({
    address,
    chainId: QDAY_CHAIN_ID,
    query: { enabled: !!address, refetchInterval: 10_000 },
  })

  const onQday = chainId === QDAY_CHAIN_ID

  const switchToQday = useCallback(async () => {
    await switchChainAsync({ chainId: QDAY_CHAIN_ID })
  }, [switchChainAsync])

  return {
    address,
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

/** Wallet and balance information for the selected payment network. */
export function useNetworkWallet(
  chainId: SupportedChainId,
  tokenAddress: Address,
) {
  const { address, isConnected, chainId: connectedChainId } = useAccount()
  const { switchChainAsync, isPending: switching } = useSwitchChain()

  const token = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId,
    query: {
      enabled: !!address,
      refetchInterval: 10_000,
    },
  })

  const gas = useBalance({
    address,
    chainId,
    query: {
      enabled: !!address,
      refetchInterval: 10_000,
    },
  })

  const onCorrectNetwork = connectedChainId === chainId

  const switchToNetwork = useCallback(async () => {
    await switchChainAsync({ chainId })
  }, [switchChainAsync, chainId])

  const refetch = useCallback(() => {
    void token.refetch()
    void gas.refetch()
  }, [token, gas])

  return {
    address,
    isConnected,
    onCorrectNetwork,
    switching,
    switchToNetwork,
    tokenBalance: token.data,
    tokenLoading: token.isLoading,
    gasBalance: gas.data?.value,
    refetch,
  }
}

export type TransferPhase =
  | 'idle'
  | 'signing'
  | 'confirming'
  | 'success'
  | 'failed'
  | 'unconfirmed'

export interface TransferState {
  phase: TransferPhase
  hash?: Hex
  receipt?: TransactionReceipt
  error?: string
}

/** Network-aware ERC-20 transfer with receipt verification. */
export function useTokenTransfer(
  chainId: SupportedChainId,
  tokenAddress: Address,
  onSettled?: (hash: Hex) => void,
) {
  const { address } = useAccount()
  const client = usePublicClient({ chainId })
  const { writeContractAsync } = useWriteContract()
  const [state, setState] = useState<TransferState>({ phase: 'idle' })

  const reset = useCallback(() => {
    setState({ phase: 'idle' })
  }, [])

  const send = useCallback(
    async (to: Address, amount: bigint) => {
      if (!client || !address) return

      setState({ phase: 'signing' })

      let hash: Hex | undefined

      try {
        await client.simulateContract({
          account: address,
          address: tokenAddress,
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, amount],
        })

        hash = await writeContractAsync({
          address: tokenAddress,
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, amount],
          chainId,
        })

        setState({ phase: 'confirming', hash })

        const receipt = await client.waitForTransactionReceipt({
          hash,
          timeout: 90_000,
        })

        if (receipt.status === 'success') {
          setState({ phase: 'success', hash, receipt })
          onSettled?.(hash)
        } else {
          setState({
            phase: 'failed',
            hash,
            receipt,
            error: 'The transaction was mined but reverted.',
          })
        }
      } catch (e) {
        if (isUserRejection(e)) {
          return setState({ phase: 'idle' })
        }

        if (hash) {
          return setState({
            phase: 'unconfirmed',
            hash,
            error: 'Still waiting for confirmation. It may confirm shortly; check the explorer.',
          })
        }

        setState({
          phase: 'failed',
          error: friendlyError(e),
        })
      }
    },
    [client, address, writeContractAsync, chainId, tokenAddress, onSettled],
  )

  return { state, send, reset }
}

/** Backwards-compatible QDay tUSD8 transfer hook. */
export function useTusd8Transfer(onSettled?: (hash: Hex) => void) {
  return useTokenTransfer(QDAY_CHAIN_ID, TUSD8_ADDRESS, onSettled)
}
