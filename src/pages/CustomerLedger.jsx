import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Link2,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  Trash2,
  UserX,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import AddCustomerModal from '../components/AddCustomerModal.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import PrintableStatement, { ExportButtons } from '../components/PrintableStatement.jsx'
import TransactionModal from '../components/TransactionModal.jsx'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import AnimatedNumber from '../components/ui/AnimatedNumber.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import { useLang } from '../context/LangContext.jsx'
import { formatDisplayDateTime, getTodayISTDateString } from '../lib/date.js'
import { downloadTransactionsCSV, sanitizeFileName } from '../lib/export.js'
import {
  buildCallUrl,
  buildNotificationMessage,
  buildWhatsAppUrl,
  formatINR,
  normalizeIndianPhone,
} from '../lib/phone.js'
import { supabase } from '../lib/supabase.js'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

function generateAccessCode() {
  const arr = new Uint32Array(1)
  crypto.getRandomValues(arr)
  return String(arr[0] % 1000000).padStart(6, '0')
}

function generateShareToken() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function LedgerSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading ledger">
      <div className="ahk-shimmer h-44 rounded-3xl" />
      <div className="ahk-shimmer h-28 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3">
        <div className="ahk-shimmer h-14 rounded-2xl" />
        <div className="ahk-shimmer h-14 rounded-2xl" />
      </div>
      <div className="space-y-2.5">
        {[1, 2, 3].map((key) => (
          <div key={key} className="ahk-shimmer h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export default function CustomerLedger() {
  const { id } = useParams()
  const { lang, setLang } = useLang()
  const printRef = useRef(null)

  const [customer, setCustomer] = useState(null)
  const [allCustomers, setAllCustomers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  // Modals & action states
  const [txModalState, setTxModalState] = useState(null)
  const [editCustomerOpen, setEditCustomerOpen] = useState(false)
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archiveError, setArchiveError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)
  const [resetError, setResetError] = useState('')
  const [copiedField, setCopiedField] = useState('') // 'code' | 'link' | ''
  const [pdfLoading, setPdfLoading] = useState(false)

  const loadLedger = useCallback(
    async ({ silent = false } = {}) => {
      if (!id || !UUID_REGEX.test(id)) {
        setNotFound(true)
        setLoading(false)
        return
      }
      if (!supabase) {
        setError('App is not configured. Missing Supabase environment variables.')
        setLoading(false)
        return
      }

      if (!silent) setLoading(true)
      setError('')
      setNotFound(false)

      try {
        const [customerRes, txRes, listRes, portalMetaRes] = await Promise.all([
          supabase.from('customer_balances').select('*').eq('id', id).maybeSingle(),
          supabase
            .from('transactions')
            .select('*')
            .eq('customer_id', id)
            .order('occurred_at', { ascending: true })
            .order('created_at', { ascending: true })
            .order('id', { ascending: true }),
          supabase.from('customers').select('id, name, phone, is_archived'),
          // Non-fatal read for portal credentials if columns exist on public.customers
          supabase
            .from('customers')
            .select('share_token, access_code')
            .eq('id', id)
            .maybeSingle(),
        ])

        if (customerRes.error) {
          if (customerRes.error.code === '22P02') {
            setNotFound(true)
            return
          }
          throw customerRes.error
        }

        if (!customerRes.data) {
          setNotFound(true)
          return
        }

        if (txRes.error) throw txRes.error

        const portalMeta = !portalMetaRes.error && portalMetaRes.data ? portalMetaRes.data : {}
        setCustomer({
          ...customerRes.data,
          share_token: customerRes.data.share_token ?? portalMeta.share_token ?? null,
          access_code: customerRes.data.access_code ?? portalMeta.access_code ?? null,
        })
        setTransactions(txRes.data ?? [])
        if (!listRes.error && listRes.data) {
          setAllCustomers(listRes.data)
        }
      } catch (err) {
        console.error('[CustomerLedger] Failed to load ledger:', err)
        setError(err?.message || 'Could not load customer ledger. Please try again.')
      } finally {
        setLoading(false)
      }
    },
    [id]
  )

  useEffect(() => {
    loadLedger()
  }, [loadLedger])

  const { chronologicalWithBalance, newestFirstWithBalance, totalGiven, totalPaid } =
    useMemo(() => {
      let runningPaise = 0
      let givenPaise = 0
      let paidPaise = 0
      const enriched = transactions.map((tx) => {
        const amtPaise = toPaise(tx.amount)
        if (tx.type === 'credit') {
          runningPaise += amtPaise
          givenPaise += amtPaise
        } else {
          runningPaise -= amtPaise
          paidPaise += amtPaise
        }
        return {
          ...tx,
          running_balance: fromPaise(runningPaise),
          customer_name: customer?.name ?? '',
          customer_phone: customer?.phone ?? '',
        }
      })
      return {
        chronologicalWithBalance: enriched,
        newestFirstWithBalance: [...enriched].reverse(),
        totalGiven: fromPaise(givenPaise),
        totalPaid: fromPaise(paidPaise),
      }
    }, [transactions, customer?.name, customer?.phone])

  const currentBalance = fromPaise(toPaise(customer?.current_balance))
  const isPending = currentBalance > 0
  const isAdvance = currentBalance < 0

  const callUrl = customer ? buildCallUrl(customer.phone) : ''
  const waUrl = useMemo(() => {
    if (!customer) return ''
    const message = buildNotificationMessage({
      kind: 'reminder',
      name: customer.name,
      totalBalance: fromPaise(toPaise(customer.current_balance)),
      lang,
      shareToken: customer.share_token,
      accessCode: customer.access_code,
    })
    return buildWhatsAppUrl(customer.phone, message)
  }, [customer, lang])

  const personalPortalUrl = useMemo(() => {
    if (!customer?.share_token) return ''
    const origin =
      typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''
    return `${origin}/c/${customer.share_token}`
  }, [customer?.share_token])

  const triggerPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: sanitizeFileName(
      `AHK-Statement-${customer?.name ?? 'Customer'}-${getTodayISTDateString()}`,
      'AHK-Statement'
    ),
    onAfterPrint: () => setPdfLoading(false),
    onPrintError: () => setPdfLoading(false),
  })

  const handleExportPDF = () => {
    if (!customer || chronologicalWithBalance.length === 0) return
    setPdfLoading(true)
    setTimeout(() => {
      triggerPrint()
      setTimeout(() => setPdfLoading(false), 1200)
    }, 40)
  }

  const handleExportCSV = () => {
    if (!customer || chronologicalWithBalance.length === 0) return
    const filename = `khata-${sanitizeFileName(customer.name, 'customer')}-${getTodayISTDateString()}.csv`
    downloadTransactionsCSV(chronologicalWithBalance, filename)
  }

  const copyText = async (value, field) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopiedField(field)
      setTimeout(() => setCopiedField(''), 1800)
    } catch {
      // Clipboard fallback silent
    }
  }

  const handleConfirmResetPortal = async () => {
    if (!customer || !supabase) return
    setResetLoading(true)
    setResetError('')
    try {
      const nextToken = generateShareToken()
      const nextCode = generateAccessCode()
      const { error: updErr } = await supabase
        .from('customers')
        .update({
          share_token: nextToken,
          access_code: nextCode,
        })
        .eq('id', customer.id)

      if (updErr) {
        setResetError(
          updErr.message || 'Could not reset link & code. Check database schema.'
        )
        return
      }

      setResetConfirmOpen(false)
      await loadLedger({ silent: true })
    } catch {
      setResetError('Network error. Please try again.')
    } finally {
      setResetLoading(false)
    }
  }

  const handleConfirmArchiveToggle = async () => {
    if (!customer || !supabase) return
    setArchiveLoading(true)
    setArchiveError('')
    try {
      const { error: updateErr } = await supabase
        .from('customers')
        .update({ is_archived: !customer.is_archived })
        .eq('id', customer.id)

      if (updateErr) {
        setArchiveError(updateErr.message || 'Could not update customer status.')
        return
      }

      setArchiveConfirmOpen(false)
      await loadLedger({ silent: true })
    } catch {
      setArchiveError('Network error. Please try again.')
    } finally {
      setArchiveLoading(false)
    }
  }

  const handleConfirmDeleteTx = async () => {
    if (!deleteTarget || !supabase) return
    setDeleteLoading(true)
    setDeleteError('')
    try {
      const { error: delErr } = await supabase
        .from('transactions')
        .delete()
        .eq('id', deleteTarget.id)

      if (delErr) {
        setDeleteError(delErr.message || 'Could not delete entry.')
        return
      }

      setDeleteTarget(null)
      await loadLedger({ silent: true })
    } catch {
      setDeleteError('Network error. Please try again.')
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />

      {/* Glass Header */}
      <header className="sticky top-0 z-20 border-b border-brand-900/10 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-2xl items-center justify-between gap-2 px-2.5 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Link
              to="/owner"
              aria-label="Back to Dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-brand-950 transition-colors hover:bg-brand-900/5"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>

            {customer ? (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-sm font-extrabold leading-tight text-brand-950 sm:text-base">
                    {customer.name}
                  </h1>
                  {customer.is_archived && (
                    <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      Archived
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] leading-tight text-slate-500">
                  {formatDisplayPhone(customer.phone)}
                  {customer.note ? ` · ${customer.note}` : ''}
                </p>
              </div>
            ) : (
              <h1 className="truncate text-sm font-extrabold text-brand-950 sm:text-base">
                Customer Khata
              </h1>
            )}
          </div>

          {customer && !notFound && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditCustomerOpen(true)}
                aria-label="Edit Customer"
                title="Edit Customer"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-brand-900/15 bg-white/90 text-slate-700 transition-colors hover:bg-white hover:text-brand-950"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setArchiveError('')
                  setArchiveConfirmOpen(true)
                }}
                aria-label={customer.is_archived ? 'Restore Customer' : 'Archive Customer'}
                title={customer.is_archived ? 'Restore Customer' : 'Archive Customer'}
                className={`flex h-10 w-10 items-center justify-center rounded-full border border-brand-900/15 bg-white/90 transition-colors ${
                  customer.is_archived
                    ? 'text-emerald-700 hover:bg-emerald-50'
                    : 'text-amber-700 hover:bg-amber-50'
                }`}
              >
                {customer.is_archived ? (
                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Archive className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </div>
      </header>

      <PageTransition>
        <main className="mx-auto max-w-2xl px-3 pb-16 pt-4 sm:px-4">
          {loading ? (
            <LedgerSkeleton />
          ) : notFound ? (
            <div className="rounded-3xl border border-brand-900/10 bg-white/90 p-8 text-center shadow-sm">
              <UserX className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-extrabold text-brand-950">
                Customer not found
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                This khata link is invalid or the customer does not exist.
              </p>
              <Link
                to="/owner"
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-brand-900 px-5 text-sm font-bold text-white hover:bg-brand-700"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Dashboard
              </Link>
            </div>
          ) : error ? (
            <div className="rounded-3xl border border-red-200 bg-white p-6 text-center shadow-sm">
              <AlertCircle className="mx-auto h-8 w-8 text-red-500" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold text-slate-900">
                Could not load ledger
              </h2>
              <p className="mt-1 text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={() => loadLedger()}
                className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-brand-900 px-5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Gradient Balance Header Card */}
              <section
                className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-xl shadow-brand-950/15 ${
                  isPending
                    ? 'bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700'
                    : isAdvance
                      ? 'bg-gradient-to-br from-emerald-900 via-brand-900 to-emerald-600'
                      : 'bg-gradient-to-br from-slate-800 via-brand-950 to-brand-900'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-saffron-500/20 blur-2xl"
                />

                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <p
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isPending
                          ? 'text-saffron-500'
                          : isAdvance
                            ? 'text-emerald-300'
                            : 'text-emerald-200'
                      }`}
                    >
                      {isPending
                        ? 'Pending Udhaari'
                        : isAdvance
                          ? 'Advance Balance'
                          : 'Settled'}
                    </p>
                    <p className="mt-1 text-4xl font-extrabold tracking-tight">
                      <AnimatedNumber
                        value={isAdvance ? Math.abs(currentBalance) : currentBalance}
                      />
                    </p>
                  </div>

                  {/* MR / EN WhatsApp Toggle */}
                  <div
                    className="flex h-8 items-center rounded-full border border-white/20 bg-white/10 p-0.5 text-[11px] font-bold backdrop-blur-xs"
                    role="group"
                    aria-label="WhatsApp reminder language"
                  >
                    {['mr', 'en'].map((code) => {
                      const active = lang === code
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setLang(code)}
                          aria-pressed={active}
                          className={`relative h-full rounded-full px-2.5 uppercase transition-colors ${
                            active ? 'text-brand-950' : 'text-white/80 hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="ledger-lang-pill"
                              transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                              className="absolute inset-0 -z-10 rounded-full bg-white shadow-xs"
                            />
                          )}
                          {code}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="relative mt-4 grid grid-cols-2 gap-2.5">
                  {callUrl && (
                    <a
                      href={callUrl}
                      className="flex h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                    >
                      <Phone className="h-4 w-4" aria-hidden="true" />
                      <span>Call</span>
                    </a>
                  )}
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-11 items-center justify-center gap-2 rounded-full bg-emerald-500 px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-400"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </section>

              {/* Customer Portal Share Panel */}
              <section
                aria-label="Customer Portal Share"
                className="rounded-2xl border border-brand-900/10 bg-white/85 p-3.5 shadow-2xs backdrop-blur-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-saffron-500/15 text-saffron-600">
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-brand-950">
                        Customer Portal Access
                      </p>
                      <p className="text-[11px] text-slate-500">
                        6-digit code:{' '}
                        <span className="font-mono font-bold tracking-widest text-brand-900">
                          {customer.access_code || 'Not set'}
                        </span>
                      </p>
                    </div>
                  </div>

                  {customer.access_code && (
                    <button
                      type="button"
                      onClick={() => copyText(customer.access_code, 'code')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand-900/15 bg-cream px-3 text-xs font-semibold text-brand-900 transition-colors hover:bg-brand-900/5"
                    >
                      {copiedField === 'code' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(personalPortalUrl, 'link')}
                    disabled={!personalPortalUrl}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-brand-900/15 bg-white px-3 text-xs font-semibold text-brand-900 transition-colors hover:bg-brand-900/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {copiedField === 'link' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Personal Link</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResetError('')
                      setResetConfirmOpen(true)
                    }}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Link &amp; Code</span>
                  </button>
                </div>
              </section>

              {/* Given / Received Buttons (or Archived banner) */}
              {customer.is_archived ? (
                <section className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center sm:flex-row sm:text-left">
                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      This customer is archived
                    </p>
                    <p className="text-xs text-amber-800/80">
                      Restore this khata to record new udhaari or payment entries.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArchiveError('')
                      setArchiveConfirmOpen(true)
                    }}
                    className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-brand-900 px-5 text-sm font-bold text-white shadow-xs hover:bg-brand-700"
                  >
                    <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    Restore Customer
                  </button>
                </section>
              ) : (
                <section className="grid grid-cols-2 gap-3" aria-label="Add transaction">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setTxModalState({ type: 'credit', initialTx: null })}
                    className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 px-3 text-[15px] font-extrabold text-white shadow-md shadow-orange-900/20 transition-all hover:from-orange-700 hover:to-amber-700"
                  >
                    <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Given (+ ₹)</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setTxModalState({ type: 'payment', initialTx: null })}
                    className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-brand-700 px-3 text-[15px] font-extrabold text-white shadow-md shadow-emerald-900/20 transition-all hover:from-emerald-700 hover:to-brand-900"
                  >
                    <ArrowDownLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Received (- ₹)</span>
                  </motion.button>
                </section>
              )}

              {/* Export Bar (PDF & CSV Only) */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-900/10 bg-white/85 px-3.5 py-2.5 shadow-2xs backdrop-blur-sm">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Statement ({newestFirstWithBalance.length})
                </span>
                <ExportButtons
                  onPDF={handleExportPDF}
                  onCSV={handleExportCSV}
                  pdfLoading={pdfLoading}
                  disabled={chronologicalWithBalance.length === 0}
                />
              </div>

              {/* Transaction History */}
              {newestFirstWithBalance.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-brand-900/20 bg-white/80 px-5 py-10 text-center">
                  <p className="text-sm font-bold text-brand-950">No entries yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {customer.is_archived
                      ? 'No transactions were recorded for this customer.'
                      : 'Tap "Given (+ ₹)" or "Received (- ₹)" above to add the first entry.'}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {newestFirstWithBalance.map((tx, idx) => {
                    const isCredit = tx.type === 'credit'
                    const runBal = fromPaise(toPaise(tx.running_balance))

                    return (
                      <motion.li
                        key={tx.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: Math.min(idx * 0.025, 0.25) }}
                        className="rounded-2xl border border-brand-900/10 bg-white/90 p-3.5 shadow-2xs backdrop-blur-sm"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                  isCredit
                                    ? 'bg-orange-100 text-orange-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {isCredit ? 'Given' : 'Received'}
                              </span>
                              {!isCredit && tx.payment_mode && (
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                                  {tx.payment_mode}
                                </span>
                              )}
                            </div>

                            {tx.note && (
                              <p className="mt-1.5 break-words text-sm text-slate-800">
                                {tx.note}
                              </p>
                            )}

                            <p className="mt-1 text-[11px] text-slate-500">
                              {formatDisplayDateTime(tx.occurred_at)}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <p
                              className={`text-base font-extrabold tabular-nums ${
                                isCredit ? 'text-orange-600' : 'text-emerald-600'
                              }`}
                            >
                              {isCredit ? '+' : '−'} {formatINR(tx.amount)}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
                                runBal > 0
                                  ? 'text-orange-700/80'
                                  : runBal < 0
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {runBal > 0
                                ? `Bal: ${formatINR(runBal)}`
                                : runBal < 0
                                  ? `Adv: ${formatINR(Math.abs(runBal))}`
                                  : 'Settled'}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setTxModalState({ type: tx.type, initialTx: tx })
                            }
                            aria-label="Edit transaction"
                            className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('')
                              setDeleteTarget(tx)
                            }}
                            aria-label="Delete transaction"
                            className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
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

      {/* Hidden Printable Statement */}
      {customer && (
        <div className="hidden">
          <PrintableStatement
            ref={printRef}
            mode="customer"
            customer={{ ...customer, current_balance: currentBalance }}
            transactions={chronologicalWithBalance}
            periodStats={{
              credit: totalGiven,
              payment: totalPaid,
              net: fromPaise(toPaise(totalGiven) - toPaise(totalPaid)),
            }}
          />
        </div>
      )}

      {/* Animated Transaction Modal */}
      <AnimatePresence>
        {txModalState && customer && (
          <TransactionModal
            key={`${txModalState.initialTx?.id ?? 'new'}-${txModalState.type}`}
            customer={customer}
            type={txModalState.type}
            initialTx={txModalState.initialTx}
            onClose={() => setTxModalState(null)}
            onSaved={() => loadLedger({ silent: true })}
          />
        )}
      </AnimatePresence>

      {/* Edit Customer Modal */}
      <AddCustomerModal
        open={editCustomerOpen}
        customer={customer}
        existingCustomers={allCustomers}
        onClose={() => setEditCustomerOpen(false)}
        onSaved={() => loadLedger({ silent: true })}
      />

      {/* Reset Portal Link & Code Confirm */}
      <ConfirmDialog
        open={resetConfirmOpen}
        variant="warning"
        title="Reset link & 6-digit code?"
        message="Any previously shared link or code for this customer will immediately stop working. Share the new link/code with them afterward."
        confirmLabel="Reset"
        loading={resetLoading}
        error={resetError}
        onCancel={() => {
          if (!resetLoading) setResetConfirmOpen(false)
        }}
        onConfirm={handleConfirmResetPortal}
      />

      {/* Archive / Restore Confirm */}
      <ConfirmDialog
        open={archiveConfirmOpen}
        variant="warning"
        title={customer?.is_archived ? 'Restore customer?' : 'Archive customer?'}
        message={
          customer?.is_archived
            ? `${customer.name} will move back to your Active dashboard list.`
            : `${customer?.name} will be hidden from the Active list, but all transaction history stays safe and can be restored anytime.`
        }
        confirmLabel={customer?.is_archived ? 'Restore' : 'Archive'}
        loading={archiveLoading}
        error={archiveError}
        onCancel={() => {
          if (!archiveLoading) setArchiveConfirmOpen(false)
        }}
        onConfirm={handleConfirmArchiveToggle}
      />

      {/* Delete Transaction Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Delete entry?"
        message={
          deleteTarget
            ? `Permanently delete this ${
                deleteTarget.type === 'credit' ? 'Given' : 'Received'
              } entry of ${formatINR(deleteTarget.amount)}? Running balances will recalculate automatically.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleteLoading}
        error={deleteError}
        onCancel={() => {
          if (!deleteLoading) setDeleteTarget(null)
        }}
        onConfirm={handleConfirmDeleteTx}
      />
    </div>
  )
}
