export type StockRange = 'day' | 'month' | 'year' | 'ytd'

export type StockPoint = {
  t: string
  c: number
}

export type StockQuote = {
  symbol: string
  label: string
  name: string
  price: number | null
  change: number | null
  changePct: number | null
  points: StockPoint[]
  error: string | null
}

export type StocksPayload = {
  configured: boolean
  setupHint: string | null
  range: StockRange
  tickers: string[]
  quotes: StockQuote[]
}

export type StockSettings = {
  saved: boolean
  tickers: string[]
  range: StockRange
}

export const STOCK_RANGES: { id: StockRange; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'ytd', label: 'YTD' },
]

export async function fetchStocks(range: StockRange): Promise<StocksPayload> {
  const response = await fetch(`/api/stocks?range=${encodeURIComponent(range)}`)
  if (!response.ok) throw new Error('Unable to load stocks')
  return parseStocksPayload(await response.json(), range)
}

export async function fetchStockSettings(): Promise<StockSettings> {
  const response = await fetch('/api/stocks/settings')
  if (!response.ok) throw new Error('Unable to load tickers')
  return parseStockSettings(await response.json())
}

export async function saveStockSettings(tickers: string[]): Promise<StockSettings> {
  return putStockSettings({ tickers })
}

export async function saveStockRange(range: StockRange): Promise<StockSettings> {
  return putStockSettings({ range })
}

async function putStockSettings(body: { tickers?: string[]; range?: StockRange }): Promise<StockSettings> {
  const response = await fetch('/api/stocks/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Unable to save tickers')
  return parseStockSettings(await response.json())
}

export function formatStockPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export function formatStockChange(change: number | null, changePct: number | null): string {
  if (change === null || !Number.isFinite(change)) return '—'
  const sign = change > 0 ? '+' : ''
  const pct = changePct === null || !Number.isFinite(changePct) ? '' : ` (${sign}${changePct.toFixed(2)}%)`
  return `${sign}${change.toFixed(2)}${pct}`
}

function parseStocksPayload(payload: unknown, range: StockRange): StocksPayload {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const tickers = Array.isArray(record.tickers)
    ? record.tickers.filter((ticker): ticker is string => typeof ticker === 'string')
    : []
  const quotes = Array.isArray(record.quotes) ? record.quotes.map(parseQuote).filter((quote): quote is StockQuote => Boolean(quote)) : []
  return {
    configured: record.configured === true,
    setupHint: typeof record.setupHint === 'string' ? record.setupHint : null,
    range: isStockRange(record.range) ? record.range : range,
    tickers,
    quotes,
  }
}

function parseQuote(value: unknown): StockQuote | null {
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
        .filter((point): point is StockPoint => Boolean(point))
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

function parseStockSettings(payload: unknown): StockSettings {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const tickers = Array.isArray(record.tickers)
    ? record.tickers.filter((ticker): ticker is string => typeof ticker === 'string')
    : []
  return {
    saved: record.saved === true,
    tickers,
    range: isStockRange(record.range) ? record.range : 'day',
  }
}

function isStockRange(value: unknown): value is StockRange {
  return value === 'day' || value === 'month' || value === 'year' || value === 'ytd'
}

function finiteOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}
