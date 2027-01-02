import { useEffect, useState } from 'react'
import { fetchCalendar, type DailyCalendar } from '../lib/daily'

export function useCalendar(start: Date, end: Date): {
  data: DailyCalendar | null
  error: string | null
  loading: boolean
} {
  const [data, setData] = useState<DailyCalendar | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const startMs = start.getTime()
  const endMs = end.getTime()

  useEffect(() => {
    let cancelled = false
    const emptyCalendar = new URLSearchParams(window.location.search).get('calendar') === 'empty'

    const load = async () => {
      try {
        const payload = await fetchCalendar({
          start: new Date(startMs),
          end: new Date(endMs),
          emptyCalendar,
        })
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Calendar data is unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    setLoading(true)
    void load()
    const id = window.setInterval(() => {
      void load()
    }, 5 * 60 * 1000)

    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [startMs, endMs])

  return { data, error, loading }
}
