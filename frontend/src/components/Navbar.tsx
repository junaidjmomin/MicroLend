'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAccount, useConnect, useDisconnect } from 'wagmi'
import { useState, useSyncExternalStore } from 'react'
import { Menu, X, Wallet } from 'lucide-react'

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/borrow', label: 'Borrow' },
  { href: '/lend', label: 'Lend' },
]

const subscribeToHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false
const scrollSnapshot = () => window.scrollY > 20
const subscribeToScroll = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true })
  return () => window.removeEventListener('scroll', onChange)
}

export function Navbar() {
  const pathname = usePathname()
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  const scrolled = useSyncExternalStore(subscribeToScroll, scrollSnapshot, serverSnapshot)
  const [mobileOpen, setMobileOpen] = useState(false)
  const mounted = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot)

  const handleConnect = () => {
    const connector = connectors[0]
    if (connector) {
      connect({ connector })
    }
  }

  const truncateAddress = (addr: string) =>
    `${addr.slice(0, 6)}...${addr.slice(-4)}`

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-sm shadow-md border-b-2 border-[var(--color-dark)]'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <span
              className="text-2xl text-[var(--color-primary-brand)]"
              style={{ fontFamily: "var(--font-logo)" }}
            >
              MicroLend
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[var(--color-dark)] text-white'
                      : scrolled
                        ? 'text-[var(--color-dark)] hover:bg-[var(--color-dark)]/10'
                        : 'text-[var(--color-dark)] hover:bg-white/20'
                  }`}
                  style={{ fontFamily: "var(--font-body)" }}
                >
                  {link.label}
                </Link>
              )
            })}
          </div>

          {/* Wallet + Mobile menu */}
          <div className="flex items-center gap-3">
            {/* Always render "Connect Wallet" until client has mounted — avoids hydration mismatch */}
            {mounted && isConnected && address ? (
              <button
                onClick={() => disconnect()}
                className="btn-retro btn-retro-primary !py-2 !px-4 !text-sm"
              >
                <Wallet className="w-4 h-4" />
                {truncateAddress(address)}
              </button>
            ) : (
              <button
                onClick={mounted ? handleConnect : undefined}
                className="btn-retro btn-retro-primary !py-2 !px-4 !text-sm"
              >
                <Wallet className="w-4 h-4" />
                Connect Wallet
              </button>
            )}

            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? (
                <X className="w-6 h-6 text-[var(--color-dark)]" />
              ) : (
                <Menu className="w-6 h-6 text-[var(--color-dark)]" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileOpen && (
          <div className="md:hidden pb-4 space-y-1">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[var(--color-dark)] text-white'
                      : 'text-[var(--color-dark)] hover:bg-[var(--color-dark)]/10'
                  }`}
                >
                  {link.label}
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </nav>
  )
}
