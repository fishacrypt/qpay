import { useQuery } from '@tanstack/react-query'
import { useBlockNumber } from 'wagmi'
import { api, fetchAddressTransfers, fetchLatestTransfers, fetchNetworkStats, fetchTokenStats, type Invoice } from '@/lib/api'
import { QDAY_CHAIN_ID } from '@/lib/qday'
import { useSession } from './session'

export const useAddressTransfers = (address?: string, maxPages = 6) =>
  useQuery({
    queryKey: ['transfers', address?.toLowerCase(), maxPages],
    queryFn: () => fetchAddressTransfers(address as string, maxPages),
    enabled: !!address,
    refetchInterval: 20_000,
    staleTime: 10_000,
  })

export const useLatestTransfers = () => useQuery({ queryKey: ['latest-transfers'], queryFn: fetchLatestTransfers, refetchInterval: 15_000 })
export const useTokenStats = () => useQuery({ queryKey: ['token-stats'], queryFn: fetchTokenStats, refetchInterval: 60_000 })
export const useNetworkStats = () => useQuery({ queryKey: ['network-stats'], queryFn: fetchNetworkStats, refetchInterval: 30_000 })
export const useLatestBlock = () => useBlockNumber({ chainId: QDAY_CHAIN_ID, watch: false, query: { refetchInterval: 5_000 } })

export const useHealth = () =>
  useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ ok: boolean; chainId: number; latestBlock: string }>('/health'),
    refetchInterval: 15_000,
    retry: false,
  })

export function useMyInvoices() {
  const { session } = useSession()
  return useQuery({
    queryKey: ['invoices', session?.address],
    queryFn: async () => (await api<{ invoices: Invoice[] }>('/invoices', { auth: true })).invoices,
    enabled: !!session,
    refetchInterval: 10_000,
  })
}

export function useInvoice(ref?: string) {
  return useQuery({
    queryKey: ['invoice', ref],
    queryFn: async () => (await api<{ invoice: Invoice }>(`/invoices/${ref}`, { auth: true })).invoice,
    enabled: !!ref,
    refetchInterval: (q) => (q.state.data && ['unpaid', 'pending'].includes(q.state.data.status) ? 5_000 : false),
    retry: false,
  })
}
