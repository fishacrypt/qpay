
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { ConnectKitButton } from 'connectkit'
import {
  Activity, BarChart3, BookOpen, ChevronsLeft, ChevronsRight, Code2, Coins,
  FileText, Globe, History, LayoutDashboard, Link2, Menu, QrCode, Search,
  Send, Settings, Store, Users, Wallet, Webhook, X, type LucideIcon,
} from 'lucide-react'
import { clsx } from 'clsx'
import { isHexHash, toAddress } from '@/lib/qday'
import { short } from '@/lib/format'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/activity', label: 'Payment Activity', icon: Activity },
    ],
  },
  {
    group: 'Payments',
    items: [
      { to: '/send', label: 'Send Payment', icon: Send },
      { to: '/receive', label: 'Receive Payment', icon: QrCode },
      { to: '/invoices', label: 'Invoices', icon: FileText },
      { to: '/links', label: 'Payment Links', icon: Link2 },
    ],
  },
  {
    group: 'Merchant',
    items: [
      { to: '/merchant', label: 'Merchant Overview', icon: Store, end: true },
      { to: '/merchant/customers', label: 'Customers', icon: Users },
      { to: '/merchant/history', label: 'Payment History', icon: History },
      { to: '/merchant/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    group: 'Explore',
    items: [
      { to: '/transactions', label: 'Transactions', icon: Search },
      { to: '/token', label: 'Token Information', icon: Coins },
      { to: '/network', label: 'Network Information', icon: Globe },
    ],
  },
  {
    group: 'Developers',
    items: [
      { to: '/developers/api', label: 'API Documentation', icon: Code2 },
      { to: '/developers/guide', label: 'Integration Guide', icon: BookOpen },
      { to: '/developers/webhooks', label: 'Webhooks', icon: Webhook },
    ],
  },
  {
    group: 'Account',
    items: [
      { to: '/wallet', label: 'Wallet', icon: Wallet },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="QPay home">
      <img
        src="/qpay-logo.png"
        alt="QPay"
        className="h-9 w-9 object-contain"
        style={{ filter: 'sepia(1) saturate(5) hue-rotate(125deg) brightness(0.85)' }}
      />
      {!compact && (
        <span className="text-[20px] font-semibold tracking-[-0.03em]">
          QPay
        </span>
      )}
    </Link>
  )
}

function Sidebar({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean
  onNavigate?: () => void
}) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 pb-6" aria-label="Primary">
      {NAV.map((g) => (
        <div key={g.group} className="mt-5 first:mt-2">
          {!collapsed ? (
            <div className="label mb-1.5 px-3">{g.group}</div>
          ) : (
            <div className="mx-3 mb-2 h-px bg-line" />
          )}

          {g.items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              onClick={onNavigate}
              title={collapsed ? it.label : undefined}
              className={({ isActive }) =>
                clsx(
                  'group flex min-h-[40px] items-center gap-3 rounded-xl px-3 text-[14px] transition-colors',
                  collapsed && 'justify-center px-0',
                  isActive
                    ? 'bg-wash-3 text-white'
                    : 'text-ink-2 hover:bg-wash-2 hover:text-white',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <it.icon
                    size={18}
                    className={
                      isActive
                        ? 'text-brand'
                        : 'text-ink-3 group-hover:text-white'
                    }
                  />
                  {!collapsed && (
                    <span className="truncate">{it.label}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  )
}

function SearchBar() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [err, setErr] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = q.trim()

    if (!v) return

    const addr = toAddress(v)

    if (isHexHash(v)) {
      void nav(`/tx/${v.toLowerCase()}`)
    } else if (addr) {
      void nav(`/address/${addr}`)
    } else if (/^[a-f0-9]{20}$/i.test(v)) {
      void nav(`/ref/${v.toLowerCase()}`)
    } else {
      return setErr(true)
    }

    setErr(false)
    setQ('')
  }

  return (
    <form
      onSubmit={submit}
      className="relative w-full max-w-[520px]"
      role="search"
    >
      <Search
        size={16}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3"
      />

      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setErr(false)
        }}
        placeholder="Search tx hash, wallet address or invoice reference"
        aria-label="Search"
        className={clsx(
          'field num !rounded-full !py-2.5 pl-10 text-[13px]',
          err && '!border-danger',
        )}
      />

      {err && (
        <span className="absolute left-4 top-full mt-1 text-xs text-danger">
          Enter a 0x transaction hash, a wallet address or a 20-character invoice reference.
        </span>
      )}
    </form>
  )
}

export function ConnectButton() {
  return (
    <ConnectKitButton.Custom>
      {({ isConnected, show, address }) =>
        !isConnected ? (
          <button onClick={show} className="btn btn-primary">
            <Wallet size={16} /> Connect wallet
          </button>
        ) : (
          <button onClick={show} className="btn btn-ghost !px-3">
            <span className="num text-[13px]">
              {short(address ?? '', 6, 4)}
            </span>
          </button>
        )
      }
    </ConnectKitButton.Custom>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('qpay.sidebar') === '1',
  )
  const [drawer, setDrawer] = useState(false)

  useEffect(() => {
    localStorage.setItem('qpay.sidebar', collapsed ? '1' : '0')
  }, [collapsed])

  return (
    <div className="min-h-dvh bg-app">
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-app transition-[width] duration-200 lg:flex"
        style={{ width: collapsed ? 66 : 252 }}
      >
        <div
          className={clsx(
            'flex h-16 items-center',
            collapsed ? 'justify-center' : 'px-6',
          )}
        >
          <Logo compact={collapsed} />
        </div>

        <Sidebar collapsed={collapsed} />

        <button
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="m-3 flex min-h-[40px] items-center justify-center gap-2 rounded-xl text-ink-3 hover:bg-wash-2 hover:text-white"
        >
          {collapsed ? (
            <ChevronsRight size={16} />
          ) : (
            <>
              <ChevronsLeft size={16} />
              <span className="text-xs">Collapse</span>
            </>
          )}
        </button>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-black/60"
            onClick={() => setDrawer(false)}
          />

          <aside className="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-line bg-app">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo />
              <button
                onClick={() => setDrawer(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-2 hover:bg-wash-2"
              >
                <X size={18} />
              </button>
            </div>

            <Sidebar
              collapsed={false}
              onNavigate={() => setDrawer(false)}
            />
          </aside>
        </div>
      )}

      <div
        className="transition-[padding] duration-200 lg:pl-[var(--sb)]"
        style={{ ['--sb' as string]: `${collapsed ? 66 : 252}px` }}
      >
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-app/85 px-[var(--gutter)] backdrop-blur-xl">
          <button
            onClick={() => setDrawer(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-2 hover:bg-wash-2 lg:hidden"
          >
            <Menu size={20} />
          </button>

          <div className="lg:hidden">
            <Logo compact />
          </div>

          <div className="hidden flex-1 md:block">
            <SearchBar />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <ConnectButton />
          </div>
        </header>

        <div className="border-b border-line px-[var(--gutter)] py-2 md:hidden">
          <SearchBar />
        </div>

        <main className="relative isolate mx-auto min-h-[calc(100vh-64px)] w-full max-w-content overflow-hidden px-[var(--gutter)] py-8 lg:py-10">
          {/* Mirrored QPay watermark */}
          <img
            src="/qpay-logo.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[520px] w-[520px] max-w-none -translate-x-1/2 -translate-y-1/2 scale-x-[-1] object-contain opacity-[0.12]"
            style={{
              filter: 'sepia(1) saturate(5) hue-rotate(125deg) brightness(0.85)',
            }}
          />

          {/* Page content stays above the watermark */}
          <div className="relative z-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
