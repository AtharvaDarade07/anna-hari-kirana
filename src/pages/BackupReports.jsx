import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import PrintableStatement, { ExportButtons } from '../components/PrintableStatement.jsx'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import AnimatedNumber from '../components/ui/AnimatedNumber.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLang } from '../context/LangContext.jsx'
import {
  formatDisplayDate,
  formatDisplayDateTime,
  getISTDayBounds,
  getTodayISTDateString,
} from '../lib/date.js'
import {
  downloadCustomersCSV,
  downloadTransactionsCSV,
  sanitizeFileName,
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

  const [todayRows, setTodayRows] = useState([])
  const [todayLoading, setTodayLoading] = useState(true)
  const [todayError, setTodayError] = useState('')

  const [fromDate, setFromDate] = useState(defaultMonthStart)
  const [toDate, setToDate] = useState(initialTodayIST)
  const [rangeRows, setRangeRows] = useState([])
  const [rangeLoading, setRangeLoading] = useState(true)
  const [rangeError, setRangeError] = useState('')

  const [activeExport, setActiveExport] = useState('') // 'customers' | 'transactions' | 'pdf' | 'range-pdf' | ''
  const [exportMessage, setExportMessage] = useState('')
  const [exportError, setExportError] = useState('')
  const [pdfPayload, setPdfPayload] = useState({
    customers: [],
    transactions: [],
    totalPending: 0,
    dateRangeLabel: '',
  })
  const reportPrintRef = useRef(null)

  const triggerReportPrint = useReactToPrint({
    contentRef: reportPrintRef,
    documentTitle: sanitizeFileName(
      `Anna-Hari-Kirana-Report-${fromDate}-to-${toDate}`,
      'Anna-Hari-Kirana-Report'
    ),
    onAfterPrint: () => setActiveExport(''),
    onPrintError: () => setActiveExport(''),
  })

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

  const computeTotalPending = (customers) => {
    let pendingPaise = 0
    for (const c of customers) {
      if (!c.is_archived) {
        const balPaise = toPaise(c.current_balance)
        if (balPaise > 0) pendingPaise += balPaise
      }
    }
    return fromPaise(pendingPaise)
  }

  const handleExportRangeCSV = () => {
    if (rangeRows.length === 0) return
    const filename = `anna-hari-kirana-transactions-${fromDate}-to-${toDate}.csv`
    downloadTransactionsCSV(rangeRows, filename)
  }

  const handleExportRangePDF = async () => {
    if (rangeRows.length === 0 || !supabase) return
    setActiveExport('range-pdf')
    setExportMessage('')
    setExportError('')
    try {
      const customers = await fetchAllPaginated(() =>
        supabase
          .from('customer_balances')
          .select('*')
          .order('name', { ascending: true })
          .order('id', { ascending: true })
      )
      setPdfPayload({
        customers: [],
        transactions: rangeRows,
        totalPending: computeTotalPending(customers),
        dateRangeLabel: `${fromDate} – ${toDate}`,
      })
      setTimeout(() => {
        triggerReportPrint()
        setTimeout(() => setActiveExport(''), 1200)
      }, 60)
    } catch (err) {
      console.error('[BackupReports] Range PDF failed:', err)
      setExportError(err?.message || 'Could not prepare range PDF report.')
      setActiveExport('')
    }
  }

  const handleDownloadCustomersCSV = async () => {
    if (!supabase) {
      setExportError('App is not configured. Missing Supabase environment variables.')
      return
    }
    setActiveExport('customers')
    setExportMessage('')
    setExportError('')
    try {
      const customers = await fetchAllPaginated(() =>
        supabase
          .from('customer_balances')
          .select('*')
          .order('name', { ascending: true })
          .order('id', { ascending: true })
      )
      downloadCustomersCSV(customers)
      setExportMessage(`Downloaded ${customers.length} customers as CSV.`)
    } catch (err) {
      console.error('[BackupReports] Customers CSV failed:', err)
      setExportError(err?.message || 'Could not download customers CSV.')
    } finally {
      setActiveExport('')
    }
  }

  const handleDownloadAllTransactionsCSV = async () => {
    if (!supabase) {
      setExportError('App is not configured. Missing Supabase environment variables.')
      return
    }
    setActiveExport('transactions')
    setExportMessage('')
    setExportError('')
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
      setExportMessage(`Downloaded ${transactions.length} transactions as CSV.`)
    } catch (err) {
      console.error('[BackupReports] Transactions CSV failed:', err)
      setExportError(err?.message || 'Could not download transactions CSV.')
    } finally {
      setActiveExport('')
    }
  }

  const handleDownloadFullReportPDF = async () => {
    if (!supabase) {
      setExportError('App is not configured. Missing Supabase environment variables.')
      return
    }
    setActiveExport('pdf')
    setExportMessage('')
    setExportError('')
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
            .select('*, customers(name, phone)')
            .order('occurred_at', { ascending: true })
            .order('created_at', { ascending: true })
            .order('id', { ascending: true })
        ),
      ])

      const firstDate = transactions[0]?.occurred_at
        ? formatDisplayDate(transactions[0].occurred_at)
        : formatDisplayDate(new Date().toISOString())
      const lastDate = transactions[transactions.length - 1]?.occurred_at
        ? formatDisplayDate(transactions[transactions.length - 1].occurred_at)
        : formatDisplayDate(new Date().toISOString())

      setPdfPayload({
        customers,
        transactions,
        totalPending: computeTotalPending(customers),
        dateRangeLabel:
          transactions.length > 0 ? `${firstDate} – ${lastDate}` : `As of ${lastDate}`,
      })

      setTimeout(() => {
        triggerReportPrint()
        setExportMessage(
          `Prepared A4 PDF report (${customers.length} customers, ${transactions.length} transactions).`
        )
        setTimeout(() => setActiveExport(''), 1200)
      }, 60)
    } catch (err) {
      console.error('[BackupReports] Report PDF failed:', err)
      setExportError(err?.message || 'Could not prepare PDF report.')
      setActiveExport('')
    }
  }

  const isExporting = Boolean(activeExport)

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />

      {/* Glass Header */}
      <header className="sticky top-0 z-20 border-b border-brand-900/10 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-3xl items-center justify-between gap-2 px-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link
              to="/owner"
              aria-label="Back to Dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-brand-950 transition-colors hover:bg-brand-900/5"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <h1 className="truncate text-sm font-extrabold text-brand-950 sm:text-base">
              Reports &amp; Export
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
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
                        layoutId="reports-lang-pill"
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
        <main className="mx-auto max-w-3xl space-y-5 px-3 pb-16 pt-4 sm:px-4">
          {/* 1. Today's Activity (IST) */}
          <section className="rounded-3xl border border-brand-900/10 bg-white/85 p-4 shadow-sm backdrop-blur-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-brand-950">
                  Today&apos;s Activity (IST)
                </h2>
                <p className="text-xs text-slate-500">{activeTodayIST}</p>
              </div>
              <button
                type="button"
                onClick={loadTodayActivity}
                disabled={todayLoading}
                aria-label="Refresh today's activity"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-900/15 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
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
                  <div className="rounded-2xl border border-saffron-500/30 bg-orange-50/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-orange-800">
                        Credit Given
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                    </div>
                    <p className="mt-1 text-2xl font-extrabold text-orange-700">
                      {todayLoading ? '—' : <AnimatedNumber value={todaySummary.credit} />}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-emerald-800">
                        Payments Received
                      </span>
                      <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    </div>
                    <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                      {todayLoading ? '—' : <AnimatedNumber value={todaySummary.payment} />}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  {todayLoading ? (
                    <div className="space-y-2 py-2" aria-busy="true">
                      <div className="ahk-shimmer h-14 rounded-2xl" />
                      <div className="ahk-shimmer h-14 rounded-2xl" />
                    </div>
                  ) : todayRows.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-slate-300 bg-cream/60 py-6 text-center text-xs text-slate-500">
                      No transactions recorded today yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      {todayRows.map((tx, idx) => {
                        const isCredit = tx.type === 'credit'
                        const custName = tx.customers?.name ?? 'Unknown Customer'
                        const custPhone = tx.customers?.phone ?? ''
                        return (
                          <motion.li
                            key={tx.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.25) }}
                          >
                            <Link
                              to={`/owner/customer/${tx.customer_id}`}
                              className="flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors hover:bg-cream active:bg-slate-100"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-brand-950">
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
                                  className={`text-sm font-extrabold tabular-nums ${
                                    isCredit ? 'text-orange-600' : 'text-emerald-600'
                                  }`}
                                >
                                  {isCredit ? '+' : '−'} {formatINR(tx.amount)}
                                </p>
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                                  {isCredit ? 'Given' : tx.payment_mode || 'Received'}
                                </p>
                              </div>
                            </Link>
                          </motion.li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>

          {/* 2. Date Range Summary */}
          <section className="rounded-3xl border border-brand-900/10 bg-white/85 p-4 shadow-sm backdrop-blur-sm sm:p-5">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-brand-700" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-brand-950">
                Date Range Summary
              </h2>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label
                  htmlFor="range-from"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  From Date (IST)
                </label>
                <input
                  id="range-from"
                  type="date"
                  value={fromDate}
                  max={toDate || activeTodayIST}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] text-slate-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 sm:px-3 sm:text-sm"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="range-to"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  To Date (IST)
                </label>
                <input
                  id="range-to"
                  type="date"
                  value={toDate}
                  min={fromDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] text-slate-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 sm:px-3 sm:text-sm"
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
                  <div className="rounded-2xl border border-slate-200 bg-cream p-3">
                    <p className="text-[11px] font-medium text-slate-500">Credit Given</p>
                    <p className="mt-0.5 text-lg font-extrabold text-orange-600">
                      {rangeLoading ? '—' : <AnimatedNumber value={rangeSummary.credit} />}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-cream p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Payments Received
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
                      {rangeLoading ? '—' : <AnimatedNumber value={rangeSummary.payment} />}
                    </p>
                  </div>

                  <div className="col-span-2 rounded-2xl border border-slate-200 bg-cream p-3 sm:col-span-1">
                    <p className="text-[11px] font-medium text-slate-500">Net Change</p>
                    <p
                      className={`mt-0.5 text-lg font-extrabold ${
                        rangeSummary.net > 0
                          ? 'text-orange-700'
                          : rangeSummary.net < 0
                            ? 'text-emerald-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {rangeLoading ? (
                        '—'
                      ) : (
                        <AnimatedNumber
                          value={Math.abs(rangeSummary.net)}
                          prefix={
                            rangeSummary.net > 0
                              ? '+'
                              : rangeSummary.net < 0
                                ? '−'
                                : ''
                          }
                        />
                      )}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-slate-500">
                    {rangeLoading
                      ? 'Calculating…'
                      : `${rangeSummary.count} ${
                          rangeSummary.count === 1 ? 'transaction' : 'transactions'
                        } in range`}
                  </p>
                  <ExportButtons
                    onPDF={handleExportRangePDF}
                    onCSV={handleExportRangeCSV}
                    pdfLoading={activeExport === 'range-pdf'}
                    disabled={rangeLoading || rangeSummary.count === 0}
                    pdfLabel="Range PDF"
                    csvLabel="Range CSV"
                  />
                </div>
              </>
            )}
          </section>

          {/* 3. Full Exports (PDF & CSV Only) */}
          <section className="rounded-3xl border border-brand-900/10 bg-white/85 p-4 shadow-sm backdrop-blur-sm sm:p-5">
            <h2 className="text-base font-extrabold text-brand-950">
              Full Exports (PDF &amp; CSV)
            </h2>

            <div className="mt-2.5 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p>
                <strong>Reminder:</strong> Supabase Free does not run automatic daily
                backups. Exporting a weekly <strong>PDF</strong> or <strong>CSV</strong>{' '}
                copy keeps your Anna Hari Kirana khata safe.
              </p>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <button
                type="button"
                onClick={handleDownloadFullReportPDF}
                disabled={isExporting}
                className="flex h-12 w-full items-center justify-between rounded-full bg-gradient-to-r from-brand-900 to-brand-700 px-5 text-left text-sm font-bold text-white shadow-md shadow-brand-900/15 transition-all hover:from-brand-950 hover:to-brand-900 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                  <span>Export Full Report PDF</span>
                </span>
                {activeExport === 'pdf' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadCustomersCSV}
                disabled={isExporting}
                className="flex h-12 w-full items-center justify-between rounded-full border border-brand-900/15 bg-white px-5 text-left text-sm font-semibold text-brand-950 transition-colors hover:bg-brand-900/5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                  <span>Export Customers CSV</span>
                </span>
                {activeExport === 'customers' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadAllTransactionsCSV}
                disabled={isExporting}
                className="flex h-12 w-full items-center justify-between rounded-full border border-brand-900/15 bg-white px-5 text-left text-sm font-semibold text-brand-950 transition-colors hover:bg-brand-900/5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-5 w-5 text-orange-600" aria-hidden="true" />
                  <span>Export All Transactions CSV</span>
                </span>
                {activeExport === 'transactions' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-orange-600" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
                )}
              </button>
            </div>

            {exportMessage && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>{exportMessage}</span>
              </div>
            )}

            {exportError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{exportError}</span>
              </div>
            )}
          </section>
        </main>
      </PageTransition>

      {/* Hidden A4 Report Print Target */}
      <div className="hidden">
        <PrintableStatement
          ref={reportPrintRef}
          mode="report"
          customers={pdfPayload.customers}
          transactions={pdfPayload.transactions}
          totalPending={pdfPayload.totalPending}
          dateRangeLabel={pdfPayload.dateRangeLabel}
        />
      </div>
    </div>
  )
}
