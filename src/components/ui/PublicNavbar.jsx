import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { LogIn, Menu, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { storeInfo } from '../../data/storeInfo.js'
import BrandMark from './BrandMark.jsx'

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/check', label: 'Check Khata' },
  { to: '/about', label: 'About' },
]

export default function PublicNavbar() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to))

  return (
    <header className="no-print sticky top-0 z-40 border-b border-brand-900/10 bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="flex min-w-0 items-center gap-2.5 focus:outline-none"
        >
          <BrandMark className="h-9 w-9 shrink-0 drop-shadow-xs" />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight tracking-tight text-brand-950 sm:text-base">
              {storeInfo.name}
            </p>
            <p className="truncate font-devanagari text-[11px] leading-tight text-brand-700">
              {storeInfo.marathiName}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-brand-900/10 bg-white/70 p-1 shadow-2xs sm:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-700 hover:text-brand-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="public-nav-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-brand-900 shadow-xs"
                  />
                )}
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Desktop Login CTA + Mobile Hamburger */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/login"
            className={`hidden h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors sm:inline-flex ${
              isActive('/login')
                ? 'bg-saffron-600 text-white shadow-xs'
                : 'border border-brand-900/15 bg-white/90 text-brand-900 hover:bg-brand-900 hover:text-white'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Owner Login</span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-900/15 bg-white/80 text-brand-950 transition-colors hover:bg-white sm:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            key="mobile-nav"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-brand-900/10 bg-cream/95 backdrop-blur-md sm:hidden"
          >
            <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-3">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.to)
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={`flex h-11 items-center rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-brand-900 text-white shadow-xs'
                        : 'text-slate-800 hover:bg-brand-900/5'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className={`mt-1 flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                  isActive('/login')
                    ? 'bg-saffron-600 text-white'
                    : 'border border-brand-900/15 bg-white text-brand-900 hover:bg-brand-900 hover:text-white'
                }`}
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Owner Login</span>
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
