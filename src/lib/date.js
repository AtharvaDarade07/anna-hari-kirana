const IST_TIMEZONE = 'Asia/Kolkata'
const IST_OFFSET = '+05:30'
const DATE_STR_REGEX = /^\d{4}-\d{2}-\d{2}$/
const DATETIME_LOCAL_REGEX = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)$/

function getPartMap(date, options) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    ...options,
  })
  return formatter.formatToParts(date).reduce((acc, part) => {
    if (part.type !== 'literal') acc[part.type] = part.value
    return acc
  }, {})
}

function parseValidDate(isoString) {
  if (!isoString) return null
  const date = isoString instanceof Date ? isoString : new Date(isoString)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Return today's date string in IST (Asia/Kolkata) as YYYY-MM-DD.
 */
export function getTodayISTDateString() {
  const parts = getPartMap(new Date(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return `${parts.year}-${parts.month}-${parts.day}`
}

/**
 * Return exact IST day start and end ISO timestamps for a YYYY-MM-DD date string.
 */
export function getISTDayBounds(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_STR_REGEX.test(dateStr)) {
    throw new Error(`Invalid date string "${dateStr}". Expected YYYY-MM-DD.`)
  }
  return {
    startISO: `${dateStr}T00:00:00${IST_OFFSET}`,
    endISO: `${dateStr}T23:59:59.999${IST_OFFSET}`,
  }
}

/**
 * Format an ISO timestamp as a readable date in IST (e.g. "31 Dec 2026").
 */
export function formatDisplayDate(isoString) {
  const date = parseValidDate(isoString)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Format an ISO timestamp as a readable date and time in IST (e.g. "31 Dec 2026, 5:03 pm").
 */
export function formatDisplayDateTime(isoString) {
  const date = parseValidDate(isoString)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

/**
 * Convert an ISO timestamp to a `datetime-local` input value (YYYY-MM-DDTHH:mm) in IST.
 */
export function toDateTimeLocalInput(isoString) {
  const date = parseValidDate(isoString)
  if (!date) return ''
  const parts = getPartMap(date, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

/**
 * Convert an IST `datetime-local` input string (YYYY-MM-DDTHH:mm) to a UTC ISO string.
 */
export function fromDateTimeLocalInput(localStr) {
  if (typeof localStr !== 'string') return ''
  const trimmed = localStr.trim()
  if (!DATETIME_LOCAL_REGEX.test(trimmed)) return ''
  const withSeconds = trimmed.length === 16 ? `${trimmed}:00` : trimmed
  const parsed = new Date(`${withSeconds}${IST_OFFSET}`)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toISOString()
}
