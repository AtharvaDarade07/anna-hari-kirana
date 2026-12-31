import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, AlertTriangle, Loader2, X } from 'lucide-react'
import { isValidIndianPhone, normalizeIndianPhone } from '../lib/phone.js'
import { supabase } from '../lib/supabase.js'

export default function AddCustomerModal({
  open,
  onClose,
  onSaved,
  customer = null,
  existingCustomers = [],
}) {
  const isEdit = Boolean(customer?.id)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setName(customer?.name ?? '')
    setPhone(customer?.phone ? normalizeIndianPhone(customer.phone).slice(0, 10) : '')
    setNote(customer?.note ?? '')
    setError('')
    setSaving(false)
  }, [open, customer])

  useEffect(() => {
    if (!open) return undefined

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
  }, [open, saving, onClose])

  const duplicateMatches = useMemo(() => {
    const normalized = normalizeIndianPhone(phone)
    if (!isValidIndianPhone(normalized)) return []
    return existingCustomers.filter(
      (c) =>
        !c.is_archived &&
        c.id !== customer?.id &&
        normalizeIndianPhone(c.phone) === normalized
    )
  }, [phone, existingCustomers, customer?.id])

  const handlePhoneChange = (e) => {
    setPhone(normalizeIndianPhone(e.target.value).slice(0, 10))
    if (error) setError('')
  }

  const handlePhonePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') ?? ''
    if (!pasted) return
    e.preventDefault()
    setPhone(normalizeIndianPhone(pasted).slice(0, 10))
    if (error) setError('')
  }

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !saving) {
      onClose?.()
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const trimmedName = name.trim()
    const normalizedPhone = normalizeIndianPhone(phone)
    const trimmedNote = note.trim()

    if (!trimmedName) {
      setError('Customer name is required.')
      return
    }
    if (!isValidIndianPhone(normalizedPhone)) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6–9.')
      return
    }
    if (!supabase) {
      setError('App is not configured. Missing Supabase environment variables.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        name: trimmedName,
        phone: normalizedPhone,
        note: trimmedNote || null,
      }

      const query = isEdit
        ? supabase.from('customers').update(payload).eq('id', customer.id).select().single()
        : supabase.from('customers').insert(payload).select().single()

      const { data, error: dbError } = await query
      if (dbError) {
        setError(dbError.message || 'Could not save customer. Please try again.')
        return
      }

      onSaved?.(data)
      onClose?.()
    } catch {
      setError('Could not save customer. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="customer-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-brand-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={handleBackdropClick}
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
        >
          <motion.div
            key="customer-modal-panel"
            initial={{ opacity: 0, y: 48, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-brand-900/10 bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-brand-900/10 bg-cream/80 px-5 py-4">
              <div>
                <h2
                  id="customer-modal-title"
                  className="text-lg font-extrabold text-brand-950"
                >
                  {isEdit ? 'Edit Customer' : 'Add Customer'}
                </h2>
                <p className="font-devanagari text-xs text-brand-700">
                  {isEdit ? 'ग्राहक माहिती अद्ययावत करा' : 'नवीन ग्राहक खाते जोडा'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-4 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5"
              noValidate
            >
              <div>
                <label
                  htmlFor="customer-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="customer-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="e.g. राम पाटील / Ram Patil"
                  required
                  autoFocus
                  disabled={saving}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-phone"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <div className="flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white transition-all focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                  <span
                    className="flex h-full select-none items-center border-r border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-700"
                    aria-hidden="true"
                  >
                    +91
                  </span>
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={phone}
                    onChange={handlePhoneChange}
                    onPaste={handlePhonePaste}
                    placeholder="9876543210"
                    required
                    disabled={saving}
                    className="h-full w-full bg-transparent px-3.5 text-base tracking-wide text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50"
                  />
                </div>

                {duplicateMatches.length > 0 && (
                  <div
                    role="status"
                    className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>
                      This number is already saved for{' '}
                      <strong>{duplicateMatches.map((c) => c.name).join(', ')}</strong>. You
                      can still save if family members share this number.
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="customer-note"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Area / Note{' '}
                  <span className="text-xs font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="customer-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Near temple, Saikheda"
                  disabled={saving}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:bg-slate-50"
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
                  className="flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand-900 to-brand-700 px-4 text-sm font-bold text-white shadow-md shadow-brand-900/20 transition-all hover:from-brand-950 hover:to-brand-900 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>{isEdit ? 'Save Changes' : 'Add Customer'}</span>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
