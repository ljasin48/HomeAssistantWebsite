import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchTesla, type TeslaPayload } from '../lib/tesla'

export function useTesla(): {
  data: TeslaPayload | null
  error: string | null
  loading: boolean
  refreshing: boolean
  refresh: () => Promise<void>
} {
  const [data, setData] = useState<TeslaPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const requestId = useRef(0)
  const mounted = useRef(true)

  const load = useCallback(async (mode: 'initial' | 'poll' | 'refresh') => {
    const id = ++requestId.current
    const missing = new URLSearchParams(window.location.search).get('tesla') === 'missing'
    if (mode === 'refresh') setRefreshing(true)

    try {
      const payload = await fetchTesla({ missing })
      if (!mounted.current || id !== requestId.current) return
      setData(payload)
      setError(null)
    } catch {
      if (!mounted.current || id !== requestId.current) return
      setError('Tesla data is unavailable')
    } finally {
      if (!mounted.current) return
      if (id === requestId.current) setLoading(false)
      if (mode === 'refresh') setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void load('initial')
    const id = window.setInterval(() => {
      void load('poll')
    }, 10000)
    return () => {
      mounted.current = false
      requestId.current += 1
      window.clearInterval(id)
    }
  }, [load])

  const refresh = useCallback(async () => {
    await load('refresh')
  }, [load])

  return { data, error, loading, refreshing, refresh }
}
