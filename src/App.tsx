import { Route, Routes, Navigate, Link } from 'react-router-dom'
import { Shell } from '@/components/Shell'
import { SessionProvider } from '@/hooks/session'
import { Dashboard } from '@/pages/Dashboard'
import { Activity } from '@/pages/Activity'
import { Send } from '@/pages/Send'
import { Receive } from '@/pages/Receive'
import { Links } from '@/pages/Links'
import { Invoices } from '@/pages/Invoices'
import { InvoiceDetail } from '@/pages/InvoiceDetail'
import { Checkout, PayLink } from '@/pages/Pay'
import { Analytics, Customers, MerchantOverview, PaymentHistory } from '@/pages/Merchant'
import { AddressPage, InvoiceRef, NetworkInfo, TokenInfo, Transactions, TxDetail } from '@/pages/Explorer'
import { ApiDocs, Guide, Webhooks } from '@/pages/Developers'
import { Settings, WalletPage } from '@/pages/Account'
import { Empty } from '@/components/ui'

function NotFound() {
  return <Empty title="Page not found" body="That page does not exist." action={<Link to="/" className="btn btn-primary">Back to dashboard</Link>} />
}

export default function App() {
  return (
    <SessionProvider>
      <Routes>
        {/* Public customer-facing pages, no merchant shell */}
        <Route path="/pay/:ref" element={<Checkout />} />
        <Route path="/p" element={<PayLink />} />

        <Route
          path="*"
          element={
            <Shell>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/activity" element={<Activity />} />
                <Route path="/send" element={<Send />} />
                <Route path="/receive" element={<Receive />} />
                <Route path="/invoices" element={<Invoices />} />
                <Route path="/invoices/:ref" element={<InvoiceDetail />} />
                <Route path="/links" element={<Links />} />
                <Route path="/merchant" element={<MerchantOverview />} />
                <Route path="/merchant/customers" element={<Customers />} />
                <Route path="/merchant/history" element={<PaymentHistory />} />
                <Route path="/merchant/analytics" element={<Analytics />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/tx/:hash" element={<TxDetail />} />
                <Route path="/address/:addr" element={<AddressPage />} />
                <Route path="/ref/:ref" element={<InvoiceRef />} />
                <Route path="/token" element={<TokenInfo />} />
                <Route path="/network" element={<NetworkInfo />} />
                <Route path="/developers" element={<Navigate to="/developers/api" replace />} />
                <Route path="/developers/api" element={<ApiDocs />} />
                <Route path="/developers/guide" element={<Guide />} />
                <Route path="/developers/webhooks" element={<Webhooks />} />
                <Route path="/wallet" element={<WalletPage />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Shell>
          }
        />
      </Routes>
    </SessionProvider>
  )
}
