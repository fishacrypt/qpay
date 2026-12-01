import type { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { ConnectPrompt } from '@/pages/Dashboard'
import { useWallet } from '@/hooks/wallet'
import { useSession } from '@/hooks/session'
import { Empty, ErrorNote, Spinner } from './ui'

/** Merchant pages need a wallet and a signed (free, offchain) session so the server knows who is asking. */
export function MerchantGate({ children }: { children: (address: string) => ReactNode }) {
  const { address } = useWallet()
  const { session, signIn, signingIn, error } = useSession()
  if (!address) return <ConnectPrompt text="Connect the wallet that receives your payments to manage invoices and merchant data." />
  if (!session) {
    return (
      <div className="card">
        <Empty
          title="Sign in with your wallet"
          body="Sign a free message to prove you own this wallet. No transaction is sent and no funds move. Your session lasts 24 hours."
          action={
            <div className="space-y-3">
              <button className="btn btn-primary" onClick={() => void signIn()} disabled={signingIn}>
                {signingIn ? <Spinner /> : <ShieldCheck size={16} />} Sign in
              </button>
              {error && <ErrorNote>{error}</ErrorNote>}
            </div>
          }
        />
      </div>
    )
  }
  return <>{children(session.address)}</>
}
