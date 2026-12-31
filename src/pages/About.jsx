import { motion } from 'motion/react'
import {
  ArrowRight,
  BadgeIndianRupee,
  FileCheck2,
  HeartHandshake,
  LogIn,
  MapPin,
  Phone,
  ShoppingBasket,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import AmbientBackground from '../components/ui/AmbientBackground.jsx'
import BrandMark from '../components/ui/BrandMark.jsx'
import PageTransition from '../components/ui/PageTransition.jsx'
import PublicNavbar from '../components/ui/PublicNavbar.jsx'
import { storeInfo } from '../data/storeInfo.js'

const VALUES = [
  {
    icon: ShoppingBasket,
    title: 'Fresh Essentials',
    marathi: 'ताजा व दर्जेदार माल',
    text: 'Thoughtfully stocked groceries and everyday household needs for Saikheda families.',
  },
  {
    icon: BadgeIndianRupee,
    title: 'Honest Pricing',
    marathi: 'योग्य आणि पारदर्शक दर',
    text: 'Fair, straightforward pricing that respects the trust built across every visit.',
  },
  {
    icon: HeartHandshake,
    title: 'Family Trust',
    marathi: 'आपुलकी आणि विश्वास',
    text: 'Personal counter service rooted in respect, warmth, and long-standing community ties.',
  },
  {
    icon: FileCheck2,
    title: 'Digital Transparency',
    marathi: 'स्पष्ट डिजिटल उधारी खाते',
    text: 'Accurate udhaari balances and downloadable PDF/CSV statements whenever needed.',
  },
]

const MONOGRAM_GRADIENTS = [
  'from-brand-950 via-brand-900 to-brand-700',
  'from-brand-900 via-emerald-700 to-saffron-600',
  'from-saffron-600 via-amber-600 to-brand-900',
]

export default function About() {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-cream text-slate-900">
      <AmbientBackground />
      <PublicNavbar />

      <PageTransition>
        <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:pt-14">
          {/* Hero */}
          <section className="text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="mx-auto mb-4 inline-flex"
            >
              <BrandMark className="h-14 w-14 drop-shadow-sm" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.06 }}
              className="text-3xl font-extrabold tracking-tight text-brand-950 sm:text-5xl"
            >
              About {storeInfo.name}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.14 }}
              className="mt-2 font-devanagari text-2xl text-brand-700 sm:text-3xl"
            >
              {storeInfo.storyTitle}
            </motion.p>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.42, delay: 0.22 }}
              className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-brand-900/10 bg-white/80 px-4 py-1.5 text-xs font-medium text-slate-600 shadow-2xs backdrop-blur-sm"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-saffron-600" aria-hidden="true" />
              <span>{storeInfo.location}</span>
            </motion.p>
          </section>

          {/* Story & Heritage Editorial Card */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45 }}
            className="mt-10 overflow-hidden rounded-3xl border border-brand-900/10 bg-white/90 p-6 shadow-md shadow-brand-950/5 backdrop-blur-sm sm:p-9"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="h-1 w-8 rounded-full bg-saffron-500" aria-hidden="true" />
              <p className="text-xs font-bold uppercase tracking-widest text-saffron-600">
                Our Story &amp; Heritage
              </p>
            </div>

            <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base">
              <p>
                In the heart of <strong className="text-brand-950">Saikheda</strong>,{' '}
                <strong className="text-brand-950">{storeInfo.name}</strong> (
                <span className="font-devanagari text-brand-800">{storeInfo.marathiName}</span>
                ) has always stood for something deeper than shelves of groceries: genuine
                relationships built through daily hard work, fair dealing, and family values.
              </p>
              <p>
                Guided by <strong className="text-brand-950">{storeInfo.owners[0].name}</strong>{' '}
                and carried forward together with{' '}
                <strong className="text-brand-950">{storeInfo.owners[1].name}</strong> and{' '}
                <strong className="text-brand-950">{storeInfo.owners[2].name}</strong>, our
                counter continues to serve every household with personal attention, honest
                weights, and dependable quality.
              </p>
              <p className="font-devanagari text-base italic text-brand-800 sm:text-lg">
                “विश्वास, प्रामाणिकपणा आणि सेवेची परंपरा — हाच अण्णा हरी किराणाचा खरा ठेवा.”
              </p>
            </div>
          </motion.section>

          {/* Meet Our Owners */}
          <section aria-labelledby="owners-heading" className="mt-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4 }}
              className="text-center"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-saffron-600">
                Leadership &amp; Family
              </p>
              <h2
                id="owners-heading"
                className="mt-1 text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl"
              >
                Meet Our Owners
              </h2>
            </motion.div>

            <div className="mt-7 grid gap-5 sm:grid-cols-3">
              {storeInfo.owners.map((owner, idx) => (
                <motion.article
                  key={owner.name}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.42, delay: idx * 0.1 }}
                  whileHover={{ y: -6 }}
                  className="group relative flex flex-col overflow-hidden rounded-3xl border border-brand-900/10 bg-white/90 p-6 text-center shadow-sm backdrop-blur-sm transition-all hover:border-saffron-500/50 hover:shadow-xl hover:shadow-brand-950/10"
                >
                  {/* Subtle top accent bar */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-900 via-brand-600 to-saffron-500 opacity-80"
                  />

                  {/* Portrait or Monogram Emblem */}
                  <div className="mx-auto mt-1 mb-4 h-24 w-24 overflow-hidden rounded-full p-1 ring-2 ring-saffron-500/35 transition-transform duration-300 group-hover:scale-105">
                    {owner.photoUrl ? (
                      <img
                        src={owner.photoUrl}
                        alt={owner.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <div
                        className={`flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br ${
                          MONOGRAM_GRADIENTS[idx % MONOGRAM_GRADIENTS.length]
                        } text-2xl font-extrabold tracking-wider text-cream shadow-inner`}
                        aria-hidden="true"
                      >
                        {owner.initials}
                      </div>
                    )}
                  </div>

                  <span className="mx-auto inline-flex rounded-full border border-brand-900/15 bg-brand-900/5 px-3 py-1 text-[11px] font-bold text-brand-900">
                    {owner.role}
                  </span>

                  <h3 className="mt-3 text-base font-extrabold leading-snug text-brand-950">
                    {owner.name}
                  </h3>
                  <p className="mt-0.5 font-devanagari text-sm text-brand-700">
                    {owner.marathiName}
                  </p>

                  <p className="mt-3 flex-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {owner.bio}
                  </p>

                  {owner.phone && (
                    <a
                      href={`tel:+91${owner.phone}`}
                      className="mt-4 inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-brand-900/15 bg-cream px-4 text-xs font-semibold text-brand-900 transition-colors hover:bg-brand-900 hover:text-white"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Call</span>
                    </a>
                  )}
                </motion.article>
              ))}
            </div>
          </section>

          {/* Values Strip */}
          <section aria-labelledby="values-heading" className="mt-12">
            <h2 id="values-heading" className="sr-only">
              Our Core Values
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {VALUES.map((val, idx) => {
                const Icon = val.icon
                return (
                  <motion.div
                    key={val.title}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.38, delay: idx * 0.06 }}
                    className="rounded-2xl border border-brand-900/10 bg-white/80 p-4 shadow-2xs backdrop-blur-sm"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-saffron-500/15 text-saffron-600">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-brand-950">{val.title}</h3>
                    <p className="font-devanagari text-xs text-brand-700">{val.marathi}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {val.text}
                    </p>
                  </motion.div>
                )
              })}
            </div>
          </section>

          {/* Visit & Khata CTA */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45 }}
            className="mt-12 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-6 text-center text-white shadow-xl shadow-brand-950/15 sm:p-10"
          >
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Visit us in Saikheda or check your khata
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-emerald-100/90 sm:text-base">
              {storeInfo.location} — transparent udhaari tracking built for every
              regular customer household.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/check"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-saffron-500 px-6 text-sm font-bold text-brand-950 shadow-md transition-colors hover:bg-amber-400"
              >
                <span>Check My Udhaari</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Owner Login</span>
              </Link>
            </div>
          </motion.section>
        </main>
      </PageTransition>
    </div>
  )
}
