export type CryptoRange = 'day' | 'month' | 'year' | 'ytd'

export type CryptoPoint = {
  t: string
  c: number
}

export type CryptoQuote = {
  symbol: string
  label: string
  name: string
  price: number | null
  change: number | null
  changePct: number | null
  points: CryptoPoint[]
  error: string | null
}

export type CryptoPayload = {
  range: CryptoRange
  coins: string[]
  quotes: CryptoQuote[]
}

export const CRYPTO_RANGES: { id: CryptoRange; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'ytd', label: 'YTD' },
]

export async function fetchCrypto(range: CryptoRange): Promise<CryptoPayload> {
  const response = await fetch(`/api/crypto?range=${encodeURIComponent(range)}`)
  if (!response.ok) throw new Error('Unable to load crypto')
  return parseCryptoPayload(await response.json(), range)
}

export type CryptoSettings = {
  saved: boolean
  coins: string[]
  range: CryptoRange
}

export async function fetchCryptoSettings(): Promise<CryptoSettings> {
  const response = await fetch('/api/crypto/settings')
  if (!response.ok) throw new Error('Unable to load coins')
  return parseCryptoSettings(await response.json())
}

export async function saveCryptoSettings(coins: string[]): Promise<CryptoSettings> {
  return putCryptoSettings({ coins })
}

export async function saveCryptoRange(range: CryptoRange): Promise<CryptoSettings> {
  return putCryptoSettings({ range })
}

async function putCryptoSettings(body: { coins?: string[]; range?: CryptoRange }): Promise<CryptoSettings> {
  const response = await fetch('/api/crypto/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Unable to save coins')
  return parseCryptoSettings(await response.json())
}

function parseCryptoSettings(payload: unknown): CryptoSettings {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const coins = Array.isArray(record.coins) ? record.coins.filter((coin): coin is string => typeof coin === 'string') : []
  return {
    saved: record.saved === true,
    coins,
    range: isCryptoRange(record.range) ? record.range : 'day',
  }
}

export function formatCryptoPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  const digits = value >= 100 ? 2 : value >= 1 ? 3 : 6
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: digits })
}

export function formatCryptoChange(change: number | null, changePct: number | null): string {
  if (changePct === null || !Number.isFinite(changePct)) {
    if (change === null || !Number.isFinite(change)) return '—'
  }
  const pct = changePct === null || !Number.isFinite(changePct) ? '' : `${changePct > 0 ? '+' : ''}${changePct.toFixed(2)}%`
  return pct || '—'
}

function parseCryptoPayload(payload: unknown, range: CryptoRange): CryptoPayload {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const coins = Array.isArray(record.coins) ? record.coins.filter((coin): coin is string => typeof coin === 'string') : []
  const quotes = Array.isArray(record.quotes)
    ? record.quotes.map(parseQuote).filter((quote): quote is CryptoQuote => Boolean(quote))
    : []
  return {
    range: isCryptoRange(record.range) ? record.range : range,
    coins,
    quotes,
  }
}

function parseQuote(value: unknown): CryptoQuote | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.symbol !== 'string') return null
  const points = Array.isArray(record.points)
    ? record.points
        .map((point) => {
          if (!point || typeof point !== 'object') return null
          const row = point as Record<string, unknown>
          const close = Number(row.c)
          if (typeof row.t !== 'string' || !Number.isFinite(close)) return null
          return { t: row.t, c: close }
        })
        .filter((point): point is CryptoPoint => Boolean(point))
    : []
  return {
    symbol: record.symbol,
    label: typeof record.label === 'string' ? record.label : record.symbol,
    name: typeof record.name === 'string' ? record.name : record.symbol,
    price: finiteOrNull(record.price),
    change: finiteOrNull(record.change),
    changePct: finiteOrNull(record.changePct),
    points,
    error: typeof record.error === 'string' ? record.error : null,
  }
}

function isCryptoRange(value: unknown): value is CryptoRange {
  return value === 'day' || value === 'month' || value === 'year' || value === 'ytd'
}

function finiteOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}
