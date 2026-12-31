import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Link2Off, RefreshCw, Search } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import CustomerStatementView from '../components/CustomerStatementView.jsx'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import PublicNavbar from '../components/ui/PublicNavbar.jsx'
import { supabase } from '../lib/supabase.js'

function PortalSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading statement">
      <div className="ahk-shimmer h-44 rounded-3xl" />
      <div className="grid grid-cols-2 gap-3">
        <div className="ahk-shimmer h-20 rounded-2xl" />
        <div className="ahk-shimmer h-20 rounded-2xl" />
      </div>
      <div className="ahk-shimmer h-16 rounded-2xl" />
      <div className="space-y-2.5">
        <div className="ahk-shimmer h-20 rounded-2xl" />
        <div className="ahk-shimmer h-20 rounded-2xl" />
        <div className="ahk-shimmer h-20 rounded-2xl" />
      </div>
    </div>
  )
}

export default function CustomerPortal() {
  const { token } = useParams()
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')
  const [portalData, setPortalData] = useState(null)

  const loadPortal = useCallback(async () => {
    if (!token || !token.trim()) {
      setNotFound(true)
      setLoading(false)
      return
    }
    if (!supabase) {
      setError('Service is temporarily unavailable. Please contact the store.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    setNotFound(false)

    try {
      const { data, error: rpcError } = await supabase.rpc(
        'get_customer_portal_by_token',
        { p_token: token.trim() }
      )

      if (rpcError) {
        console.error('[CustomerPortal] RPC failed:', rpcError.message)
        setError('Could not load your statement right now. Please try again.')
        return
      }

      if (!data || data.found === false || !data.customer) {
        setNotFound(true)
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
  }, [token])

  useEffect(() => {
    loadPortal()
  }, [loadPortal])

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />
      <PublicNavbar />

      <PageTransition>
        <main className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:pt-10">
          {loading ? (
            <PortalSkeleton />
          ) : notFound ? (
            <div className="mx-auto max-w-md rounded-3xl border border-brand-900/10 bg-white/90 p-7 text-center shadow-lg shadow-brand-950/5 backdrop-blur-sm">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Link2Off className="h-7 w-7" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-brand-950">
                Link invalid or expired
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                This khata link is no longer active. You can look up your account anytime
                using your mobile number and 6-digit code.
              </p>
              <Link
                to="/check"
                className="mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-900 px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Check with Mobile &amp; Code</span>
              </Link>
            </div>
          ) : error ? (
            <div className="mx-auto max-w-md rounded-3xl border border-red-200 bg-white p-7 text-center shadow-sm">
              <AlertCircle className="mx-auto h-9 w-9 text-red-500" aria-hidden="true" />
              <h1 className="mt-2.5 text-lg font-bold text-slate-900">
                Could not load statement
              </h1>
              <p className="mt-1 text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={loadPortal}
                className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-900 px-5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            <CustomerStatementView
              customer={portalData.customer}
              transactions={portalData.transactions}
            />
          )}
        </main>
      </PageTransition>
    </div>
  )
}
