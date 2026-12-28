import { useEffect, useState } from 'react'
import { fetchTesla, type TeslaPayload } from '../lib/tesla'

export function useTesla(): {
  data: TeslaPayload | null
  error: string | null
  loading: boolean
} {
  const [data, setData] = useState<TeslaPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const missing = new URLSearchParams(window.location.search).get('tesla') === 'missing'

    const load = async () => {
      try {
        const payload = await fetchTesla({ missing })
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Tesla data is unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  return { data, error, loading }
}
