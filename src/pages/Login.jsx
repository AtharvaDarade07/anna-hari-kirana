import { useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ShieldCheck,
} from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import BrandMark from '../components/ui/BrandMark.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { storeInfo } from '../data/storeInfo.js'
import { isValidIndianPhone, normalizeIndianPhone, phoneToAuthEmail } from '../lib/phone.js'
import { supabase } from '../lib/supabase.js'

const GENERIC_AUTH_ERROR = 'Invalid phone number or password.'

export default function Login() {
  const { user, loading } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (loading) {
    return (
      <div
        className="flex min-h-dvh flex-col items-center justify-center bg-cream px-4 text-brand-900"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-8 w-8 animate-spin text-brand-700" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-slate-600">Loading…</p>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/owner" replace />
  }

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

  const handlePasswordChange = (e) => {
    setPassword(e.target.value)
    if (error) setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!supabase) {
      setError('App is not configured. Missing Supabase environment variables.')
      return
    }

    const normalized = normalizeIndianPhone(phone)
    if (!isValidIndianPhone(normalized) || password.length < 6) {
      setError(GENERIC_AUTH_ERROR)
      return
    }

    let email
    try {
      email = phoneToAuthEmail(normalized)
    } catch {
      setError(GENERIC_AUTH_ERROR)
      return
    }

    setSubmitting(true)
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        setError(GENERIC_AUTH_ERROR)
      }
    } catch {
      setError(GENERIC_AUTH_ERROR)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />

      {/* Minimal Top Links */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Link
          to="/"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-brand-900/15 bg-white/80 px-3.5 text-xs font-semibold text-brand-900 backdrop-blur-sm transition-colors hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Home</span>
        </Link>
        <Link
          to="/about"
          className="inline-flex h-10 items-center rounded-full border border-brand-900/10 bg-white/70 px-3.5 text-xs font-semibold text-slate-700 backdrop-blur-sm transition-colors hover:bg-white hover:text-brand-900"
        >
          About Store
        </Link>
      </header>

      <PageTransition className="flex flex-1 items-center justify-center px-4 pb-12 pt-4">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="grid w-full max-w-3xl overflow-hidden rounded-3xl border border-brand-900/10 bg-white/85 shadow-2xl shadow-brand-950/10 backdrop-blur-md md:grid-cols-12"
        >
          {/* Left Emerald Brand Panel (desktop) */}
          <div className="relative hidden flex-col justify-between bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-8 text-white md:col-span-5 md:flex">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -right-12 h-44 w-44 rounded-full bg-saffron-500/20 blur-2xl"
            />
            <div className="relative">
              <BrandMark className="h-14 w-14 drop-shadow-md" />
              <h2 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight">
                {storeInfo.name}
              </h2>
              <p className="mt-1 font-devanagari text-lg text-saffron-500">
                {storeInfo.marathiName} — उधारी खाते
              </p>
              <p className="mt-4 text-xs leading-relaxed text-emerald-100/85">
                Secure owner dashboard for managing customer khatas, recording credit
                &amp; repayments, WhatsApp reminders, and PDF/CSV statements.
              </p>
            </div>
            <p className="relative text-[11px] text-emerald-200/75">
              {storeInfo.location}
            </p>
          </div>

          {/* Right Form Panel */}
          <div className="p-6 sm:p-8 md:col-span-7">
            <div className="mb-6 text-center md:text-left">
              <BrandMark className="mx-auto mb-3 h-14 w-14 drop-shadow-sm md:hidden" />
              <h1 className="text-2xl font-extrabold tracking-tight text-brand-950">
                Owner Login
              </h1>
              <p className="mt-0.5 font-devanagari text-sm text-brand-700 md:hidden">
                {storeInfo.marathiName} — उधारी खाते
              </p>
              <p className="mt-1 hidden text-xs text-slate-500 md:block">
                Sign in with your registered 10-digit mobile number.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="owner-phone"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Mobile Number
                </label>
                <div className="flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white transition-all focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                  <span
                    className="flex h-full select-none items-center border-r border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-700"
                    aria-hidden="true"
                  >
                    +91
                  </span>
                  <input
                    id="owner-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder="9876543210"
                    value={phone}
                    onChange={handlePhoneChange}
                    onPaste={handlePhonePaste}
                    required
                    className="h-full w-full bg-transparent px-3.5 text-base tracking-wide text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="owner-password"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Password
                </label>
                <div className="relative flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white transition-all focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                  <input
                    id="owner-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={handlePasswordChange}
                    required
                    minLength={6}
                    className="h-full w-full bg-transparent pl-3.5 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 flex h-12 w-12 items-center justify-center text-slate-500 transition-colors hover:text-slate-800 focus:outline-none"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </motion.div>
              )}

              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={{ scale: 0.99 }}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand-900 to-brand-700 px-4 text-base font-bold text-white shadow-lg shadow-brand-900/20 transition-all hover:from-brand-950 hover:to-brand-900 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5" aria-hidden="true" />
                    <span>Sign In</span>
                  </>
                )}
              </motion.button>
            </form>

            <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 md:justify-start">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
              <span>Owner Access Only • Saikheda, Nashik</span>
            </p>
          </div>
        </motion.div>
      </PageTransition>
    </div>
  )
}
