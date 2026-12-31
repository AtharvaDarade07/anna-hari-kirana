import { useState } from 'react'
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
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
        className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 text-slate-600"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium">Loading…</p>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  const handlePhoneChange = (e) => {
    const normalized = normalizeIndianPhone(e.target.value).slice(0, 10)
    setPhone(normalized)
    if (error) setError('')
  }

  const handlePhonePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') ?? ''
    if (!pasted) return
    e.preventDefault()
    const normalized = normalizeIndianPhone(pasted).slice(0, 10)
    setPhone(normalized)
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
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-3xl font-bold text-white shadow-sm">
            ₹
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Anna Hari Kirana
          </h1>
          <p className="mt-1 text-sm font-medium text-emerald-700">
            अण्णा हरी किराणा — उधारी खाते
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="owner-phone"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Mobile Number
            </label>
            <div className="flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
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
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <div className="relative flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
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
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-base font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 active:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70"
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
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Saikheda, Nashik • Owner Access Only
        </p>
      </div>
    </main>
  )
}
