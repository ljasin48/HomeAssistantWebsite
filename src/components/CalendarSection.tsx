import { useMemo, useState } from 'react'
import {
  eventsOnDay,
  formatEventTime,
  formatMonthTitle,
  monthGridDays,
  startOfLocalDay,
  type CalendarEvent,
} from '../lib/daily'
import { useCalendar } from '../hooks/useCalendar'
import { CalendarIcon, IconChip } from './Icons'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function CalendarSection() {
  const today = startOfLocalDay()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const days = useMemo(() => monthGridDays(month), [month])
  const rangeStart = days[0]
  const rangeEnd = useMemo(() => {
    const end = new Date(days[days.length - 1])
    end.setDate(end.getDate() + 1)
    return end
  }, [days])
  const calendar = useCalendar(rangeStart, rangeEnd)
  const events = calendar.data?.events ?? []

  const shiftMonth = (delta: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1))
  }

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
              <p className="text-[22px] font-semibold text-slate-50">{formatMonthTitle(month)}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {calendar.data?.demo ? (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[16px] font-medium tracking-wide text-amber-300">
                Demo calendar
              </span>
            ) : null}
            <button
              type="button"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[16px] text-slate-100"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              Previous
            </button>
            <button
              type="button"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[16px] text-slate-100"
              onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}
            >
              Today
            </button>
            <button
              type="button"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[16px] text-slate-100"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              Next
            </button>
          </div>
        </div>

        {calendar.loading && !calendar.data ? (
          <p className="mt-3 text-[18px] text-slate-400">Loading calendar…</p>
        ) : null}
        {calendar.error ? <p className="mt-3 text-[18px] text-rose-300">{calendar.error}</p> : null}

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
            const dayEvents = eventsOnDay(events, day)
            return (
              <div
                key={`${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`}
                className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border px-1.5 py-1 ${
                  isToday
                    ? 'border-sky-400/40 bg-sky-400/10'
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
              </div>
            )
          })}
        </div>
      </article>
    </section>
  )
}

function CalendarEventChip({ event }: { event: CalendarEvent }) {
  return (
    <p className="truncate rounded-md bg-violet-400/15 px-1 py-0.5 text-[13px] leading-4 text-violet-100">
      <span className="text-violet-300">{formatEventTime(event)}</span> {event.summary}
    </p>
  )
}
