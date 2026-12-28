import { useEffect, useState } from 'react'
import { fetchDaily, type DailyPayload } from '../lib/daily'

export function useDaily(): {
  data: DailyPayload | null
  error: string | null
  loading: boolean
} {
  const [data, setData] = useState<DailyPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const emptyCalendar = new URLSearchParams(window.location.search).get('calendar') === 'empty'

    const load = async () => {
      try {
        const payload = await fetchDaily({ emptyCalendar })
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Daily data is unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    const id = window.setInterval(() => {
      void load()
    }, 5 * 60 * 1000)

    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  return { data, error, loading }
}
