import { useMemo, useState } from 'react'
import {
  eventsOnDay,
  formatDayTitle,
  formatEventTime,
  formatMonthTitle,
  formatWeekTitle,
  monthGridDays,
  shiftCalendarCursor,
  startOfLocalDay,
  weekDays,
  type CalendarEvent,
} from '../lib/daily'
import { useCalendar } from '../hooks/useCalendar'
import { CalendarIcon, IconChip } from './Icons'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const VIEWS = [
  { id: 'month', label: 'Monthly' },
  { id: 'week', label: 'Weekly' },
  { id: 'day', label: 'Daily' },
] as const

type CalendarView = (typeof VIEWS)[number]['id']

export function CalendarSection() {
  const today = startOfLocalDay()
  const [view, setView] = useState<CalendarView>('month')
  const [cursor, setCursor] = useState(today)
  const month = useMemo(() => new Date(cursor.getFullYear(), cursor.getMonth(), 1), [cursor])
  const monthDays = useMemo(() => monthGridDays(month), [month])
  const currentWeek = useMemo(() => weekDays(cursor), [cursor])
  const range = useMemo(() => visibleRange(view, monthDays, currentWeek, cursor), [view, monthDays, currentWeek, cursor])
  const calendar = useCalendar(range.start, range.end)
  const events = calendar.data?.events ?? []
  const title = view === 'month' ? formatMonthTitle(month) : view === 'week' ? formatWeekTitle(cursor) : formatDayTitle(cursor)

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden" aria-label="Calendar">
      <article className="dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-3">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <IconChip tone="violet" size="sm">
              <CalendarIcon className="h-5 w-5" />
            </IconChip>
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold tracking-[0.18em] text-violet-300 uppercase">Calendar</h2>
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  type="button"
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[20px] leading-6 text-slate-100"
                  onClick={() => setCursor((current) => shiftCalendarCursor(current, view, -1))}
                  aria-label="Previous period"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="truncate text-left text-[22px] font-semibold text-slate-50"
                  onClick={() => setCursor(today)}
                  aria-label="Return to today"
                >
                  {title}
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[20px] leading-6 text-slate-100"
                  onClick={() => setCursor((current) => shiftCalendarCursor(current, view, 1))}
                  aria-label="Next period"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {calendar.data?.demo ? (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[16px] font-medium tracking-wide text-amber-300">
                Demo calendar
              </span>
            ) : null}
            <div className="flex rounded-full border border-white/10 bg-black/20 p-0.5">
              {VIEWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-pressed={view === item.id}
                  className={`rounded-full px-2.5 py-1 text-[16px] font-medium ${
                    view === item.id ? 'bg-violet-400/20 text-violet-100' : 'text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {calendar.loading && !calendar.data ? (
          <p className="mt-3 text-[18px] text-slate-400">Loading calendar…</p>
        ) : null}
        {calendar.error ? <p className="mt-3 text-[18px] text-rose-300">{calendar.error}</p> : null}

        {view === 'month' ? (
          <MonthView
            month={month}
            today={today}
            selected={cursor}
            days={monthDays}
            events={events}
            onSelect={setCursor}
          />
        ) : null}
        {view === 'week' ? (
          <WeekView today={today} selected={cursor} days={currentWeek} events={events} onSelect={setCursor} />
        ) : null}
        {view === 'day' ? <DayView day={cursor} events={eventsOnDay(events, cursor)} /> : null}
      </article>
    </section>
  )
}

function visibleRange(view: CalendarView, monthDays: Date[], currentWeek: Date[], cursor: Date) {
  if (view === 'month') {
    const end = new Date(monthDays[monthDays.length - 1])
    end.setDate(end.getDate() + 1)
    return { start: monthDays[0], end }
  }
  if (view === 'week') {
    const end = new Date(currentWeek[6])
    end.setDate(end.getDate() + 1)
    return { start: currentWeek[0], end }
  }
  const start = startOfLocalDay(cursor)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

function MonthView({
  month,
  today,
  selected,
  days,
  events,
  onSelect,
}: {
  month: Date
  today: Date
  selected: Date
  days: Date[]
  events: CalendarEvent[]
  onSelect: (day: Date) => void
}) {
  return (
    <>
      <div className="mt-3 grid shrink-0 grid-cols-7 gap-1">
        {WEEKDAYS.map((day) => (
          <div key={day} className="px-1 text-center text-[15px] font-semibold tracking-wide text-slate-400 uppercase">
            {day}
          </div>
        ))}
      </div>
      <div className="mt-1 grid min-h-0 flex-1 grid-cols-7 grid-rows-6 gap-1 overflow-hidden">
        {days.map((day) => {
          const inMonth = day.getMonth() === month.getMonth()
          const isToday = day.getTime() === today.getTime()
          const isSelected = day.getTime() === selected.getTime()
          const dayEvents = eventsOnDay(events, day)
          return (
            <button
              key={`${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`}
              type="button"
              onClick={() => onSelect(day)}
              className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border px-1.5 py-1 text-left ${
                isToday
                  ? 'border-sky-400/40 bg-sky-400/10'
                  : isSelected
                    ? 'border-violet-400/30 bg-violet-400/10'
                    : inMonth
                      ? 'border-white/8 bg-black/20'
                      : 'border-transparent bg-black/10'
              }`}
            >
              <p className={`shrink-0 text-[15px] font-semibold tabular-nums ${inMonth ? 'text-slate-100' : 'text-slate-500'}`}>
                {day.getDate()}
              </p>
              <ul className="mt-0.5 min-h-0 flex-1 space-y-0.5 overflow-hidden">
                {dayEvents.slice(0, 2).map((event) => (
                  <li key={`${event.id}-${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`}>
                    <CalendarEventChip event={event} />
                  </li>
                ))}
                {dayEvents.length > 2 ? (
                  <li className="truncate text-[13px] leading-4 text-slate-400">+{dayEvents.length - 2} more</li>
                ) : null}
              </ul>
            </button>
          )
        })}
      </div>
    </>
  )
}

function WeekView({
  today,
  selected,
  days,
  events,
  onSelect,
}: {
  today: Date
  selected: Date
  days: Date[]
  events: CalendarEvent[]
  onSelect: (day: Date) => void
}) {
  return (
    <div className="mt-3 grid min-h-0 flex-1 grid-cols-7 gap-1.5 overflow-hidden">
      {days.map((day) => {
        const isToday = day.getTime() === today.getTime()
        const isSelected = day.getTime() === selected.getTime()
        const dayEvents = eventsOnDay(events, day)
        return (
          <button
            key={`${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`}
            type="button"
            onClick={() => onSelect(day)}
            className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border px-2 py-2 text-left ${
              isToday
                ? 'border-sky-400/40 bg-sky-400/10'
                : isSelected
                  ? 'border-violet-400/30 bg-violet-400/10'
                  : 'border-white/8 bg-black/20'
            }`}
          >
            <p className="shrink-0 text-[15px] font-semibold tracking-wide text-slate-400 uppercase">
              {WEEKDAYS[day.getDay()]}
            </p>
            <p className="shrink-0 text-[22px] font-semibold tabular-nums text-slate-50">{day.getDate()}</p>
            <ul className="mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto">
              {dayEvents.length === 0 ? (
                <li className="text-[14px] text-slate-500">No events</li>
              ) : (
                dayEvents.map((event) => (
                  <li key={`${event.id}-${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`} className="rounded-lg bg-violet-400/15 px-1.5 py-1">
                    <p className="text-[13px] text-violet-300">{formatEventTime(event)}</p>
                    <p className="text-[15px] leading-5 text-violet-50">{event.summary}</p>
                  </li>
                ))
              )}
            </ul>
          </button>
        )
      })}
    </div>
  )
}

function DayView({ day, events }: { day: Date; events: CalendarEvent[] }) {
  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden">
      {events.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-emerald-400/20 bg-emerald-400/8 px-4 py-4">
          <p className="text-[20px] font-medium text-slate-100">No events</p>
          <p className="mt-1 text-[16px] text-emerald-200/80">Nothing is scheduled for {formatDayTitle(day)}.</p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {events.map((event) => (
            <li key={event.id} className="dash-tile flex items-start justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[20px] font-medium text-slate-100">{event.summary}</p>
                <p className="truncate text-[16px] text-slate-500">{event.location || event.calendar}</p>
              </div>
              <span className="shrink-0 text-[16px] font-medium text-amber-300 tabular-nums">{formatEventTime(event)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function CalendarEventChip({ event }: { event: CalendarEvent }) {
  return (
    <p className="truncate rounded-md bg-violet-400/15 px-1 py-0.5 text-[13px] leading-4 text-violet-100">
      <span className="text-violet-300">{formatEventTime(event)}</span> {event.summary}
    </p>
  )
}
