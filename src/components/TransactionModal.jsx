import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  X,
} from 'lucide-react'
import { useLang } from '../context/LangContext.jsx'
import { fromDateTimeLocalInput, toDateTimeLocalInput } from '../lib/date.js'
import {
  buildNotificationMessage,
  buildWhatsAppUrl,
  formatINR,
  normalizeIndianPhone,
} from '../lib/phone.js'
import { supabase } from '../lib/supabase.js'

const PAYMENT_MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'other', label: 'Other' },
]

function roundMoney(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100
  return rounded === 0 ? 0 : rounded
}

export default function TransactionModal({
  customer,
  type,
  initialTx = null,
  onClose,
  onSaved,
}) {
  const { lang, setLang } = useLang()

  const isEdit = Boolean(initialTx?.id)
  const txType = initialTx?.type || type || 'credit'
  const isCredit = txType === 'credit'

  const [amount, setAmount] = useState(() =>
    initialTx?.amount != null ? String(initialTx.amount) : ''
  )
  const [paymentMode, setPaymentMode] = useState(
    () => initialTx?.payment_mode || 'cash'
  )
  const [note, setNote] = useState(() => initialTx?.note ?? '')
  const [occurredAtLocal, setOccurredAtLocal] = useState(() =>
    toDateTimeLocalInput(initialTx?.occurred_at || new Date().toISOString())
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) {
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [saving, onClose])

  const normalizedPhone = useMemo(
    () => normalizeIndianPhone(customer?.phone),
    [customer?.phone]
  )

  const waMessage = useMemo(() => {
    if (!confirmation || !customer) return ''
    return buildNotificationMessage({
      kind: confirmation.type,
      name: customer.name,
      amount: confirmation.amount,
      totalBalance:
        confirmation.updatedBalance !== null
          ? confirmation.updatedBalance
          : customer.current_balance ?? 0,
      note: confirmation.note,
      paymentMode: confirmation.paymentMode,
      lang,
      shareToken: customer.share_token,
      accessCode: customer.access_code,
    })
  }, [confirmation, customer, lang])

  const waUrl = useMemo(() => {
    if (!confirmation || !customer?.phone) return ''
    return buildWhatsAppUrl(customer.phone, waMessage)
  }, [confirmation, customer, waMessage])

  if (!customer) return null

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !saving) {
      onClose?.()
    }
  }

  const handleAmountChange = (e) => {
    const raw = e.target.value
    if (raw === '' || /^\d{0,8}(\.\d{0,2})?$/.test(raw)) {
      setAmount(raw)
      if (error) setError('')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const trimmedAmount = amount.trim()
    if (!trimmedAmount || !/^\d+(\.\d{1,2})?$/.test(trimmedAmount)) {
      setError('Enter a valid amount (up to 2 decimal places).')
      return
    }
    const parsedAmount = roundMoney(trimmedAmount)
    if (parsedAmount <= 0) {
      setError('Amount must be greater than ₹0.')
      return
    }

    const occurredAtISO = fromDateTimeLocalInput(occurredAtLocal)
    if (!occurredAtISO) {
      setError('Select a valid date and time.')
      return
    }

    if (!supabase) {
      setError('App is not configured. Missing Supabase environment variables.')
      return
    }

    setSaving(true)
    try {
      const trimmedNote = note.trim()
      const payload = {
        type: txType,
        amount: parsedAmount,
        payment_mode: isCredit ? null : paymentMode,
        note: trimmedNote || null,
        occurred_at: occurredAtISO,
      }

      const writeQuery = isEdit
        ? supabase
            .from('transactions')
            .update(payload)
            .eq('id', initialTx.id)
            .select()
            .single()
        : supabase
            .from('transactions')
            .insert({ ...payload, customer_id: customer.id })
            .select()
            .single()

      const { data: savedTx, error: writeError } = await writeQuery
      if (writeError) {
        setError(writeError.message || 'Could not save entry. Please try again.')
        return
      }

      let updatedBalance = null
      let balanceError = false
      const { data: balanceRow, error: balErr } = await supabase
        .from('customer_balances')
        .select('current_balance')
        .eq('id', customer.id)
        .single()

      if (balErr) {
        console.error('[TransactionModal] Failed to refresh balance:', balErr.message)
        balanceError = true
      } else {
        updatedBalance = roundMoney(balanceRow?.current_balance)
      }

      onSaved?.(savedTx, balanceRow)

      setConfirmation({
        type: txType,
        amount: parsedAmount,
        paymentMode: isCredit ? null : paymentMode,
        note: trimmedNote,
        updatedBalance,
        balanceError,
      })
    } catch {
      setError('Could not save entry. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-brand-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 48, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 32, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-brand-900/10 bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b px-5 py-4 ${
            isCredit
              ? 'border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50'
              : 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-cream'
          }`}
        >
          <div className="min-w-0">
            <h2
              id="tx-modal-title"
              className={`text-lg font-extrabold ${
                isCredit ? 'text-orange-800' : 'text-brand-900'
              }`}
            >
              {confirmation
                ? isCredit
                  ? 'Credit Saved'
                  : 'Payment Saved'
                : `${isEdit ? 'Edit' : 'Add'} ${isCredit ? 'Given (+ ₹)' : 'Received (- ₹)'}`}
            </h2>
            <p className="truncate text-xs font-medium text-slate-600">
              {customer.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white/80 hover:text-slate-800 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Success Confirmation View */}
        {confirmation ? (
          <div className="space-y-4 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 sm:pb-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="text-center"
            >
              <CheckCircle2
                className={`mx-auto h-12 w-12 ${
                  isCredit ? 'text-orange-600' : 'text-emerald-600'
                }`}
                aria-hidden="true"
              />
              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {isEdit ? 'Updated' : 'Recorded'}{' '}
                {isCredit ? 'Credit Given' : 'Payment Received'}
              </p>
              <p
                className={`mt-0.5 text-3xl font-extrabold tabular-nums ${
                  isCredit ? 'text-orange-600' : 'text-emerald-600'
                }`}
              >
                {formatINR(confirmation.amount)}
              </p>
              {(confirmation.paymentMode || confirmation.note) && (
                <p className="mt-1 text-xs text-slate-500">
                  {[
                    confirmation.paymentMode
                      ? confirmation.paymentMode.toUpperCase()
                      : null,
                    confirmation.note || null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </motion.div>

            {/* Updated Live Balance */}
            <div className="rounded-2xl border border-brand-900/10 bg-cream px-4 py-3 text-center">
              <p className="text-xs font-medium text-slate-500">Updated Balance</p>
              {confirmation.updatedBalance !== null ? (
                <>
                  <p
                    className={`mt-0.5 text-2xl font-extrabold tabular-nums ${
                      confirmation.updatedBalance > 0
                        ? 'text-orange-600'
                        : confirmation.updatedBalance < 0
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {formatINR(Math.abs(confirmation.updatedBalance))}
                  </p>
                  <p
                    className={`text-xs font-semibold ${
                      confirmation.updatedBalance > 0
                        ? 'text-orange-600/80'
                        : confirmation.updatedBalance < 0
                          ? 'text-emerald-600'
                          : 'text-slate-500'
                    }`}
                  >
                    {confirmation.updatedBalance > 0
                      ? 'Pending Udhaari'
                      : confirmation.updatedBalance < 0
                        ? 'Advance Balance'
                        : 'Account Settled'}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs text-amber-700">
                  Entry saved, but could not refresh balance right now.
                </p>
              )}
            </div>

            {/* Language chip + Message preview + Real anchor link */}
            {waUrl && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    WhatsApp Language
                  </span>
                  <div
                    className="flex h-8 items-center rounded-full border border-brand-900/15 bg-slate-100 p-0.5 text-[11px] font-semibold"
                    role="group"
                    aria-label="WhatsApp message language"
                  >
                    <button
                      type="button"
                      onClick={() => setLang('mr')}
                      aria-pressed={lang === 'mr'}
                      className={`h-full rounded-full px-2.5 transition-colors ${
                        lang === 'mr'
                          ? 'bg-brand-900 text-white'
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
                          ? 'bg-brand-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <pre className="whitespace-pre-wrap break-words rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 font-sans text-xs leading-relaxed text-slate-700">
                  {waMessage}
                </pre>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white shadow-md shadow-emerald-900/20 transition-colors hover:bg-emerald-700 active:bg-emerald-800"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  <span>Send WhatsApp to +91 {normalizedPhone}</span>
                </a>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex h-12 w-full items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100"
            >
              Done
            </button>
          </div>
        ) : (
          /* Entry Form View */
          <form
            onSubmit={handleSubmit}
            className="space-y-4 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5"
            noValidate
          >
            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Amount <span className="text-red-500">*</span>
              </label>
              <div
                className={`flex h-14 items-center overflow-hidden rounded-2xl border-2 bg-white transition-all ${
                  isCredit
                    ? 'border-orange-300 focus-within:border-orange-600 focus-within:ring-2 focus-within:ring-orange-600/20'
                    : 'border-emerald-300 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20'
                }`}
              >
                <span
                  className={`flex h-full select-none items-center pl-4 pr-2 text-2xl font-extrabold ${
                    isCredit ? 'text-orange-600' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                >
                  ₹
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0"
                  value={amount}
                  onChange={handleAmountChange}
                  autoFocus
                  required
                  disabled={saving}
                  className="h-full w-full bg-transparent pr-4 text-2xl font-extrabold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none disabled:bg-slate-50"
                />
              </div>
            </div>

            {!isCredit && (
              <div>
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Payment Mode
                </span>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Payment mode">
                  {PAYMENT_MODES.map((mode) => {
                    const selected = paymentMode === mode.value
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        onClick={() => setPaymentMode(mode.value)}
                        aria-pressed={selected}
                        disabled={saving}
                        className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold transition-all ${
                          selected
                            ? 'border-brand-900 bg-brand-900 text-white shadow-xs'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {mode.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="tx-note"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Note <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="tx-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isCredit ? 'e.g. Atta, oil, sugar' : 'e.g. Full settlement'}
                disabled={saving}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label
                htmlFor="tx-datetime"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Date &amp; Time (IST)
              </label>
              <input
                id="tx-datetime"
                type="datetime-local"
                value={occurredAtLocal}
                onChange={(e) => {
                  setOccurredAtLocal(e.target.value)
                  if (error) setError('')
                }}
                required
                disabled={saving}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 transition-all focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:bg-slate-50"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="flex h-12 flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`flex h-12 flex-[1.5] items-center justify-center gap-2 rounded-full px-4 text-sm font-bold text-white shadow-md transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                  isCredit
                    ? 'bg-orange-600 shadow-orange-900/20 hover:bg-orange-700 active:bg-orange-800'
                    : 'bg-emerald-600 shadow-emerald-900/20 hover:bg-emerald-700 active:bg-emerald-800'
                }`}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>
                    {isEdit
                      ? 'Save Changes'
                      : isCredit
                        ? 'Save Credit'
                        : 'Save Payment'}
                  </span>
                )}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  )
}
