import { useEffect, useRef, useState } from 'react'
import {
  fetchStockSettings,
  fetchStocks,
  saveStockRange,
  saveStockSettings,
  type StockRange,
  type StocksPayload,
} from '../lib/stocks'

const POLL_MS = 60_000
const SETTINGS_POLL_MS = 2000

export function useStocks(): {
  data: StocksPayload | null
  error: string | null
  loading: boolean
  range: StockRange
  setRange: (range: StockRange) => void
  saveTickers: (tickers: string[]) => Promise<void>
} {
  const [range, setRangeState] = useState<StockRange>('day')
  const [settingsReady, setSettingsReady] = useState(false)
  const [tickerKey, setTickerKey] = useState('')
  const [data, setData] = useState<StocksPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const savingRef = useRef(false)
  const rangeRef = useRef(range)
  const tickerKeyRef = useRef(tickerKey)
  rangeRef.current = range
  tickerKeyRef.current = tickerKey

  useEffect(() => {
    let cancelled = false

    const loadSettings = async () => {
      try {
        const settings = await fetchStockSettings()
        if (cancelled || savingRef.current) return
        if (settings.range !== rangeRef.current) setRangeState(settings.range)
        const nextKey = settings.tickers.join(',')
        if (nextKey !== tickerKeyRef.current) setTickerKey(nextKey)
        setSettingsReady(true)
      } catch {
        if (!cancelled) setSettingsReady(true)
      }
    }

    void loadSettings()
    const id = window.setInterval(() => {
      void loadSettings()
    }, SETTINGS_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    if (!settingsReady) return
    let cancelled = false

    const load = async () => {
      try {
        const payload = await fetchStocks(range)
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Stocks are unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    setLoading(true)
    void load()
    const id = window.setInterval(() => {
      void load()
    }, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [range, settingsReady, tickerKey])

  const setRange = (next: StockRange) => {
    setRangeState(next)
    savingRef.current = true
    void saveStockRange(next)
      .catch(() => undefined)
      .finally(() => {
        savingRef.current = false
      })
  }

  const saveTickers = async (tickers: string[]) => {
    savingRef.current = true
    try {
      const settings = await saveStockSettings(
        tickers.filter((ticker) => ticker !== 'DIA' && ticker !== 'SPY' && ticker !== '^DJI' && ticker !== '^GSPC'),
      )
      setTickerKey(settings.tickers.join(','))
      const payload = await fetchStocks(rangeRef.current)
      setData(payload)
      setError(null)
    } finally {
      savingRef.current = false
    }
  }

  return { data, error, loading, range, setRange, saveTickers }
}
