import { useEffect, useState } from 'react'

export function useClock(): string {
  const [now, setNow] = useState(() => formatClock(new Date()))

  useEffect(() => {
    const tick = () => setNow(formatClock(new Date()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  return now
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}
