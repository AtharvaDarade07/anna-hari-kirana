export default function BrandMark({ className = 'h-9 w-9', ariaHidden = true }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden={ariaHidden}
      role={ariaHidden ? undefined : 'img'}
      aria-label={ariaHidden ? undefined : 'Anna Hari Kirana emblem'}
    >
      <defs>
        <linearGradient id="ahk-emblem-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
        <linearGradient id="ahk-emblem-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {/* Rounded emerald shield */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#ahk-emblem-bg)" />
      {/* Subtle inner saffron-gold hairline border */}
      <rect
        x="5.5"
        y="5.5"
        width="53"
        height="53"
        rx="13"
        fill="none"
        stroke="url(#ahk-emblem-gold)"
        strokeOpacity="0.45"
        strokeWidth="1.25"
      />

      {/* Storefront awning crest */}
      <path
        d="M16 24.5L19.5 16h25l3.5 8.5c0 2.5-2 4.5-4.5 4.5-1.9 0-3.5-1.1-4.1-2.8a4.4 4.4 0 0 1-7.4 0 4.4 4.4 0 0 1-7.4 0C24 27.9 22.4 29 20.5 29c-2.5 0-4.5-2-4.5-4.5Z"
        fill="url(#ahk-emblem-gold)"
      />

      {/* Pillars & khata arch storefront */}
      <path
        d="M19 30.5v16a2 2 0 0 0 2 2h22a2 2 0 0 0 2-2v-16"
        fill="none"
        stroke="#fbfaf6"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27.5 48.5v-8.5a4.5 4.5 0 0 1 9 0v8.5"
        fill="#fbfaf6"
        fillOpacity="0.16"
        stroke="url(#ahk-emblem-gold)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Crisp baseline plinth */}
      <line
        x1="15.5"
        y1="48.5"
        x2="48.5"
        y2="48.5"
        stroke="#fbfaf6"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}
