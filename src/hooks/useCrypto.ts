import { useEffect, useRef, useState } from 'react'
import {
  fetchCrypto,
  fetchCryptoSettings,
  saveCryptoRange,
  saveCryptoSettings,
  type CryptoPayload,
  type CryptoRange,
} from '../lib/crypto'

const POLL_MS = 60_000
const SETTINGS_POLL_MS = 2000

export function useCrypto(): {
  data: CryptoPayload | null
  error: string | null
  loading: boolean
  range: CryptoRange
  setRange: (range: CryptoRange) => void
  saveCoins: (coins: string[]) => Promise<void>
} {
  const [range, setRangeState] = useState<CryptoRange>('day')
  const [settingsReady, setSettingsReady] = useState(false)
  const [coinKey, setCoinKey] = useState('')
  const [data, setData] = useState<CryptoPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const savingRef = useRef(false)
  const rangeRef = useRef(range)
  const coinKeyRef = useRef(coinKey)
  rangeRef.current = range
  coinKeyRef.current = coinKey

  useEffect(() => {
    let cancelled = false

    const loadSettings = async () => {
      try {
        const settings = await fetchCryptoSettings()
        if (cancelled || savingRef.current) return
        if (settings.range !== rangeRef.current) setRangeState(settings.range)
        const nextKey = settings.coins.join(',')
        if (nextKey !== coinKeyRef.current) setCoinKey(nextKey)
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
        const payload = await fetchCrypto(range)
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Crypto is unavailable')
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
  }, [range, settingsReady, coinKey])

  const setRange = (next: CryptoRange) => {
    setRangeState(next)
    savingRef.current = true
    void saveCryptoRange(next)
      .catch(() => undefined)
      .finally(() => {
        savingRef.current = false
      })
  }

  const saveCoins = async (coins: string[]) => {
    savingRef.current = true
    try {
      const settings = await saveCryptoSettings(coins)
      setCoinKey(settings.coins.join(','))
      const payload = await fetchCrypto(rangeRef.current)
      setData(payload)
      setError(null)
    } finally {
      savingRef.current = false
    }
  }

  return { data, error, loading, range, setRange, saveCoins }
}
