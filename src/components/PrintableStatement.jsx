import { forwardRef } from 'react'
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { storeInfo } from '../data/storeInfo.js'
import { formatDisplayDateTime } from '../lib/date.js'
import { formatINR, normalizeIndianPhone } from '../lib/phone.js'
import BrandMark from './ui/BrandMark.jsx'

function toPaise(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100)
}

function fromPaise(paise) {
  const val = paise / 100
  return val === 0 ? 0 : val
}

function formatStatementPhone(rawPhone, mask = false) {
  const digits = normalizeIndianPhone(rawPhone)
  if (digits.length !== 10) return rawPhone ?? ''
  if (mask) return `+91 ••••••${digits.slice(6)}`
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}

function computeTotals(transactions = []) {
  let creditPaise = 0
  let paymentPaise = 0
  for (const tx of transactions) {
    const amtPaise = toPaise(tx.amount)
    if (tx.type === 'credit') creditPaise += amtPaise
    else if (tx.type === 'payment') paymentPaise += amtPaise
  }
  return {
    credit: fromPaise(creditPaise),
    payment: fromPaise(paymentPaise),
    net: fromPaise(creditPaise - paymentPaise),
  }
}

function balanceLabel(balance) {
  if (balance > 0) return 'Pending Udhaari'
  if (balance < 0) return 'Advance Balance'
  return 'Settled'
}

/**
 * Reusable pill button pair exposing ONLY the two supported export formats: PDF and CSV.
 */
export function ExportButtons({
  onPDF,
  onCSV,
  pdfLoading = false,
  csvLoading = false,
  disabled = false,
  pdfLabel = 'Export PDF',
  csvLabel = 'Export CSV',
  className = '',
}) {
  const isBusy = pdfLoading || csvLoading || disabled

  return (
    <div className={`no-print flex flex-wrap items-center gap-2 ${className}`}>
      {onPDF && (
        <button
          type="button"
          onClick={onPDF}
          disabled={isBusy}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-brand-900 px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-700 active:bg-brand-950 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {pdfLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{pdfLabel}</span>
        </button>
      )}

      {onCSV && (
        <button
          type="button"
          onClick={onCSV}
          disabled={isBusy}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-brand-900/20 bg-white px-4 text-xs font-semibold text-brand-900 shadow-2xs transition-colors hover:bg-brand-900/5 active:bg-brand-900/10 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {csvLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          )}
          <span>{csvLabel}</span>
        </button>
      )}
    </div>
  )
}

/**
 * Clean A4 printable statement rendered via browser font shaping (full Marathi Devanagari fidelity).
 * Trigger with `useReactToPrint({ contentRef })` from `react-to-print`.
 */
const PrintableStatement = forwardRef(function PrintableStatement(
  {
    mode = 'customer',
    customer = null,
    transactions = [],
    customers = [],
    dateRangeLabel = '',
    totalPending = 0,
    periodStats = null,
    maskPhone = false,
    generatedAt = null,
  },
  ref
) {
  const generatedText = formatDisplayDateTime(generatedAt || new Date().toISOString())
  const totals = periodStats ?? computeTotals(transactions)
  const customerBalance = customer
    ? fromPaise(toPaise(customer.current_balance))
    : fromPaise(toPaise(totals.net))

  return (
    <div
      ref={ref}
      className="mx-auto w-full max-w-[210mm] bg-white p-6 font-sans text-slate-900 print:p-0"
    >
      {/* Store Header */}
      <header className="flex items-start justify-between gap-4 border-b-2 border-brand-900 pb-4">
        <div className="flex items-center gap-3">
          <BrandMark className="h-12 w-12 shrink-0" />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-brand-950">
              {storeInfo.name}{' '}
              <span className="font-devanagari font-semibold text-brand-700">
                • {storeInfo.marathiName}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">{storeInfo.location}</p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-900">
            {mode === 'report' ? 'Udhaari Report' : 'Customer Statement'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Generated (IST)</p>
          <p className="text-[11px] font-medium text-slate-700">{generatedText}</p>
        </div>
      </header>

      {/* Customer Statement Mode */}
      {mode === 'customer' ? (
        <>
          <section className="mt-4 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Account Holder
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {customer?.name ?? 'Customer'}
              </p>
              {customer?.phone && (
                <p className="text-xs font-medium text-slate-600">
                  {formatStatementPhone(customer.phone, maskPhone)}
                </p>
              )}
              {customer?.note && (
                <p className="mt-0.5 text-xs text-slate-500">{customer.note}</p>
              )}
            </div>
            {customer?.is_archived && (
              <span className="rounded-full border border-slate-300 bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                Archived
              </span>
            )}
          </section>

          <section className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-orange-200 bg-orange-50/60 p-3">
              <p className="text-[11px] font-medium text-orange-800">Total Credit Given</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-orange-700">
                {formatINR(totals.credit)}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <p className="text-[11px] font-medium text-emerald-800">
                Total Payments Received
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
                {formatINR(totals.payment)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-3">
              <p className="text-[11px] font-medium text-slate-600">
                Current Balance ({balanceLabel(customerBalance)})
              </p>
              <p
                className={`mt-1 text-lg font-bold tabular-nums ${
                  customerBalance > 0
                    ? 'text-orange-700'
                    : customerBalance < 0
                      ? 'text-emerald-700'
                      : 'text-slate-800'
                }`}
              >
                {formatINR(Math.abs(customerBalance))}
              </p>
            </div>
          </section>

          <section className="mt-5">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
              Chronological Ledger ({transactions.length} entries)
            </h2>
            {transactions.length === 0 ? (
              <p className="rounded-lg border border-slate-200 py-6 text-center text-xs text-slate-500">
                No transactions recorded.
              </p>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-brand-900 text-left text-white">
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Date (IST)
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Type
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Mode
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Note
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 text-right font-semibold">
                      Amount
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 text-right font-semibold">
                      Running Balance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx, idx) => {
                    const isCredit = tx.type === 'credit'
                    const runBal =
                      tx.running_balance !== undefined && tx.running_balance !== null
                        ? fromPaise(toPaise(tx.running_balance))
                        : null
                    return (
                      <tr
                        key={tx.id ?? idx}
                        className={`print-keep-together ${
                          idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                        }`}
                      >
                        <td className="border border-slate-200 px-2.5 py-1.5 whitespace-nowrap">
                          {formatDisplayDateTime(tx.occurred_at)}
                        </td>
                        <td
                          className={`border border-slate-200 px-2.5 py-1.5 font-semibold whitespace-nowrap ${
                            isCredit ? 'text-orange-700' : 'text-emerald-700'
                          }`}
                        >
                          {isCredit ? 'Given' : 'Received'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 uppercase text-slate-600">
                          {!isCredit && tx.payment_mode ? tx.payment_mode : '—'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-slate-700">
                          {tx.note || '—'}
                        </td>
                        <td
                          className={`border border-slate-200 px-2.5 py-1.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                            isCredit ? 'text-orange-700' : 'text-emerald-700'
                          }`}
                        >
                          {isCredit ? '+' : '−'} {formatINR(tx.amount)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-medium tabular-nums whitespace-nowrap">
                          {runBal === null
                            ? '—'
                            : runBal > 0
                              ? formatINR(runBal)
                              : runBal < 0
                                ? `${formatINR(Math.abs(runBal))} Adv`
                                : formatINR(0)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </section>
        </>
      ) : (
        /* Owner Report Mode */
        <>
          {dateRangeLabel && (
            <p className="mt-4 text-xs font-semibold text-slate-700">
              Period (IST): <span className="text-brand-900">{dateRangeLabel}</span>
            </p>
          )}

          <section className="mt-3 grid grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-brand-900/20 bg-emerald-50/50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-900">
                Total Pending
              </p>
              <p className="mt-1 text-base font-bold tabular-nums text-brand-950">
                {formatINR(totalPending)}
              </p>
            </div>
            <div className="rounded-lg border border-orange-200 bg-orange-50/60 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-orange-800">
                Period Given
              </p>
              <p className="mt-1 text-base font-bold tabular-nums text-orange-700">
                {formatINR(totals.credit)}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                Period Received
              </p>
              <p className="mt-1 text-base font-bold tabular-nums text-emerald-700">
                {formatINR(totals.payment)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                Net Change
              </p>
              <p
                className={`mt-1 text-base font-bold tabular-nums ${
                  totals.net > 0
                    ? 'text-orange-700'
                    : totals.net < 0
                      ? 'text-emerald-700'
                      : 'text-slate-800'
                }`}
              >
                {totals.net > 0 ? '+' : totals.net < 0 ? '−' : ''}
                {formatINR(Math.abs(totals.net))}
              </p>
            </div>
          </section>

          {customers.length > 0 && (
            <section className="mt-5">
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                Customer Summary ({customers.length})
              </h2>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-brand-900 text-left text-white">
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Customer
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Phone
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Status
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 text-right font-semibold">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c, idx) => {
                    const bal = fromPaise(toPaise(c.current_balance))
                    return (
                      <tr
                        key={c.id ?? idx}
                        className={`print-keep-together ${
                          idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                        }`}
                      >
                        <td className="border border-slate-200 px-2.5 py-1.5 font-medium text-slate-900">
                          {c.name}
                          {c.note ? (
                            <span className="ml-1 text-[11px] font-normal text-slate-500">
                              ({c.note})
                            </span>
                          ) : null}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 whitespace-nowrap text-slate-600">
                          {formatStatementPhone(c.phone, maskPhone)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-slate-600">
                          {c.is_archived ? 'Archived' : 'Active'}
                        </td>
                        <td
                          className={`border border-slate-200 px-2.5 py-1.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                            bal > 0
                              ? 'text-orange-700'
                              : bal < 0
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {bal > 0
                            ? formatINR(bal)
                            : bal < 0
                              ? `${formatINR(Math.abs(bal))} Adv`
                              : formatINR(0)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          )}

          <section className="mt-5">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
              Transaction Ledger ({transactions.length})
            </h2>
            {transactions.length === 0 ? (
              <p className="rounded-lg border border-slate-200 py-6 text-center text-xs text-slate-500">
                No transactions in the selected period.
              </p>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-brand-900 text-left text-white">
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Date (IST)
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Customer
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Type
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Mode
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 font-semibold">
                      Note
                    </th>
                    <th className="border border-brand-900 px-2.5 py-2 text-right font-semibold">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx, idx) => {
                    const isCredit = tx.type === 'credit'
                    return (
                      <tr
                        key={tx.id ?? idx}
                        className={`print-keep-together ${
                          idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                        }`}
                      >
                        <td className="border border-slate-200 px-2.5 py-1.5 whitespace-nowrap">
                          {formatDisplayDateTime(tx.occurred_at)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-medium text-slate-900">
                          {tx.customer_name ?? tx.customers?.name ?? '—'}
                        </td>
                        <td
                          className={`border border-slate-200 px-2.5 py-1.5 font-semibold whitespace-nowrap ${
                            isCredit ? 'text-orange-700' : 'text-emerald-700'
                          }`}
                        >
                          {isCredit ? 'Given' : 'Received'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 uppercase text-slate-600">
                          {!isCredit && tx.payment_mode ? tx.payment_mode : '—'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-slate-700">
                          {tx.note || '—'}
                        </td>
                        <td
                          className={`border border-slate-200 px-2.5 py-1.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                            isCredit ? 'text-orange-700' : 'text-emerald-700'
                          }`}
                        >
                          {isCredit ? '+' : '−'} {formatINR(tx.amount)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      {/* Clean Footer */}
      <footer className="mt-8 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">
        Generated from Anna Hari Kirana Digital Khata • {generatedText}
      </footer>
    </div>
  )
})

export default PrintableStatement
