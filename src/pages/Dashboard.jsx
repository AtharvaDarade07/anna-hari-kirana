import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Database,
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

function toPaise(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100)
}

function fromPaise(paise) {
  const value = paise / 100
  return value === 0 ? 0 : value
}

const PAGE_SIZE = 1000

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

function formatDisplayPhone(rawPhone) {
  const digits = normalizeIndianPhone(rawPhone)
  if (digits.length !== 10) return rawPhone ?? ''
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 h-24 animate-pulse rounded-2xl border border-slate-200 bg-white sm:col-span-1" />
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
      <div className="h-11 animate-pulse rounded-xl bg-slate-200/70" />
      <div className="space-y-2.5">
        {[1, 2, 3, 4].map((key) => (
          <div
            key={key}
            className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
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

      const [customersRes, todayTxs] = await Promise.all([
        supabase.from('customer_balances').select('*'),
        fetchTodayTransactions(startISO, endISO),
      ])

      if (customersRes.error) throw customersRes.error

      setCustomers(customersRes.data ?? [])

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
      // Default: highest pending balance first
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
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-base font-bold text-white">
              ₹
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-tight text-slate-900 sm:text-base">
                Anna Hari Kirana
              </h1>
              <p className="truncate text-[11px] font-medium leading-tight text-emerald-700">
                अण्णा हरी किराणा
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* MR / EN WhatsApp language toggle pill */}
            <div
              className="flex h-9 items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
              role="group"
              aria-label="WhatsApp message language"
            >
              <button
                type="button"
                onClick={() => setLang('mr')}
                aria-pressed={lang === 'mr'}
                className={`flex h-full items-center rounded-full px-2.5 transition-colors ${
                  lang === 'mr'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                MR
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`flex h-full items-center rounded-full px-2.5 transition-colors ${
                  lang === 'en'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              to="/backup"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
              aria-label="Reports & Backup"
              title="Reports & Backup"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={signOut}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700"
              aria-label="Sign Out"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-3 pb-24 pt-3 sm:px-4 sm:pt-4">
        {loading ? (
          <DashboardSkeleton />
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-red-500" aria-hidden="true" />
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              Could not load dashboard
            </h2>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Stat Cards */}
            <section
              aria-label="Udhaari summary"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"
            >
              <div className="col-span-2 rounded-2xl border border-orange-200 bg-orange-50/70 p-3.5 sm:col-span-1">
                <p className="text-xs font-medium text-orange-800">Total Pending</p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-orange-700">
                  {formatINR(totalPending)}
                </p>
                {totalAdvance > 0 ? (
                  <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                    Advance held: {formatINR(totalAdvance)}
                  </p>
                ) : (
                  <p className="mt-0.5 text-[11px] text-orange-700/80">
                    {activeCount} active {activeCount === 1 ? 'customer' : 'customers'}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-medium text-slate-600">Given Today</p>
                  <ArrowUpRight className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                </div>
                <p className="mt-1 text-xl font-bold tracking-tight text-orange-600 sm:text-2xl">
                  {formatINR(todayStats.given)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">IST Credit</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-medium text-slate-600">Received Today</p>
                  <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                </div>
                <p className="mt-1 text-xl font-bold tracking-tight text-emerald-600 sm:text-2xl">
                  {formatINR(todayStats.received)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">IST Payment</p>
              </div>
            </section>

            {/* Search & Sort Controls */}
            <section className="space-y-2.5">
              <div className="relative flex h-11 items-center rounded-xl border border-slate-300 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
                <Search className="ml-3 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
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
                    className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Active / Archived Tabs */}
                <div
                  className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
                  role="tablist"
                  aria-label="Customer status filter"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'active'}
                    onClick={() => setTab('active')}
                    className={`h-9 rounded-lg px-3 transition-colors ${
                      tab === 'active'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Active ({activeCount})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'archived'}
                    onClick={() => setTab('archived')}
                    className={`h-9 rounded-lg px-3 transition-colors ${
                      tab === 'archived'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Archived ({archivedCount})
                  </button>
                </div>

                {/* Sort Select */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort customers"
                  className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  <option value="balance">Highest Balance</option>
                  <option value="recent">Recent Activity</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>
            </section>

            {/* Customer List */}
            {visibleCustomers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                <Users className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                <h2 className="mt-2.5 text-sm font-semibold text-slate-900">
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
                      ? 'Customers you archive will appear here safely with full history.'
                      : 'Tap "+ Customer" below to add your first customer khata.'}
                </p>
                {!searchQuery.trim() && tab === 'active' && (
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Customer
                  </button>
                )}
              </div>
            ) : (
              <ul className="space-y-2.5">
                {visibleCustomers.map((customer) => {
                  const bal = fromPaise(toPaise(customer.current_balance))
                  const isPending = bal > 0
                  const isAdvance = bal < 0

                  const callUrl = buildCallUrl(customer.phone)
                  const waMessage = buildNotificationMessage({
                    kind: 'reminder',
                    name: customer.name,
                    totalBalance: bal,
                    lang,
                  })
                  const waUrl = buildWhatsAppUrl(customer.phone, waMessage)

                  return (
                    <li
                      key={customer.id}
                      className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs transition-colors hover:border-slate-300"
                    >
                      <Link
                        to={`/customer/${customer.id}`}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2.5 py-0.5 focus:outline-none"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[15px] font-semibold leading-snug text-slate-900">
                            {customer.name}
                          </h3>
                          <p className="truncate text-xs text-slate-500">
                            {formatDisplayPhone(customer.phone)}
                            {customer.note ? ` · ${customer.note}` : ''}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`text-[15px] font-bold tabular-nums leading-snug ${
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
                            className={`text-[10px] font-semibold uppercase tracking-wide ${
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

                      {/* Direct Call & WhatsApp icon buttons (44px tap targets) */}
                      <div className="flex shrink-0 items-center gap-1 border-l border-slate-100 pl-2">
                        {callUrl && (
                          <a
                            href={callUrl}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Call ${customer.name}`}
                            title={`Call ${customer.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200"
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
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 active:bg-emerald-200"
                          >
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </main>

      {/* Floating Add Customer Button */}
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-12 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-900/20 transition-colors hover:bg-emerald-700 active:bg-emerald-800"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        <span>Customer</span>
      </button>

      <AddCustomerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleCustomerSaved}
        existingCustomers={customers}
      />
    </div>
  )
}
