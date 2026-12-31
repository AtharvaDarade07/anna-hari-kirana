import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Download,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  Trash2,
  UserX,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import AddCustomerModal from '../components/AddCustomerModal.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import TransactionModal from '../components/TransactionModal.jsx'
import { useLang } from '../context/LangContext.jsx'
import { formatDisplayDateTime, getTodayISTDateString } from '../lib/date.js'
import { downloadTransactionsCSV } from '../lib/export.js'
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

function safeFileSlug(name) {
  const cleaned = String(name ?? 'customer')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[<>:"/\\|?*]+/g, '')
    .replace(/-+/g, '-')
    .slice(0, 32)
  return cleaned || 'customer'
}

function LedgerSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading ledger">
      <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-14 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-14 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
      <div className="space-y-2.5">
        {[1, 2, 3].map((key) => (
          <div
            key={key}
            className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  )
}

export default function CustomerLedger() {
  const { id } = useParams()
  const { lang, setLang } = useLang()

  const [customer, setCustomer] = useState(null)
  const [allCustomers, setAllCustomers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  // Modals & action states
  const [txModalState, setTxModalState] = useState(null) // { type, initialTx }
  const [editCustomerOpen, setEditCustomerOpen] = useState(false)
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archiveError, setArchiveError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState('')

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
        const [customerRes, txRes, listRes] = await Promise.all([
          supabase.from('customer_balances').select('*').eq('id', id).maybeSingle(),
          supabase
            .from('transactions')
            .select('*')
            .eq('customer_id', id)
            .order('occurred_at', { ascending: true })
            .order('created_at', { ascending: true })
            .order('id', { ascending: true }),
          supabase.from('customers').select('id, name, phone, is_archived'),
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

        setCustomer(customerRes.data)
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

  // Compute exact running balance chronologically in integer paise (no floating-point drift)
  const { chronologicalWithBalance, newestFirstWithBalance } = useMemo(() => {
    let runningPaise = 0
    const enriched = transactions.map((tx) => {
      const amtPaise = toPaise(tx.amount)
      runningPaise += tx.type === 'credit' ? amtPaise : -amtPaise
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
    })
    return buildWhatsAppUrl(customer.phone, message)
  }, [customer, lang])

  const handleExportCSV = () => {
    if (!customer || chronologicalWithBalance.length === 0) return
    const filename = `khata-${safeFileSlug(customer.name)}-${getTodayISTDateString()}.csv`
    downloadTransactionsCSV(chronologicalWithBalance, filename)
  }

  const handleConfirmArchiveToggle = async () => {
    if (!customer || !supabase) return
    setArchiveLoading(true)
    setArchiveError('')
    try {
      const nextArchived = !customer.is_archived
      const { error: updateErr } = await supabase
        .from('customers')
        .update({ is_archived: nextArchived })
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
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-2.5 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Link
              to="/"
              aria-label="Back to Dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>

            {customer ? (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-sm font-bold leading-tight text-slate-900 sm:text-base">
                    {customer.name}
                  </h1>
                  {customer.is_archived && (
                    <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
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
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Customer Khata
              </h1>
            )}
          </div>

          {customer && !notFound && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setEditCustomerOpen(true)}
                aria-label="Edit Customer"
                title="Edit Customer"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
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
                className={`flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white transition-colors ${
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
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={chronologicalWithBalance.length === 0}
                aria-label="Export Statement CSV"
                title="Export Statement CSV"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-3 pb-10 pt-3 sm:px-4 sm:pt-4">
        {loading ? (
          <LedgerSkeleton />
        ) : notFound ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <UserX className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              Customer not found
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              This khata link is invalid or the customer does not exist.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Dashboard
            </Link>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-red-500" aria-hidden="true" />
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              Could not load ledger
            </h2>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
            <button
              type="button"
              onClick={() => loadLedger()}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Balance Summary Card */}
            <section
              className={`rounded-2xl border p-4 shadow-xs ${
                isPending
                  ? 'border-orange-200 bg-orange-50/70'
                  : isAdvance
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p
                    className={`text-xs font-semibold uppercase tracking-wide ${
                      isPending
                        ? 'text-orange-700'
                        : isAdvance
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {isPending
                      ? 'Pending Udhaari'
                      : isAdvance
                        ? 'Advance Balance'
                        : 'Settled'}
                  </p>
                  <p
                    className={`mt-1 text-3xl font-bold tracking-tight tabular-nums ${
                      isPending
                        ? 'text-orange-700'
                        : isAdvance
                          ? 'text-emerald-700'
                          : 'text-slate-800'
                    }`}
                  >
                    {formatINR(isAdvance ? Math.abs(currentBalance) : currentBalance)}
                  </p>
                </div>

                {/* Quick MR / EN toggle for WhatsApp reminder */}
                <div
                  className="flex h-8 items-center rounded-full border border-slate-200 bg-white p-0.5 text-[11px] font-semibold shadow-2xs"
                  role="group"
                  aria-label="WhatsApp reminder language"
                >
                  <button
                    type="button"
                    onClick={() => setLang('mr')}
                    aria-pressed={lang === 'mr'}
                    className={`h-full rounded-full px-2.5 transition-colors ${
                      lang === 'mr'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    MR
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    aria-pressed={lang === 'en'}
                    className={`h-full rounded-full px-2.5 transition-colors ${
                      lang === 'en'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {callUrl && (
                  <a
                    href={callUrl}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:bg-slate-100"
                  >
                    <Phone className="h-4 w-4 text-slate-600" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                )}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-600/20 bg-emerald-600 px-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 active:bg-emerald-800"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </section>

            {/* Primary Add Credit / Payment Buttons (or Archived Restore banner) */}
            {customer.is_archived ? (
              <section className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center sm:flex-row sm:text-left">
                <div>
                  <p className="text-sm font-semibold text-amber-900">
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
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
                >
                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                  Restore Customer
                </button>
              </section>
            ) : (
              <section className="grid grid-cols-2 gap-3" aria-label="Add transaction">
                <button
                  type="button"
                  onClick={() => setTxModalState({ type: 'credit', initialTx: null })}
                  className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-orange-600 px-3 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-orange-700 active:bg-orange-800"
                >
                  <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Given (+ ₹)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTxModalState({ type: 'payment', initialTx: null })}
                  className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 active:bg-emerald-800"
                >
                  <ArrowDownLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Received (- ₹)</span>
                </button>
              </section>
            )}

            {/* Transaction History */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Transactions ({newestFirstWithBalance.length})
                </h2>
                {newestFirstWithBalance.length > 0 && (
                  <span className="text-[11px] text-slate-400">Newest first</span>
                )}
              </div>

              {newestFirstWithBalance.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    No entries yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {customer.is_archived
                      ? 'No transactions were recorded for this customer.'
                      : 'Tap "Given (+ ₹)" or "Received (- ₹)" above to add the first entry.'}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {newestFirstWithBalance.map((tx) => {
                    const isCredit = tx.type === 'credit'
                    const runBal = fromPaise(toPaise(tx.running_balance))

                    return (
                      <li
                        key={tx.id}
                        className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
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
                              className={`text-base font-bold tabular-nums ${
                                isCredit ? 'text-orange-600' : 'text-emerald-600'
                              }`}
                            >
                              {isCredit ? '+' : '−'} {formatINR(tx.amount)}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-medium tabular-nums ${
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
                            className="inline-flex h-10 items-center gap-1 rounded-lg px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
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
                            className="inline-flex h-10 items-center gap-1 rounded-lg px-3 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Add / Edit Transaction Modal */}
      {txModalState && customer && (
        <TransactionModal
          customer={customer}
          type={txModalState.type}
          initialTx={txModalState.initialTx}
          onClose={() => setTxModalState(null)}
          onSaved={() => loadLedger({ silent: true })}
        />
      )}

      {/* Edit Customer Modal */}
      <AddCustomerModal
        open={editCustomerOpen}
        customer={customer}
        existingCustomers={allCustomers}
        onClose={() => setEditCustomerOpen(false)}
        onSaved={() => loadLedger({ silent: true })}
      />

      {/* Archive / Restore Confirm Dialog */}
      <ConfirmDialog
        open={archiveConfirmOpen}
        variant={customer?.is_archived ? 'warning' : 'warning'}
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

      {/* Delete Transaction Confirm Dialog */}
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
