import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, ApiError, type Invoice } from '@/lib/api'

export interface Verification {
  phase: 'idle' | 'verifying' | 'paid' | 'pending' | 'rejected' | 'error'
  message?: string
}

/** Asks the server to verify a hash against an invoice. The server, not the browser, decides if it is paid. */
export function useSubmitPayment(ref: string) {
  const qc = useQueryClient()
  const [v, setV] = useState<Verification>({ phase: 'idle' })

  const submit = useCallback(
    async (txHash: string) => {
      setV({ phase: 'verifying' })
      try {
        const out = await api<{ state: 'paid' | 'pending' | 'rejected'; message: string; invoice: Invoice }>(`/invoices/${ref}/payments`, {
          method: 'POST',
          json: { txHash },
        })
        qc.setQueryData(['invoice', ref], out.invoice)
        setV({ phase: out.state, message: out.message })
      } catch (e) {
        const body = e instanceof ApiError ? (e.body as { invoice?: Invoice; state?: string } | undefined) : undefined
        if (body?.invoice) qc.setQueryData(['invoice', ref], body.invoice)
        setV({ phase: body?.state === 'rejected' ? 'rejected' : 'error', message: e instanceof Error ? e.message : 'Verification failed.' })
      }
    },
    [ref, qc],
  )
  return { v, submit }
}
