import { useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
import { formatDisplayDateTime, getTodayISTDateString } from '../lib/date.js'
import { downloadTransactionsCSV, sanitizeFileName } from '../lib/export.js'
import { formatINR, normalizeIndianPhone } from '../lib/phone.js'
import PrintableStatement, { ExportButtons } from './PrintableStatement.jsx'
import AnimatedNumber from './ui/AnimatedNumber.jsx'

function toPaise(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100)
}

function fromPaise(paise) {
  const val = paise / 100
  return val === 0 ? 0 : val
}

function formatMaskedPhone(customer) {
  if (customer?.masked_phone) return customer.masked_phone
  const digits = normalizeIndianPhone(customer?.phone)
  if (digits.length === 10) return `XXXXXX${digits.slice(6)}`
  const raw = String(customer?.phone ?? '')
  if (raw.length >= 4) return `XXXXXX${raw.slice(-4)}`
  return ''
}

function compareChronological(a, b) {
  const tA = new Date(a.occurred_at || 0).getTime()
  const tB = new Date(b.occurred_at || 0).getTime()
  if (tA !== tB) return tA - tB
  const cA = new Date(a.created_at || 0).getTime()
  const cB = new Date(b.created_at || 0).getTime()
  if (cA !== cB) return cA - cB
  return String(a.id ?? '').localeCompare(String(b.id ?? ''))
}

export default function CustomerStatementView({
  customer,
  transactions = [],
  onReset = null,
  resetLabel = 'Check Another Account',
}) {
  const printRef = useRef(null)
  const [pdfLoading, setPdfLoading] = useState(false)

  const {
    chronologicalWithBalance,
    newestFirstWithBalance,
    totalGiven,
    totalPaid,
    balance,
    lastUpdatedISO,
  } = useMemo(() => {
    const sortedAsc = [...transactions].sort(compareChronological)
    let runningPaise = 0
    let givenPaise = 0
    let paidPaise = 0

    const enriched = sortedAsc.map((tx) => {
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
        customer_phone: formatMaskedPhone(customer),
      }
    })

    const computedBalance =
      customer?.current_balance !== undefined && customer?.current_balance !== null
        ? fromPaise(toPaise(customer.current_balance))
        : fromPaise(runningPaise)

    const latestTxISO =
      sortedAsc.length > 0 ? sortedAsc[sortedAsc.length - 1]?.occurred_at : null

    return {
      chronologicalWithBalance: enriched,
      newestFirstWithBalance: [...enriched].reverse(),
      totalGiven: fromPaise(givenPaise),
      totalPaid: fromPaise(paidPaise),
      balance: computedBalance,
      lastUpdatedISO:
        customer?.last_transaction_at ||
        latestTxISO ||
        customer?.updated_at ||
        customer?.created_at ||
        null,
    }
  }, [customer, transactions])

  const maskedPhone = formatMaskedPhone(customer)
  const isPending = balance > 0
  const isAdvance = balance < 0

  const printableCustomer = useMemo(
    () => ({
      ...customer,
      current_balance: balance,
    }),
    [customer, balance]
  )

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
    setPdfLoading(true)
    setTimeout(() => {
      triggerPrint()
      // Fallback clear in case browser closes print dialog without firing callback
      setTimeout(() => setPdfLoading(false), 1200)
    }, 40)
  }

  const handleExportCSV = () => {
    const filename = `ahk-statement-${sanitizeFileName(
      customer?.name ?? 'customer',
      'customer'
    )}-${getTodayISTDateString()}.csv`
    downloadTransactionsCSV(chronologicalWithBalance, filename)
  }

  return (
    <div className="space-y-4">
      {/* Hero Balance Card */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38 }}
        className={`relative overflow-hidden rounded-3xl border p-5 shadow-lg shadow-brand-950/10 sm:p-6 ${
          isPending
            ? 'border-orange-200/80 bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 text-white'
            : isAdvance
              ? 'border-emerald-200 bg-gradient-to-br from-emerald-900 via-brand-900 to-emerald-700 text-white'
              : 'border-brand-900/15 bg-gradient-to-br from-slate-800 via-brand-950 to-brand-900 text-white'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-saffron-500/20 blur-2xl"
        />

        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-200/90">
              Account Holder
            </p>
            <h2 className="mt-0.5 break-words text-xl font-extrabold tracking-tight sm:text-2xl">
              {customer?.name ?? 'Customer'}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-100/85">
              {maskedPhone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" />
                  <span className="font-mono tracking-wide">{maskedPhone}</span>
                </span>
              )}
              {customer?.note && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" />
                  <span>{customer.note}</span>
                </span>
              )}
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
              isPending
                ? 'bg-saffron-500 text-brand-950'
                : isAdvance
                  ? 'bg-emerald-400 text-brand-950'
                  : 'bg-white/15 text-white'
            }`}
          >
            {isPending ? 'Pending Udhaari' : isAdvance ? 'Advance Balance' : 'Settled'}
          </span>
        </div>

        <div className="relative mt-5 border-t border-white/15 pt-4">
          <p className="text-xs font-medium text-emerald-100/85">
            {isPending
              ? 'Total Pending Balance'
              : isAdvance
                ? 'Advance Credit Held'
                : 'Current Balance'}
          </p>
          <p className="mt-0.5 text-4xl font-extrabold tracking-tight sm:text-5xl">
            <AnimatedNumber value={isAdvance ? Math.abs(balance) : balance} />
          </p>

          {lastUpdatedISO && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-100/75">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Last Updated (IST): {formatDisplayDateTime(lastUpdatedISO)}</span>
            </p>
          )}
        </div>
      </motion.section>

      {/* Summary Pills + Export Buttons */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-orange-200 bg-white/90 p-3.5 shadow-2xs backdrop-blur-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold text-orange-800">Total Given</p>
            <ArrowUpRight className="h-4 w-4 text-orange-600" aria-hidden="true" />
          </div>
          <p className="mt-1 text-xl font-extrabold text-orange-700 sm:text-2xl">
            <AnimatedNumber value={totalGiven} />
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white/90 p-3.5 shadow-2xs backdrop-blur-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold text-emerald-800">Total Paid</p>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-1 text-xl font-extrabold text-emerald-700 sm:text-2xl">
            <AnimatedNumber value={totalPaid} />
          </p>
        </div>
      </div>

      {/* Export Bar (PDF & CSV only) + Optional Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-brand-900/10 bg-white/85 px-3.5 py-3 shadow-2xs backdrop-blur-sm">
        <ExportButtons
          onPDF={handleExportPDF}
          onCSV={handleExportCSV}
          pdfLoading={pdfLoading}
          disabled={newestFirstWithBalance.length === 0}
        />

        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{resetLabel}</span>
          </button>
        )}
      </div>

      {/* Chronological Ledger List (Newest first) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Transaction History ({newestFirstWithBalance.length})
          </h3>
          {newestFirstWithBalance.length > 0 && (
            <span className="text-[11px] text-slate-400">Newest first</span>
          )}
        </div>

        {newestFirstWithBalance.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 px-5 py-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No transactions recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Entries added at the store counter will appear here automatically.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {newestFirstWithBalance.map((tx, idx) => {
              const isCredit = tx.type === 'credit'
              const runBal = fromPaise(toPaise(tx.running_balance))

              return (
                <motion.li
                  key={tx.id ?? idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.35) }}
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
                </motion.li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Read-only Footer */}
      <footer className="flex items-center justify-center gap-1.5 pt-2 text-center text-xs text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
        <span>Read-only customer statement • Anna Hari Kirana, Saikheda</span>
      </footer>

      {/* Hidden Printable A4 Statement */}
      <div className="hidden">
        <PrintableStatement
          ref={printRef}
          mode="customer"
          customer={printableCustomer}
          transactions={chronologicalWithBalance}
          periodStats={{
            credit: totalGiven,
            payment: totalPaid,
            net: fromPaise(toPaise(totalGiven) - toPaise(totalPaid)),
          }}
          maskPhone={true}
        />
      </div>
    </div>
  )
}
