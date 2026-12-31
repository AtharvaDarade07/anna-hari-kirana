import { formatDisplayDateTime, getTodayISTDateString } from './date.js'

const UTF8_BOM = '\uFEFF'
const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/

function escapeCsvCell(raw) {
  const str = String(raw)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Escape a text cell for CSV and neutralize spreadsheet formula-injection prefixes.
 */
function csvText(value) {
  if (value === null || value === undefined) return ''
  let str = String(value)
  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`
  }
  return escapeCsvCell(str)
}

/**
 * Format a numeric column cleanly without formula-prefix alteration.
 */
function csvNumber(value) {
  if (value === null || value === undefined || value === '') return ''
  const num = Number(value)
  if (!Number.isFinite(num)) return ''
  return num.toFixed(2)
}

function buildCSV(headers, rows) {
  const headerLine = headers.map(csvText).join(',')
  const bodyLines = rows.map((row) => row.join(','))
  return `${UTF8_BOM}${[headerLine, ...bodyLines].join('\r\n')}`
}

function triggerFileDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/**
 * Download customers list as an Excel-safe UTF-8 (with BOM) CSV file.
 */
export function downloadCustomersCSV(customers = [], filename) {
  const safeFilename = filename || `anna-hari-kirana-customers-${getTodayISTDateString()}.csv`
  const headers = [
    'ID',
    'Name',
    'Phone',
    'Note / Area',
    'Current Balance (INR)',
    'Last Transaction (IST)',
    'Status',
    'Created At (IST)',
  ]

  const rows = customers.map((c) => [
    csvText(c.id),
    csvText(c.name),
    csvText(c.phone),
    csvText(c.note ?? ''),
    csvNumber(c.current_balance),
    csvText(c.last_transaction_at ? formatDisplayDateTime(c.last_transaction_at) : ''),
    csvText(c.is_archived ? 'Archived' : 'Active'),
    csvText(c.created_at ? formatDisplayDateTime(c.created_at) : ''),
  ])

  const csv = buildCSV(headers, rows)
  triggerFileDownload(csv, safeFilename, 'text/csv;charset=utf-8;')
}

/**
 * Download transactions or a single-customer statement as an Excel-safe UTF-8 CSV file.
 */
export function downloadTransactionsCSV(transactions = [], filename) {
  const safeFilename = filename || `anna-hari-kirana-transactions-${getTodayISTDateString()}.csv`
  const headers = [
    'ID',
    'Date & Time (IST)',
    'Customer Name',
    'Customer Phone',
    'Type',
    'Amount (INR)',
    'Payment Mode',
    'Note',
    'Running Balance (INR)',
  ]

  const rows = transactions.map((t) => [
    csvText(t.id),
    csvText(t.occurred_at ? formatDisplayDateTime(t.occurred_at) : ''),
    csvText(t.customer_name ?? t.customers?.name ?? ''),
    csvText(t.customer_phone ?? t.customers?.phone ?? ''),
    csvText(t.type === 'credit' ? 'Credit Given' : t.type === 'payment' ? 'Payment Received' : t.type ?? ''),
    csvNumber(t.amount),
    csvText(t.payment_mode ?? ''),
    csvText(t.note ?? ''),
    csvNumber(t.running_balance),
  ])

  const csv = buildCSV(headers, rows)
  triggerFileDownload(csv, safeFilename, 'text/csv;charset=utf-8;')
}

/**
 * Download a full JSON backup containing customers and transactions.
 */
export function downloadFullJSONBackup({ customers = [], transactions = [] } = {}, filename) {
  const todayIST = getTodayISTDateString()
  const safeFilename = filename || `anna-hari-kirana-backup-${todayIST}.json`
  const payload = {
    app: 'anna-hari-kirana',
    storeName: 'Anna Hari Kirana',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    exportedDateIST: todayIST,
    customers,
    transactions,
  }
  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    safeFilename,
    'application/json;charset=utf-8;'
  )
}
