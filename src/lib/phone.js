const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/

function roundMoney(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100
  return rounded === 0 ? 0 : rounded
}

/**
 * Normalize a pasted or typed Indian mobile number to 10 digits.
 * Handles +91, 0091, 910, leading 91 (12 digits), leading 0 (11 digits), spaces, and hyphens.
 */
export function normalizeIndianPhone(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '')

  if (digits.length === 14 && digits.startsWith('0091')) {
    digits = digits.slice(4)
  } else if (digits.length === 13 && digits.startsWith('910')) {
    digits = digits.slice(3)
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2)
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  return digits
}

/**
 * Check whether the normalized value is a valid 10-digit Indian mobile number.
 */
export function isValidIndianPhone(raw) {
  return INDIAN_PHONE_REGEX.test(normalizeIndianPhone(raw))
}

/**
 * Map a 10-digit Indian mobile number to the internal Supabase Auth email.
 */
export function phoneToAuthEmail(rawPhone) {
  const phone = normalizeIndianPhone(rawPhone)
  if (!INDIAN_PHONE_REGEX.test(phone)) {
    throw new Error('Invalid 10-digit Indian mobile number')
  }
  return `91${phone}@auth.annaharikirana.in`
}

/**
 * Format an amount in Indian Rupees (e.g. ₹1,250 or ₹1,250.50).
 */
export function formatINR(amount) {
  const safe = roundMoney(amount)
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return formatter.format(safe)
}

/**
 * Build a native phone dialer URL (tel:+91...).
 */
export function buildCallUrl(rawPhone) {
  const phone = normalizeIndianPhone(rawPhone)
  if (!INDIAN_PHONE_REGEX.test(phone)) return ''
  return `tel:+91${phone}`
}

/**
 * Build a WhatsApp click-to-chat URL (https://wa.me/91...).
 */
export function buildWhatsAppUrl(rawPhone, message = '') {
  const phone = normalizeIndianPhone(rawPhone)
  if (!INDIAN_PHONE_REGEX.test(phone)) return ''
  const encoded = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/91${phone}${encoded}`
}

function getPaymentModeLabel(paymentMode, lang) {
  const mode = String(paymentMode ?? '').toLowerCase()
  if (lang === 'en') {
    if (mode === 'upi') return 'UPI'
    if (mode === 'other') return 'Other'
    return 'Cash'
  }
  if (mode === 'upi') return 'UPI'
  if (mode === 'other') return 'इतर'
  return 'रोख'
}

function formatBalanceLine(balance, lang) {
  const bal = roundMoney(balance)
  if (lang === 'en') {
    if (bal > 0) return `Pending Udhaari Balance: ${formatINR(bal)}`
    if (bal < 0) return `Advance Balance: ${formatINR(Math.abs(bal))}`
    return `Current Balance: ${formatINR(0)} (Settled)`
  }
  if (bal > 0) return `एकूण बाकी उधारी: ${formatINR(bal)}`
  if (bal < 0) return `एकूण जमा शिल्लक (Advance): ${formatINR(Math.abs(bal))}`
  return `एकूण बाकी: ${formatINR(0)} (खाते पूर्णपणे चुकते)`
}

/**
 * Build a pre-filled Marathi ('mr') or English ('en') WhatsApp notification message.
 * Supports kind: 'credit' | 'payment' | 'reminder'.
 * Accurately handles positive pending balance, zero settled balance, and negative advance balance.
 */
export function buildNotificationMessage({
  kind,
  name,
  amount = 0,
  totalBalance = 0,
  note = '',
  paymentMode = 'cash',
  lang = 'mr',
  shareToken = '',
  accessCode = '',
} = {}) {
  const safeLang = lang === 'en' ? 'en' : 'mr'
  const customerName = String(name ?? '').trim() || (safeLang === 'en' ? 'Customer' : 'ग्राहक')
  const cleanNote = String(note ?? '').trim()
  const cleanToken = String(shareToken ?? '').trim()
  const cleanCode = String(accessCode ?? '').trim()
  const formattedAmount = formatINR(Math.abs(roundMoney(amount)))
  const balanceLine = formatBalanceLine(totalBalance, safeLang)
  const bal = roundMoney(totalBalance)

  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''
  const portalUrl = cleanToken ? `${origin}/c/${cleanToken}` : ''
  const portalLines =
    safeLang === 'en'
      ? [
          portalUrl ? `View your khata online: ${portalUrl}` : null,
          cleanCode ? `Khata Code (for /check): ${cleanCode}` : null,
        ].filter(Boolean)
      : [
          portalUrl ? `ऑनलाईन खाते पहा: ${portalUrl}` : null,
          cleanCode ? `खाते कोड: ${cleanCode}` : null,
        ].filter(Boolean)

  if (safeLang === 'en') {
    const greeting = `Namaskar ${customerName},`
    const footer = '— Anna Hari Kirana, Saikheda'

    if (kind === 'credit') {
      const lines = [
        greeting,
        `Udhaari entry added: ${formattedAmount}`,
        cleanNote ? `Note: ${cleanNote}` : null,
        balanceLine,
        ...portalLines,
        footer,
      ].filter(Boolean)
      return lines.join('\n')
    }

    if (kind === 'payment') {
      const modeLabel = getPaymentModeLabel(paymentMode, 'en')
      const lines = [
        greeting,
        `Payment received: ${formattedAmount} (${modeLabel})`,
        cleanNote ? `Note: ${cleanNote}` : null,
        balanceLine,
        ...portalLines,
        'Thank you!',
        footer,
      ].filter(Boolean)
      return lines.join('\n')
    }

    // reminder
    if (bal > 0) {
      return [
        greeting,
        `Gentle reminder from Anna Hari Kirana.`,
        balanceLine,
        ...portalLines,
        'Please clear it at your convenience. Thank you!',
        footer,
      ].join('\n')
    }
    if (bal < 0) {
      return [
        greeting,
        `Account update from Anna Hari Kirana.`,
        balanceLine,
        ...portalLines,
        'Thank you!',
        footer,
      ].join('\n')
    }
    return [
      greeting,
      `Account update from Anna Hari Kirana.`,
      balanceLine,
      ...portalLines,
      'Thank you for your prompt payments!',
      footer,
    ].join('\n')
  }

  // Marathi ('mr', default)
  const greeting = `नमस्कार ${customerName},`
  const footer = '— अण्णा हरी किराणा, सायखेडा'

  if (kind === 'credit') {
    const lines = [
      greeting,
      `उधारी नोंद: ${formattedAmount}`,
      cleanNote ? `तपशील: ${cleanNote}` : null,
      balanceLine,
      ...portalLines,
      footer,
    ].filter(Boolean)
    return lines.join('\n')
  }

  if (kind === 'payment') {
    const modeLabel = getPaymentModeLabel(paymentMode, 'mr')
    const lines = [
      greeting,
      `जमा रक्कम प्राप्त: ${formattedAmount} (${modeLabel})`,
      cleanNote ? `तपशील: ${cleanNote}` : null,
      balanceLine,
      ...portalLines,
      'धन्यवाद!',
      footer,
    ].filter(Boolean)
    return lines.join('\n')
  }

  // reminder
  if (bal > 0) {
    return [
      greeting,
      'अण्णा हरी किराणा कडून उधारीची नम्र आठवण.',
      balanceLine,
      ...portalLines,
      'कृपया आपल्या सोयीने रक्कम जमा करावी. धन्यवाद!',
      footer,
    ].join('\n')
  }
  if (bal < 0) {
    return [
      greeting,
      'अण्णा हरी किराणा — आपल्या खात्याचा तपशील.',
      balanceLine,
      ...portalLines,
      'धन्यवाद!',
      footer,
    ].join('\n')
  }
  return [
    greeting,
    'अण्णा हरी किराणा — आपल्या खात्याचा तपशील.',
    balanceLine,
    ...portalLines,
    'वेळेवर रक्कम जमा केल्याबद्दल धन्यवाद!',
    footer,
  ].join('\n')
}
