import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, KeyRound, Loader2, Search, ShieldCheck } from 'lucide-react'
import CustomerStatementView from '../components/CustomerStatementView.jsx'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import BrandMark from '../components/ui/BrandMark.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import PublicNavbar from '../components/ui/PublicNavbar.jsx'
import { isValidIndianPhone, normalizeIndianPhone } from '../lib/phone.js'
import { supabase } from '../lib/supabase.js'

const NOT_FOUND_MESSAGE =
  'No matching active khata found. Please check your mobile number and 6-digit code or contact the store.'

export default function CustomerLookup() {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [portalData, setPortalData] = useState(null)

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

  const handleCodeChange = (e) => {
    setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
    if (error) setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const normalizedPhone = normalizeIndianPhone(phone)
    if (!isValidIndianPhone(normalizedPhone)) {
      setError('Enter a valid 10-digit Indian mobile number.')
      return
    }
    if (!/^\d{6}$/.test(code)) {
      setError('Enter your 6-digit numeric khata code.')
      return
    }
    if (!supabase) {
      setError('Service is temporarily unavailable. Please contact the store.')
      return
    }

    setLoading(true)
    try {
      const { data, error: rpcError } = await supabase.rpc('lookup_customer_portal', {
        p_phone: normalizedPhone,
        p_code: code,
      })

      if (rpcError) {
        console.error('[CustomerLookup] RPC failed:', rpcError.message)
        setError('Could not check your khata right now. Please try again.')
        return
      }

      if (!data || data.found === false || !data.customer) {
        setError(NOT_FOUND_MESSAGE)
        return
      }

      setPortalData({
        customer: data.customer,
        transactions: Array.isArray(data.transactions) ? data.transactions : [],
      })
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setPortalData(null)
    setError('')
    setCode('')
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />
      <PublicNavbar />

      <PageTransition>
        <main className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:pt-12">
          <AnimatePresence mode="wait">
            {portalData ? (
              <motion.div
                key="statement-view"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              >
                <CustomerStatementView
                  customer={portalData.customer}
                  transactions={portalData.transactions}
                  onReset={handleReset}
                  resetLabel="Check Another Account"
                />
              </motion.div>
            ) : (
              <motion.div
                key="lookup-form"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto max-w-md rounded-3xl border border-brand-900/10 bg-white/85 p-6 shadow-xl shadow-brand-950/8 backdrop-blur-md sm:p-7"
              >
                <div className="text-center">
                  <BrandMark className="mx-auto mb-3 h-12 w-12 drop-shadow-xs" />
                  <h1 className="text-2xl font-extrabold tracking-tight text-brand-950">
                    Check My Udhaari
                  </h1>
                  <p className="mt-0.5 font-devanagari text-base text-brand-700">
                    तुमचे उधारी खाते तपासा
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    View your live balance, history, and download PDF or CSV statements
                    privately.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="lookup-phone"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Mobile Number
                    </label>
                    <div className="flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                      <span
                        className="flex h-full select-none items-center border-r border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-700"
                        aria-hidden="true"
                      >
                        +91
                      </span>
                      <input
                        id="lookup-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        placeholder="9876543210"
                        value={phone}
                        onChange={handlePhoneChange}
                        onPaste={handlePhonePaste}
                        required
                        disabled={loading}
                        className="h-full w-full bg-transparent px-3.5 text-base tracking-wide text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="lookup-code"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      6-Digit Khata Code
                    </label>
                    <div className="relative flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                      <KeyRound
                        className="ml-3.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="lookup-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="••••••"
                        value={code}
                        onChange={handleCodeChange}
                        required
                        disabled={loading}
                        className="h-full w-full bg-transparent px-3 text-lg font-bold tracking-[0.28em] text-slate-900 placeholder:font-normal placeholder:tracking-[0.2em] placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                      Find your 6-digit code in your Anna Hari Kirana WhatsApp message or
                      ask at the counter.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-900 to-brand-700 px-4 text-sm font-bold text-white shadow-md shadow-brand-900/20 transition-all hover:from-brand-950 hover:to-brand-900 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Checking khata…</span>
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4" aria-hidden="true" />
                        <span>View My Statement</span>
                      </>
                    )}
                  </button>
                </form>

                <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                  <span>Read-only private lookup • Protected by 6-digit code</span>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </PageTransition>
    </div>
  )
}
