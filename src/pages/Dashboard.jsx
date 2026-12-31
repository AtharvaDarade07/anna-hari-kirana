import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  FileBarChart2,
  Info,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import AddCustomerModal from '../components/AddCustomerModal.jsx'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import AnimatedNumber from '../components/ui/AnimatedNumber.jsx'
import BrandMark from '../components/ui/BrandMark.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLang } from '../context/LangContext.jsx'
import { getISTDayBounds, getTodayISTDateString } from '../lib/date.js'
import {
  buildCallUrl,
  buildNotificationMessage,
  buildWhatsAppUrl,
  formatINR,
  normalizeIndianPhone,
} from '../lib/phone.js'
import { supabase } from '../lib/supabase.js'

const PAGE_SIZE = 1000

function toPaise(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100)
}

function fromPaise(paise) {
  const value = paise / 100
  return value === 0 ? 0 : value
}

function formatDisplayPhone(rawPhone) {
  const digits = normalizeIndianPhone(rawPhone)
  if (digits.length !== 10) return rawPhone ?? ''
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}

function getInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'C'
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 1).join('').toUpperCase()
  return (
    Array.from(parts[0]).slice(0, 1).join('') +
    Array.from(parts[parts.length - 1]).slice(0, 1).join('')
  ).toUpperCase()
}

async function fetchTodayTransactions(startISO, endISO) {
  const rows = []
  let from = 0
  while (true) {
    const { data, error } = await supabase
      .from('transactions')
      .select('type, amount')
      .gte('occurred_at', startISO)
      .lte('occurred_at', endISO)
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const batch = data ?? []
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return rows
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="ahk-shimmer col-span-2 h-28 rounded-3xl sm:col-span-1" />
        <div className="ahk-shimmer h-28 rounded-3xl" />
        <div className="ahk-shimmer h-28 rounded-3xl" />
      </div>
      <div className="ahk-shimmer h-12 rounded-2xl" />
      <div className="space-y-2.5">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className="ahk-shimmer h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { signOut } = useAuth()
  const { lang, setLang } = useLang()

  const [customers, setCustomers] = useState([])
  const [todayStats, setTodayStats] = useState({ given: 0, received: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('balance')
  const [tab, setTab] = useState('active')
  const [modalOpen, setModalOpen] = useState(false)

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!supabase) {
      setError('App is not configured. Missing Supabase environment variables.')
      setLoading(false)
      return
    }

    if (!silent) setLoading(true)
    setError('')

    try {
      const todayIST = getTodayISTDateString()
      const { startISO, endISO } = getISTDayBounds(todayIST)

      const [customersRes, todayTxs, tokensRes] = await Promise.all([
        supabase.from('customer_balances').select('*'),
        fetchTodayTransactions(startISO, endISO),
        // Non-fatal read so WhatsApp links include share_token & access_code when columns exist
        supabase.from('customers').select('id, share_token, access_code'),
      ])

      if (customersRes.error) throw customersRes.error

      const tokenMap = new Map()
      if (!tokensRes.error && Array.isArray(tokensRes.data)) {
        for (const row of tokensRes.data) {
          tokenMap.set(row.id, row)
        }
      }

      const merged = (customersRes.data ?? []).map((c) => {
        const extra = tokenMap.get(c.id)
        return extra
          ? {
              ...c,
              share_token: c.share_token ?? extra.share_token,
              access_code: c.access_code ?? extra.access_code,
            }
          : c
      })
      setCustomers(merged)

      let givenPaise = 0
      let receivedPaise = 0
      for (const tx of todayTxs) {
        const amtPaise = toPaise(tx.amount)
        if (tx.type === 'credit') givenPaise += amtPaise
        else if (tx.type === 'payment') receivedPaise += amtPaise
      }
      setTodayStats({
        given: fromPaise(givenPaise),
        received: fromPaise(receivedPaise),
      })
    } catch (err) {
      console.error('[Dashboard] Failed to load data:', err)
      setError(err?.message || 'Could not load khata data. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const { activeCount, archivedCount, totalPending, totalAdvance } = useMemo(() => {
    let active = 0
    let archived = 0
    let pendingPaise = 0
    let advancePaise = 0

    for (const c of customers) {
      if (c.is_archived) {
        archived += 1
        continue
      }
      active += 1
      const balPaise = toPaise(c.current_balance)
      if (balPaise > 0) pendingPaise += balPaise
      else if (balPaise < 0) advancePaise += Math.abs(balPaise)
    }

    return {
      activeCount: active,
      archivedCount: archived,
      totalPending: fromPaise(pendingPaise),
      totalAdvance: fromPaise(advancePaise),
    }
  }, [customers])

  const visibleCustomers = useMemo(() => {
    const showArchived = tab === 'archived'
    const rawQuery = searchQuery.trim().toLowerCase()
    const digitQuery = searchQuery.replace(/\D/g, '')

    const filtered = customers.filter((c) => {
      if (Boolean(c.is_archived) !== showArchived) return false
      if (!rawQuery) return true

      const nameMatch = (c.name ?? '').toLowerCase().includes(rawQuery)
      const noteMatch = (c.note ?? '').toLowerCase().includes(rawQuery)
      const phoneMatch =
        (c.phone ?? '').includes(rawQuery) ||
        (digitQuery.length > 0 && normalizeIndianPhone(c.phone).includes(digitQuery))

      return nameMatch || noteMatch || phoneMatch
    })

    return filtered.sort((a, b) => {
      if (sortBy === 'name') {
        return (a.name ?? '').localeCompare(b.name ?? '', 'en-IN', { sensitivity: 'base' })
      }
      if (sortBy === 'recent') {
        const aTime = new Date(a.last_transaction_at || a.created_at || 0).getTime()
        const bTime = new Date(b.last_transaction_at || b.created_at || 0).getTime()
        if (bTime !== aTime) return bTime - aTime
        return (a.name ?? '').localeCompare(b.name ?? '', 'en-IN', { sensitivity: 'base' })
      }
      const diff = toPaise(b.current_balance) - toPaise(a.current_balance)
      if (diff !== 0) return diff
      return (a.name ?? '').localeCompare(b.name ?? '', 'en-IN', { sensitivity: 'base' })
    })
  }, [customers, tab, searchQuery, sortBy])

  const handleCustomerSaved = async () => {
    setTab('active')
    await loadDashboard({ silent: true })
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />

      {/* Sleek Sticky Glass Header */}
      <header className="sticky top-0 z-20 border-b border-brand-900/10 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-3xl items-center justify-between gap-2 px-3 sm:px-4">
          <Link
            to="/owner"
            className="flex min-w-0 items-center gap-2 focus:outline-none"
          >
            <BrandMark className="h-9 w-9 shrink-0 drop-shadow-xs" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold leading-tight tracking-tight text-brand-950 sm:text-base">
                Anna Hari Kirana
              </h1>
              <p className="truncate font-devanagari text-[11px] leading-tight text-brand-700">
                अण्णा हरी किराणा
              </p>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Quick pill: About */}
            <Link
              to="/about"
              aria-label="About Store"
              title="About Store"
              className="flex h-9 items-center gap-1 rounded-full border border-brand-900/15 bg-white/85 px-2.5 text-xs font-semibold text-brand-900 transition-colors hover:bg-white sm:px-3"
            >
              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">About</span>
            </Link>

            {/* Quick pill: Reports (PDF/CSV) */}
            <Link
              to="/owner/reports"
              aria-label="Reports & Export"
              title="Reports (PDF/CSV)"
              className="flex h-9 items-center gap-1 rounded-full border border-brand-900/15 bg-white/85 px-2.5 text-xs font-semibold text-brand-900 transition-colors hover:bg-white sm:px-3"
            >
              <FileBarChart2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="hidden sm:inline">Reports</span>
            </Link>

            {/* Animated layoutId MR / EN Toggle */}
            <div
              className="flex h-9 items-center rounded-full border border-brand-900/15 bg-white/80 p-0.5 text-[11px] font-bold"
              role="group"
              aria-label="WhatsApp message language"
            >
              {['mr', 'en'].map((code) => {
                const active = lang === code
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    aria-pressed={active}
                    className={`relative flex h-full items-center rounded-full px-2.5 uppercase transition-colors ${
                      active ? 'text-white' : 'text-slate-600 hover:text-brand-950'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dashboard-lang-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute inset-0 -z-10 rounded-full bg-brand-900 shadow-xs"
                      />
                    )}
                    {code}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={signOut}
              aria-label="Sign Out"
              title="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-900/15 bg-white/85 text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <PageTransition>
        <main className="mx-auto max-w-3xl px-3 pb-36 pt-4 sm:px-4">
          {loading ? (
            <DashboardSkeleton />
          ) : error ? (
            <div className="rounded-3xl border border-red-200 bg-white/95 p-6 text-center shadow-sm">
              <AlertCircle className="mx-auto h-8 w-8 text-red-500" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold text-slate-900">
                Could not load dashboard
              </h2>
              <p className="mt-1 text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={() => loadDashboard()}
                className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-brand-900 px-5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Summary Hero Cards */}
              <section
                aria-label="Udhaari summary"
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"
              >
                <motion.div
                  whileHover={{ y: -2 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className="relative col-span-2 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-4 text-white shadow-lg shadow-brand-950/15 sm:col-span-1"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-saffron-500/20 blur-xl"
                  />
                  <p className="relative text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                    Total Pending
                  </p>
                  <p className="relative mt-1 text-3xl font-extrabold tracking-tight">
                    <AnimatedNumber value={totalPending} />
                  </p>
                  {totalAdvance > 0 ? (
                    <span className="relative mt-1.5 inline-flex items-center rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                      Advance: {formatINR(totalAdvance)}
                    </span>
                  ) : (
                    <p className="relative mt-1 text-[11px] text-emerald-100/80">
                      {activeCount} active {activeCount === 1 ? 'customer' : 'customers'}
                    </p>
                  )}
                </motion.div>

                <motion.div
                  whileHover={{ y: -2 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className="rounded-3xl border border-saffron-500/30 bg-white/90 p-4 shadow-xs backdrop-blur-sm"
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-orange-800">Given Today</p>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-100 text-orange-600">
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-orange-600">
                    <AnimatedNumber value={todayStats.given} />
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">IST Credit</p>
                </motion.div>

                <motion.div
                  whileHover={{ y: -2 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className="rounded-3xl border border-emerald-200 bg-white/90 p-4 shadow-xs backdrop-blur-sm"
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-emerald-800">
                      Received Today
                    </p>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-emerald-700">
                    <AnimatedNumber value={todayStats.received} />
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">IST Payment</p>
                </motion.div>
              </section>

              {/* Search & Controls */}
              <section className="space-y-2.5">
                <div className="relative flex h-12 items-center rounded-2xl border border-brand-900/15 bg-white/90 shadow-2xs backdrop-blur-sm transition-all focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/15">
                  <Search className="ml-3.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, or area…"
                    aria-label="Search customers"
                    className="h-full w-full bg-transparent px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Sliding Active / Archived Tabs */}
                  <div
                    className="flex rounded-full border border-brand-900/10 bg-white/80 p-1 text-xs font-bold shadow-2xs"
                    role="tablist"
                    aria-label="Customer status filter"
                  >
                    {[
                      { id: 'active', label: `Active (${activeCount})` },
                      { id: 'archived', label: `Archived (${archivedCount})` },
                    ].map((item) => {
                      const active = tab === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setTab(item.id)}
                          className={`relative h-9 rounded-full px-3.5 transition-colors ${
                            active ? 'text-white' : 'text-slate-600 hover:text-brand-950'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="dashboard-tab-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 -z-10 rounded-full bg-brand-900 shadow-xs"
                            />
                          )}
                          {item.label}
                        </button>
                      )
                    })}
                  </div>

                  {/* Sort Select */}
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort customers"
                    className="h-10 rounded-full border border-brand-900/15 bg-white/90 px-3.5 text-xs font-semibold text-slate-700 shadow-2xs focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
                  >
                    <option value="balance">Highest Balance</option>
                    <option value="recent">Recent Activity</option>
                    <option value="name">Name (A–Z)</option>
                  </select>
                </div>
              </section>

              {/* Customer List */}
              {visibleCustomers.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-brand-900/20 bg-white/80 px-5 py-12 text-center backdrop-blur-sm">
                  <Users className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
                  <h2 className="mt-2.5 text-sm font-bold text-brand-950">
                    {searchQuery.trim()
                      ? 'No matching customers'
                      : tab === 'archived'
                        ? 'No archived customers'
                        : 'No customers yet'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {searchQuery.trim()
                      ? 'Try a different name, mobile number, or area note.'
                      : tab === 'archived'
                        ? 'Customers you archive stay safe here with full history.'
                        : 'Tap "+ Customer" below to add your first customer khata.'}
                  </p>
                  {!searchQuery.trim() && tab === 'active' && (
                    <button
                      type="button"
                      onClick={() => setModalOpen(true)}
                      className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-full bg-brand-900 px-5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add Customer
                    </button>
                  )}
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {visibleCustomers.map((customer, idx) => {
                    const bal = fromPaise(toPaise(customer.current_balance))
                    const isPending = bal > 0
                    const isAdvance = bal < 0

                    const callUrl = buildCallUrl(customer.phone)
                    const waMessage = buildNotificationMessage({
                      kind: 'reminder',
                      name: customer.name,
                      totalBalance: bal,
                      lang,
                      shareToken: customer.share_token,
                      accessCode: customer.access_code,
                    })
                    const waUrl = buildWhatsAppUrl(customer.phone, waMessage)

                    return (
                      <motion.li
                        key={customer.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: Math.min(idx * 0.025, 0.25) }}
                        className="flex items-center gap-2 rounded-2xl border border-brand-900/10 bg-white/90 p-3 shadow-2xs backdrop-blur-sm transition-all hover:border-brand-700/30 hover:shadow-md hover:shadow-brand-950/5"
                      >
                        <Link
                          to={`/owner/customer/${customer.id}`}
                          className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5 focus:outline-none"
                        >
                          {/* Initial Avatar */}
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tracking-wide ${
                              isPending
                                ? 'bg-gradient-to-br from-brand-900 to-brand-700 text-white'
                                : isAdvance
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                            aria-hidden="true"
                          >
                            {getInitials(customer.name)}
                          </span>

                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-[15px] font-bold leading-snug text-brand-950">
                              {customer.name}
                            </h3>
                            <p className="truncate text-[11px] text-slate-500">
                              {formatDisplayPhone(customer.phone)}
                              {customer.note ? ` · ${customer.note}` : ''}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <p
                              className={`text-[15px] font-extrabold tabular-nums leading-snug ${
                                isPending
                                  ? 'text-orange-600'
                                  : isAdvance
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {formatINR(isAdvance ? Math.abs(bal) : bal)}
                            </p>
                            <p
                              className={`text-[10px] font-bold uppercase tracking-wide ${
                                isPending
                                  ? 'text-orange-600/80'
                                  : isAdvance
                                    ? 'text-emerald-600'
                                    : 'text-slate-400'
                              }`}
                            >
                              {isPending ? 'Due' : isAdvance ? 'Advance' : 'Settled'}
                            </p>
                          </div>
                        </Link>

                        {/* Call & WhatsApp (44px vertical tap target) */}
                        <div className="flex shrink-0 items-center gap-1 border-l border-slate-100 pl-2">
                          {callUrl && (
                            <a
                              href={callUrl}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Call ${customer.name}`}
                              title={`Call ${customer.name}`}
                              className="flex h-11 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200 sm:w-11"
                            >
                              <Phone className="h-4 w-4" aria-hidden="true" />
                            </a>
                          )}
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`WhatsApp reminder to ${customer.name}`}
                              title={`WhatsApp (${lang.toUpperCase()})`}
                              className="flex h-11 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 active:bg-emerald-200 sm:w-11"
                            >
                              <MessageCircle className="h-4 w-4" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </motion.li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
        </main>
      </PageTransition>

      {/* Raised Floating Add Customer Button (clears bottom-right hosting badges) */}
      <motion.button
        type="button"
        onClick={() => setModalOpen(true)}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className="fixed bottom-20 right-4 z-30 flex h-13 items-center gap-2 rounded-full bg-gradient-to-r from-brand-900 to-brand-700 px-5 text-sm font-bold text-white shadow-xl shadow-brand-950/25 ring-2 ring-white/80 transition-colors hover:from-brand-950 hover:to-brand-900"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        <span>Customer</span>
      </motion.button>

      <AddCustomerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleCustomerSaved}
        existingCustomers={customers}
      />
    </div>
  )
}
