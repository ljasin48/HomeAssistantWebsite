export type ForecastPoint = {
  datetime: string | null
  condition: string
  temperatureF: number | null
  templowF: number | null
  precipitationProbability: number | null
  precipitation: number | null
  precipitationUnit: string | null
  humidity: number | null
  windSpeed: number | null
  type: 'hourly' | 'daily' | string
}

export type HourlyStripItem =
  | { kind: 'hour'; hour: ForecastPoint }
  | { kind: 'sunrise' | 'sunset'; at: string }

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

export async function fetchCalendar(options: {
  start: Date
  end: Date
  emptyCalendar?: boolean
}): Promise<DailyCalendar> {
  const params = new URLSearchParams({
    start: options.start.toISOString(),
    end: options.end.toISOString(),
  })
  if (options.emptyCalendar) params.set('calendar', 'empty')
  const response = await fetch(`/api/calendar?${params.toString()}`)
  if (!response.ok) {
    throw new Error('Unable to load calendar data')
  }
  return response.json() as Promise<DailyCalendar>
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

export function upcomingEvents(events: CalendarEvent[], limit = 3, now = new Date()): CalendarEvent[] {
  return remainingEvents(events, now)
    .slice()
    .sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime() || a.summary.localeCompare(b.summary))
    .slice(0, limit)
}

export function startOfLocalDay(value = new Date()): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate())
}

export function eventOccursOnDay(event: CalendarEvent, day: Date): boolean {
  const dayStart = startOfLocalDay(day)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)
  const start = eventStart(event)
  let end = eventEnd(event)
  if (event.allDay && end.getTime() <= start.getTime()) {
    end = new Date(start)
    end.setDate(end.getDate() + 1)
  }
  return start.getTime() < dayEnd.getTime() && end.getTime() > dayStart.getTime()
}

export function eventsOnDay(events: CalendarEvent[], day = new Date()): CalendarEvent[] {
  return events
    .filter((event) => eventOccursOnDay(event, day))
    .slice()
    .sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime() || a.summary.localeCompare(b.summary))
}

export function isEventToday(event: CalendarEvent, now = new Date()): boolean {
  return eventOccursOnDay(event, now)
}

export function monthGridDays(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(first)
  start.setDate(first.getDate() - first.getDay())
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return day
  })
}

export function formatMonthTitle(month: Date): string {
  return month.toLocaleDateString([], { month: 'long', year: 'numeric' })
}

export function startOfWeek(value: Date): Date {
  const day = startOfLocalDay(value)
  day.setDate(day.getDate() - day.getDay())
  return day
}

export function weekDays(value: Date): Date[] {
  const start = startOfWeek(value)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return day
  })
}

export function formatWeekTitle(value: Date): string {
  const days = weekDays(value)
  const start = days[0]
  const end = days[6]
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    const month = start.toLocaleDateString([], { month: 'short' })
    return `${month} ${start.getDate()} – ${end.getDate()}, ${end.getFullYear()}`
  }
  const startLabel = start.toLocaleDateString([], { month: 'short', day: 'numeric' })
  const endLabel = end.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
  return `${startLabel} – ${endLabel}`
}

export function formatDayTitle(value: Date): string {
  return value.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function shiftCalendarCursor(value: Date, view: 'month' | 'week' | 'day', delta: number): Date {
  if (view === 'month') {
    const next = new Date(value.getFullYear(), value.getMonth() + delta, 1)
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    next.setDate(Math.min(value.getDate(), lastDay))
    return next
  }
  const next = startOfLocalDay(value)
  next.setDate(next.getDate() + delta * (view === 'week' ? 7 : 1))
  return next
}

export function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return 'All day'
  return eventStart(event).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatEventWhen(event: CalendarEvent, now = new Date()): string {
  const time = formatEventTime(event)
  if (isEventToday(event, now)) return time
  const date = eventStart(event).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  return `${date} · ${time}`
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

export function hourlyWithSunEvents(
  hourly: ForecastPoint[],
  sunrise: string | null,
  sunset: string | null,
): HourlyStripItem[] {
  const hours = hourly
    .map((hour) => ({ hour, time: hour.datetime ? new Date(hour.datetime).getTime() : Number.NaN }))
    .filter((entry) => Number.isFinite(entry.time))
    .sort((a, b) => a.time - b.time)

  const events: Array<{ kind: 'sunrise' | 'sunset'; at: string; time: number }> = []
  for (const [kind, value] of [
    ['sunrise', sunrise],
    ['sunset', sunset],
  ] as const) {
    if (!value) continue
    const time = new Date(value).getTime()
    if (Number.isFinite(time)) events.push({ kind, at: value, time })
  }
  events.sort((a, b) => a.time - b.time)

  const items: HourlyStripItem[] = []
  let eventIndex = 0
  const hourMs = 60 * 60 * 1000
  const rangeStart = hours[0]?.time ?? Number.NEGATIVE_INFINITY
  const rangeEnd = hours.length > 0 ? hours[hours.length - 1].time + hourMs : Number.POSITIVE_INFINITY

  const takeEventsBefore = (limit: number) => {
    while (eventIndex < events.length && events[eventIndex].time < limit) {
      const event = events[eventIndex]
      if (event.time >= rangeStart && event.time < rangeEnd) {
        items.push({ kind: event.kind, at: event.at })
      }
      eventIndex += 1
    }
  }

  for (const entry of hours) {
    takeEventsBefore(entry.time)
    items.push({ kind: 'hour', hour: entry.hour })
  }
  takeEventsBefore(rangeEnd)

  for (const event of events) {
    if (!items.some((item) => item.kind === event.kind && item.at === event.at)) {
      items.push({ kind: event.kind, at: event.at })
    }
  }

  return items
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

const JOINED_CONDITIONS: Record<string, string> = {
  partlycloudy: 'partly cloudy',
  clearnight: 'clear night',
  lightningrainy: 'lightning rainy',
  snowyrainy: 'snowy rainy',
  windyvariant: 'windy variant',
}

export function formatCondition(condition: string): string {
  const trimmed = condition.trim()
  if (!trimmed) return condition
  const joinedKey = trimmed.toLowerCase().replace(/[-_\s]+/g, '')
  const words = (JOINED_CONDITIONS[joinedKey] ?? trimmed.toLowerCase().replace(/[-_]+/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
