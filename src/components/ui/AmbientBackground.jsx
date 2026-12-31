export default function AmbientBackground({ className = '' }) {
  return (
    <div
      className={`ahk-ambient no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {/* Top-left emerald glow */}
      <div
        className="ahk-blob-a absolute -left-24 -top-24 h-[26rem] w-[26rem] rounded-full opacity-30 blur-3xl sm:h-[34rem] sm:w-[34rem]"
        style={{
          background:
            'radial-gradient(circle, rgba(5,150,105,0.42) 0%, rgba(6,78,59,0.14) 55%, rgba(251,250,246,0) 75%)',
        }}
      />
      {/* Bottom-right warm saffron-gold glow */}
      <div
        className="ahk-blob-b absolute -bottom-28 -right-24 h-[24rem] w-[24rem] rounded-full opacity-35 blur-3xl sm:h-[32rem] sm:w-[32rem]"
        style={{
          background:
            'radial-gradient(circle, rgba(245,158,11,0.34) 0%, rgba(217,119,6,0.12) 50%, rgba(251,250,246,0) 74%)',
        }}
      />
    </div>
  )
}
