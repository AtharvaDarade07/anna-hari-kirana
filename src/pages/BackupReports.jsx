import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Info,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useLang } from '../context/LangContext.jsx'
import {
  formatDisplayDateTime,
  getISTDayBounds,
  getTodayISTDateString,
} from '../lib/date.js'
import {
  downloadCustomersCSV,
  downloadFullJSONBackup,
  downloadTransactionsCSV,
} from '../lib/export.js'
import { formatINR } from '../lib/phone.js'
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

function summarizeTransactions(rows) {
  let creditPaise = 0
  let paymentPaise = 0
  for (const row of rows) {
    const amtPaise = toPaise(row.amount)
    if (row.type === 'credit') creditPaise += amtPaise
    else if (row.type === 'payment') paymentPaise += amtPaise
  }
  return {
    credit: fromPaise(creditPaise),
    payment: fromPaise(paymentPaise),
    net: fromPaise(creditPaise - paymentPaise),
    count: rows.length,
  }
}

/**
 * Fetch all rows from a Supabase query builder in pages of 1,000 so default
 * server limits never silently truncate reports or backups.
 */
async function fetchAllPaginated(buildPageQuery) {
  const allRows = []
  let from = 0

  while (true) {
    const to = from + PAGE_SIZE - 1
    const { data, error } = await buildPageQuery().range(from, to)
    if (error) throw error
    const batch = data ?? []
    allRows.push(...batch)
    if (batch.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return allRows
}

export default function BackupReports() {
  const { signOut } = useAuth()
  const { lang, setLang } = useLang()

  const initialTodayIST = useMemo(() => getTodayISTDateString(), [])
  const [activeTodayIST, setActiveTodayIST] = useState(initialTodayIST)
  const defaultMonthStart = `${initialTodayIST.slice(0, 7)}-01`

  // Today's activity state
  const [todayRows, setTodayRows] = useState([])
  const [todayLoading, setTodayLoading] = useState(true)
  const [todayError, setTodayError] = useState('')

  // Date range summary state
  const [fromDate, setFromDate] = useState(defaultMonthStart)
  const [toDate, setToDate] = useState(initialTodayIST)
  const [rangeRows, setRangeRows] = useState([])
  const [rangeLoading, setRangeLoading] = useState(true)
  const [rangeError, setRangeError] = useState('')

  // Backup action state
  const [activeBackup, setActiveBackup] = useState('') // 'customers' | 'transactions' | 'json' | ''
  const [backupMessage, setBackupMessage] = useState('')
  const [backupError, setBackupError] = useState('')

  const loadTodayActivity = useCallback(async () => {
    if (!supabase) {
      setTodayError('App is not configured. Missing Supabase environment variables.')
      setTodayLoading(false)
      return
    }

    const currentTodayIST = getTodayISTDateString()
    setActiveTodayIST(currentTodayIST)
    setTodayLoading(true)
    setTodayError('')
    try {
      const { startISO, endISO } = getISTDayBounds(currentTodayIST)
      const rows = await fetchAllPaginated(() =>
        supabase
          .from('transactions')
          .select('*, customers(name, phone)')
          .gte('occurred_at', startISO)
          .lte('occurred_at', endISO)
          .order('occurred_at', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
      )
      setTodayRows(rows)
    } catch (err) {
      console.error('[BackupReports] Failed to load today activity:', err)
      setTodayError(err?.message || 'Could not load today’s activity.')
    } finally {
      setTodayLoading(false)
    }
  }, [])

  const loadRangeSummary = useCallback(async (startStr, endStr) => {
    if (!supabase) {
      setRangeError('App is not configured. Missing Supabase environment variables.')
      setRangeLoading(false)
      return
    }
    if (!startStr || !endStr) {
      setRangeError('Select both From Date and To Date.')
      setRangeRows([])
      setRangeLoading(false)
      return
    }
    if (startStr > endStr) {
      setRangeError('From Date cannot be after To Date.')
      setRangeRows([])
      setRangeLoading(false)
      return
    }

    setRangeLoading(true)
    setRangeError('')
    try {
      const { startISO } = getISTDayBounds(startStr)
      const { endISO } = getISTDayBounds(endStr)
      const rows = await fetchAllPaginated(() =>
        supabase
          .from('transactions')
          .select('*, customers(name, phone)')
          .gte('occurred_at', startISO)
          .lte('occurred_at', endISO)
          .order('occurred_at', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
      )
      setRangeRows(rows)
    } catch (err) {
      console.error('[BackupReports] Failed to load date range:', err)
      setRangeError(err?.message || 'Could not load date range summary.')
    } finally {
      setRangeLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTodayActivity()
  }, [loadTodayActivity])

  useEffect(() => {
    loadRangeSummary(fromDate, toDate)
  }, [fromDate, toDate, loadRangeSummary])

  const todaySummary = useMemo(() => summarizeTransactions(todayRows), [todayRows])
  const rangeSummary = useMemo(() => summarizeTransactions(rangeRows), [rangeRows])

  const handleExportRangeCSV = () => {
    if (rangeRows.length === 0) return
    const filename = `anna-hari-kirana-transactions-${fromDate}-to-${toDate}.csv`
    downloadTransactionsCSV(rangeRows, filename)
  }

  const handleDownloadCustomersCSV = async () => {
    if (!supabase) {
      setBackupError('App is not configured. Missing Supabase environment variables.')
      return
    }
    setActiveBackup('customers')
    setBackupMessage('')
    setBackupError('')
    try {
      const customers = await fetchAllPaginated(() =>
        supabase
          .from('customer_balances')
          .select('*')
          .order('name', { ascending: true })
          .order('id', { ascending: true })
      )
      downloadCustomersCSV(customers)
      setBackupMessage(`Downloaded ${customers.length} customers as CSV.`)
    } catch (err) {
      console.error('[BackupReports] Customers CSV failed:', err)
      setBackupError(err?.message || 'Could not download customers CSV.')
    } finally {
      setActiveBackup('')
    }
  }

  const handleDownloadAllTransactionsCSV = async () => {
    if (!supabase) {
      setBackupError('App is not configured. Missing Supabase environment variables.')
      return
    }
    setActiveBackup('transactions')
    setBackupMessage('')
    setBackupError('')
    try {
      const transactions = await fetchAllPaginated(() =>
        supabase
          .from('transactions')
          .select('*, customers(name, phone)')
          .order('occurred_at', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
      )
      downloadTransactionsCSV(
        transactions,
        `anna-hari-kirana-all-transactions-${getTodayISTDateString()}.csv`
      )
      setBackupMessage(`Downloaded ${transactions.length} transactions as CSV.`)
    } catch (err) {
      console.error('[BackupReports] Transactions CSV failed:', err)
      setBackupError(err?.message || 'Could not download transactions CSV.')
    } finally {
      setActiveBackup('')
    }
  }

  const handleDownloadJSONBackup = async () => {
    if (!supabase) {
      setBackupError('App is not configured. Missing Supabase environment variables.')
      return
    }
    setActiveBackup('json')
    setBackupMessage('')
    setBackupError('')
    try {
      const [customers, transactions] = await Promise.all([
        fetchAllPaginated(() =>
          supabase
            .from('customer_balances')
            .select('*')
            .order('name', { ascending: true })
            .order('id', { ascending: true })
        ),
        fetchAllPaginated(() =>
          supabase
            .from('transactions')
            .select('*')
            .order('occurred_at', { ascending: true })
            .order('created_at', { ascending: true })
            .order('id', { ascending: true })
        ),
      ])
      downloadFullJSONBackup({ customers, transactions })
      setBackupMessage(
        `Downloaded full JSON backup (${customers.length} customers, ${transactions.length} transactions).`
      )
    } catch (err) {
      console.error('[BackupReports] JSON backup failed:', err)
      setBackupError(err?.message || 'Could not download full JSON backup.')
    } finally {
      setActiveBackup('')
    }
  }

  const isBackingUp = Boolean(activeBackup)

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link
              to="/"
              aria-label="Back to Dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              Reports &amp; Backup
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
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

            <button
              type="button"
              onClick={signOut}
              aria-label="Sign Out"
              title="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-3 pb-10 pt-4 sm:px-4">
        {/* 1. Today's Activity (IST) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Today&apos;s Activity (IST)
              </h2>
              <p className="text-xs text-slate-500">{activeTodayIST}</p>
            </div>
            <button
              type="button"
              onClick={loadTodayActivity}
              disabled={todayLoading}
              aria-label="Refresh today's activity"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${todayLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {todayError ? (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{todayError}</span>
            </div>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-orange-800">
                      Credit Given
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-xl font-bold tabular-nums text-orange-700">
                    {todayLoading ? '—' : formatINR(todaySummary.credit)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-emerald-800">
                      Payments Received
                    </span>
                    <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
                    {todayLoading ? '—' : formatINR(todaySummary.payment)}
                  </p>
                </div>
              </div>

              <div className="mt-3">
                {todayLoading ? (
                  <div className="space-y-2 py-2" aria-busy="true">
                    <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : todayRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
                    No transactions recorded today yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {todayRows.map((tx) => {
                      const isCredit = tx.type === 'credit'
                      const custName = tx.customers?.name ?? 'Unknown Customer'
                      const custPhone = tx.customers?.phone ?? ''
                      return (
                        <li key={tx.id}>
                          <Link
                            to={`/customer/${tx.customer_id}`}
                            className="flex items-center justify-between gap-2.5 px-3 py-3 transition-colors hover:bg-slate-50 active:bg-slate-100"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {custName}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {custPhone ? `+91 ${custPhone} · ` : ''}
                                {formatDisplayDateTime(tx.occurred_at)}
                              </p>
                              {tx.note && (
                                <p className="mt-0.5 truncate text-xs text-slate-600">
                                  {tx.note}
                                </p>
                              )}
                            </div>

                            <div className="shrink-0 text-right">
                              <p
                                className={`text-sm font-bold tabular-nums ${
                                  isCredit ? 'text-orange-600' : 'text-emerald-600'
                                }`}
                              >
                                {isCredit ? '+' : '−'} {formatINR(tx.amount)}
                              </p>
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                {isCredit ? 'Given' : tx.payment_mode || 'Received'}
                              </p>
                            </div>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        {/* 2. Date Range Summary */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Date Range Summary
            </h2>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label
                htmlFor="range-from"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                From Date (IST)
              </label>
              <input
                id="range-from"
                type="date"
                value={fromDate}
                max={toDate || activeTodayIST}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:px-3 sm:text-sm"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="range-to"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                To Date (IST)
              </label>
              <input
                id="range-to"
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:px-3 sm:text-sm"
              />
            </div>
          </div>

          {rangeError ? (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{rangeError}</span>
            </div>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    Credit Given
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-orange-600">
                    {rangeLoading ? '—' : formatINR(rangeSummary.credit)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    Payments Received
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-600">
                    {rangeLoading ? '—' : formatINR(rangeSummary.payment)}
                  </p>
                </div>

                <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-1">
                  <p className="text-[11px] font-medium text-slate-500">
                    Net Change
                  </p>
                  <p
                    className={`mt-0.5 text-lg font-bold tabular-nums ${
                      rangeSummary.net > 0
                        ? 'text-orange-700'
                        : rangeSummary.net < 0
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {rangeLoading
                      ? '—'
                      : `${rangeSummary.net > 0 ? '+' : rangeSummary.net < 0 ? '−' : ''}${formatINR(
                          Math.abs(rangeSummary.net)
                        )}`}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  {rangeLoading
                    ? 'Calculating…'
                    : `${rangeSummary.count} ${
                        rangeSummary.count === 1 ? 'transaction' : 'transactions'
                      } in selected range`}
                </p>
                <button
                  type="button"
                  onClick={handleExportRangeCSV}
                  disabled={rangeLoading || rangeSummary.count === 0}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export Range CSV
                </button>
              </div>
            </>
          )}
        </section>

        {/* 3. One-Click Full Backups */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            One-Click Full Backups
          </h2>

          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p>
              <strong>Reminder:</strong> Supabase Free does not run automatic daily
              backups. Downloading a weekly JSON or CSV copy keeps your Anna Hari
              Kirana khata safe.
            </p>
          </div>

          <div className="mt-3.5 space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadCustomersCSV}
              disabled={isBackingUp}
              className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 text-left text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <span>Download Customers CSV</span>
              </span>
              {activeBackup === 'customers' ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadAllTransactionsCSV}
              disabled={isBackingUp}
              className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 text-left text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-5 w-5 text-orange-600" aria-hidden="true" />
                <span>Download All Transactions CSV</span>
              </span>
              {activeBackup === 'transactions' ? (
                <Loader2 className="h-4 w-4 animate-spin text-orange-600" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadJSONBackup}
              disabled={isBackingUp}
              className="flex h-12 w-full items-center justify-between rounded-xl bg-emerald-600 px-4 text-left text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 active:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <span className="flex items-center gap-2.5">
                <FileJson className="h-5 w-5" aria-hidden="true" />
                <span>Download Full JSON Backup</span>
              </span>
              {activeBackup === 'json' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {backupMessage && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{backupMessage}</span>
            </div>
          )}

          {backupError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{backupError}</span>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
