export type ForecastPoint = {
  datetime: string | null
  condition: string
  temperatureF: number | null
  templowF: number | null
  precipitationProbability: number | null
  humidity: number | null
  windSpeed: number | null
  type: 'hourly' | 'daily' | string
}

export type DailyWeather = {
  demo: boolean
  available: boolean
  source: 'demo' | 'home-assistant' | string
  entityId: string | null
  current: {
    condition: string
    temperatureF: number | null
    humidity: number | null
    windSpeedMph: number | null
    friendlyName: string
  }
  hourly: ForecastPoint[]
  daily: ForecastPoint[]
}

export type DailySun = {
  demo: boolean
  available: boolean
  sunrise: string | null
  sunset: string | null
  state: string | null
}

export type CalendarEvent = {
  id: string
  summary: string
  start: string
  end: string
  allDay: boolean
  location: string | null
  calendar: string
  entityId: string
}

export type DailyCalendar = {
  demo: boolean
  connected: boolean
  source: 'demo' | 'icloud' | 'home-assistant' | string
  reason: string
  entities: Array<{ entityId: string; name: string }>
  events: CalendarEvent[]
  setupHint: string | null
}

export type DailyPayload = {
  mode: 'demo' | 'live'
  weather: DailyWeather
  sun: DailySun
  calendar: DailyCalendar
}

export async function fetchDaily(options?: { emptyCalendar?: boolean }): Promise<DailyPayload> {
  const params = new URLSearchParams()
  if (options?.emptyCalendar) params.set('calendar', 'empty')
  const query = params.toString()
  const response = await fetch(`/api/daily${query ? `?${query}` : ''}`)
  if (!response.ok) {
    throw new Error('Unable to load daily data')
  }
  return response.json() as Promise<DailyPayload>
}

export function remainingEvents(events: CalendarEvent[], now = new Date()): CalendarEvent[] {
  return events.filter((event) => eventEnd(event).getTime() > now.getTime() || event.allDay)
}

export function nextEvent(events: CalendarEvent[], now = new Date()): CalendarEvent | null {
  const remaining = remainingEvents(events, now)
  const timed = remaining.find((event) => !event.allDay)
  return timed ?? remaining[0] ?? null
}

export function agendaAfter(events: CalendarEvent[], highlight: CalendarEvent | null, now = new Date()): CalendarEvent[] {
  return remainingEvents(events, now).filter((event) => event.id !== highlight?.id)
}

export function eventStart(event: CalendarEvent): Date {
  if (event.allDay && /^\d{4}-\d{2}-\d{2}$/.test(event.start)) {
    return new Date(`${event.start}T00:00:00`)
  }
  return new Date(event.start)
}

export function eventEnd(event: CalendarEvent): Date {
  if (event.allDay && /^\d{4}-\d{2}-\d{2}$/.test(event.end)) {
    return new Date(`${event.end}T00:00:00`)
  }
  return new Date(event.end)
}

export function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return 'All day'
  return eventStart(event).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatSunTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatHourLabel(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], { hour: 'numeric', hour12: true })
}

export function formatDayLabel(value: string | null, index: number): string {
  if (index === 0) return 'Today'
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString([], { weekday: 'short' })
}

export function formatWeekday(date: Date): string {
  return date.toLocaleDateString([], { weekday: 'long' })
}

export function formatLongDate(date: Date): string {
  return date.toLocaleDateString([], {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatCondition(condition: string): string {
  return condition
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}
