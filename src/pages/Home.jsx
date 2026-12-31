import { motion } from 'motion/react'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  FileSpreadsheet,
  LogIn,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import BrandMark from '../components/ui/BrandMark.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import PublicNavbar from '../components/ui/PublicNavbar.jsx'
import { storeInfo } from '../data/storeInfo.js'

const FEATURES = [
  {
    icon: BookOpenCheck,
    title: 'Instant Digital Khata',
    marathi: 'तात्काळ डिजिटल खाते',
    description:
      'Every credit purchase and repayment is recorded cleanly with live server-verified running balances — no lost paper slips or guesswork.',
    accent: 'from-brand-900 to-brand-700',
  },
  {
    icon: ShieldCheck,
    title: 'Private Customer Portal',
    marathi: 'सुरक्षित ग्राहक पोर्टल',
    description:
      'Check your household udhaari status securely anytime from your phone, with clear pending, settled, or advance labels.',
    accent: 'from-saffron-600 to-saffron-500',
  },
  {
    icon: FileSpreadsheet,
    title: 'PDF & CSV Statements',
    marathi: 'पीडीएफ आणि सीएसव्ही उतारा',
    description:
      'Download crisp A4 print-ready PDF statements in Marathi & English or Excel-safe CSV sheets whenever you need a copy.',
    accent: 'from-emerald-700 to-brand-600',
  },
]

const SAMPLE_ENTRIES = [
  {
    id: 's1',
    label: 'Monthly Grocery',
    type: 'credit',
    amount: '₹1,450',
    meta: 'Sample Credit',
  },
  {
    id: 's2',
    label: 'UPI Repayment',
    type: 'payment',
    amount: '₹1,000',
    meta: 'Sample Payment',
  },
  {
    id: 's3',
    label: 'Daily Essentials',
    type: 'credit',
    amount: '₹320',
    meta: 'Sample Credit',
  },
]

export default function Home() {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />
      <PublicNavbar />

      <PageTransition>
        <main>
          {/* Hero Section */}
          <section className="mx-auto max-w-5xl px-4 pb-14 pt-10 sm:pb-20 sm:pt-14">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
              {/* Left Column: Brand & CTAs */}
              <div className="min-w-0 lg:col-span-7">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="inline-flex max-w-full items-center gap-2 rounded-full border border-saffron-500/30 bg-saffron-500/10 px-3.5 py-1.5 text-xs font-semibold text-brand-950 shadow-2xs"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-saffron-600" aria-hidden="true" />
                  <span className="truncate font-devanagari">
                    सायखेडा • तुमचा विश्वासू किराणा
                  </span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.08 }}
                  className="mt-5 flex items-center gap-3.5"
                >
                  <BrandMark className="h-14 w-14 shrink-0 drop-shadow-sm sm:h-16 sm:w-16" />
                  <div className="min-w-0">
                    <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-brand-950 sm:text-5xl">
                      {storeInfo.name}
                    </h1>
                    <p className="mt-0.5 font-devanagari text-xl font-normal text-brand-700 sm:text-2xl">
                      {storeInfo.marathiName}
                    </p>
                  </div>
                </motion.div>

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.16 }}
                  className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg"
                >
                  Quality daily essentials served with warmth and honesty in Saikheda —
                  now paired with a clean, transparent digital udhaari khata for every
                  family we serve.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.24 }}
                  className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
                >
                  <Link
                    to="/check"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand-900 to-brand-700 px-6 text-sm font-bold text-white shadow-lg shadow-brand-900/20 transition-all hover:-translate-y-0.5 hover:from-brand-950 hover:to-brand-900 active:translate-y-0"
                  >
                    <span>Check My Udhaari</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <Link
                    to="/about"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-brand-900/15 bg-white/80 px-6 text-sm font-semibold text-brand-950 shadow-xs backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-brand-900/30 hover:bg-white active:translate-y-0"
                  >
                    <span>About Our Store</span>
                  </Link>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.45, delay: 0.32 }}
                  className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-500"
                >
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 font-semibold text-brand-700 underline-offset-4 transition-colors hover:text-brand-950 hover:underline"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Owner Login</span>
                  </Link>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-saffron-600" aria-hidden="true" />
                    <span>Saikheda, Nashik</span>
                  </span>
                </motion.div>
              </div>

              {/* Right Column: Floating Glassmorphic Khata Preview Stack */}
              <div className="relative mx-auto w-full max-w-sm lg:col-span-5 lg:max-w-none">
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                  className="relative py-3"
                >
                  {/* Back decorative card */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-4 bottom-0 top-6 -rotate-3 rounded-3xl border border-saffron-500/25 bg-gradient-to-br from-saffron-500/20 via-white/50 to-brand-600/15 backdrop-blur-sm"
                  />

                  {/* Main Preview Card */}
                  <motion.div
                    whileHover={{ rotate: 0, scale: 1.02 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                    className="relative rotate-1 rounded-3xl border border-white/80 bg-white/85 p-5 shadow-xl shadow-brand-950/10 backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <BrandMark className="h-9 w-9 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-brand-950">Digital Khata</p>
                          <p className="text-[11px] text-slate-500">Sample Household</p>
                        </div>
                      </div>
                      <span className="rounded-full border border-saffron-500/30 bg-saffron-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-saffron-600">
                        Preview
                      </span>
                    </div>

                    <div className="mt-4 rounded-2xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-4 text-white shadow-inner">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200">
                        Sample Balance
                      </p>
                      <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">
                        ₹770
                      </p>
                      <p className="mt-0.5 font-devanagari text-xs text-saffron-500">
                        उदाहरण खाते • लाईव्ह शिल्लक
                      </p>
                    </div>

                    <ul className="mt-3.5 space-y-2">
                      {SAMPLE_ENTRIES.map((entry) => {
                        const isCredit = entry.type === 'credit'
                        return (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between rounded-xl border border-slate-100 bg-cream/90 px-3 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                  isCredit
                                    ? 'bg-orange-100 text-orange-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {isCredit ? (
                                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-900">
                                  {entry.label}
                                </p>
                                <p className="text-[10px] text-slate-500">{entry.meta}</p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 text-xs font-bold tabular-nums ${
                                isCredit ? 'text-orange-600' : 'text-emerald-700'
                              }`}
                            >
                              {isCredit ? '+' : '−'} {entry.amount}
                            </span>
                          </li>
                        )
                      })}
                    </ul>

                    <p className="mt-3 text-center text-[10px] text-slate-400">
                      Illustrative mockup only • No real customer data shown
                    </p>
                  </motion.div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* Features Section */}
          <section
            aria-labelledby="features-heading"
            className="mx-auto max-w-5xl px-4 py-10 sm:py-14"
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4 }}
              className="mx-auto max-w-xl text-center"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-saffron-600">
                Simple &amp; Transparent
              </p>
              <h2
                id="features-heading"
                className="mt-1.5 text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl"
              >
                Everyday trust, organized digitally
              </h2>
            </motion.div>

            <div className="mt-8 grid gap-4 sm:grid-cols-3 sm:gap-5">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon
                return (
                  <motion.article
                    key={feature.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.42, delay: index * 0.09 }}
                    whileHover={{ y: -4 }}
                    className="group relative overflow-hidden rounded-3xl border border-brand-900/10 bg-white/85 p-6 shadow-sm backdrop-blur-sm transition-shadow hover:shadow-lg hover:shadow-brand-900/10"
                  >
                    <div
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${feature.accent} text-white shadow-sm`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-brand-950">
                      {feature.title}
                    </h3>
                    <p className="mt-0.5 font-devanagari text-sm text-brand-700">
                      {feature.marathi}
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-10 -right-10 h-28 w-28 rounded-full bg-saffron-500/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100"
                    />
                  </motion.article>
                )
              })}
            </div>
          </section>
        </main>

        {/* Footer */}
        <motion.footer
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="mt-10 border-t border-brand-900/10 bg-white/70 backdrop-blur-sm"
        >
          <div className="mx-auto max-w-5xl px-4 py-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <BrandMark className="h-10 w-10 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-brand-950">
                    {storeInfo.name}{' '}
                    <span className="font-devanagari font-normal text-brand-700">
                      • {storeInfo.marathiName}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">{storeInfo.location}</p>
                </div>
              </div>

              <nav
                aria-label="Footer navigation"
                className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600"
              >
                <Link to="/check" className="transition-colors hover:text-brand-900">
                  Check Khata
                </Link>
                <Link to="/about" className="transition-colors hover:text-brand-900">
                  About Us
                </Link>
                <Link to="/login" className="transition-colors hover:text-brand-900">
                  Owner Login
                </Link>
              </nav>
            </div>

            <div className="mt-6 border-t border-slate-200/70 pt-4 text-xs text-slate-500">
              <p>
                Guided with care by{' '}
                <span className="font-medium text-slate-700">
                  {storeInfo.owners.map((o) => o.name).join(' • ')}
                </span>
              </p>
            </div>
          </div>
        </motion.footer>
      </PageTransition>
    </div>
  )
}
