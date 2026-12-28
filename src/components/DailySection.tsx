import {
  agendaAfter,
  formatCondition,
  formatDayLabel,
  formatEventTime,
  formatHourLabel,
  formatLongDate,
  formatSunTime,
  formatWeekday,
  nextEvent,
  type CalendarEvent,
  type DailyPayload,
} from '../lib/daily'
import { formatTemperatureF } from '../lib/weather'
import { WeatherIcon } from './WeatherIcon'

type DailySectionProps = {
  data: DailyPayload | null
  error: string | null
  loading: boolean
}

export function DailySection({ data, error, loading }: DailySectionProps) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 sm:px-7 sm:py-6" aria-label="Daily">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#38bdf8] uppercase">
            {formatWeekday(new Date())}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-100 sm:text-xl">{formatLongDate(new Date())}</h2>
        </div>
        {data?.calendar.demo ? (
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-amber-300">
            Demo calendar
          </span>
        ) : null}
      </div>

      {loading ? <p className="text-sm text-slate-400">Loading daily conditions…</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      {data ? (
        <div className="grid min-w-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <WeatherPanel data={data} />
          <CalendarPanel data={data} />
        </div>
      ) : null}
    </section>
  )
}

function WeatherPanel({ data }: { data: DailyPayload }) {
  const { weather, sun } = data

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <article className="min-w-0 rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3 text-[#38bdf8]">
            <WeatherIcon condition={weather.current.condition} className="h-12 w-12 shrink-0" />
            <div>
              <p className="text-4xl font-semibold tracking-tight text-slate-50 tabular-nums sm:text-5xl">
                {formatTemperatureF(weather.current.temperatureF)}
              </p>
              <p className="mt-1 text-sm text-slate-300">{formatCondition(weather.current.condition)}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:gap-x-6 sm:text-right">
            <Metric label="Humidity" value={weather.current.humidity === null ? '—' : `${Math.round(weather.current.humidity)}%`} />
            <Metric
              label="Wind"
              value={weather.current.windSpeedMph === null ? '—' : `${Math.round(weather.current.windSpeedMph)} mph`}
            />
            <Metric label="Sunrise" value={formatSunTime(sun.sunrise)} />
            <Metric label="Sunset" value={formatSunTime(sun.sunset)} />
          </dl>
        </div>
        {weather.demo ? (
          <p className="mt-4 text-xs text-amber-300/90">Demo weather · Home Assistant is not connected</p>
        ) : (
          <p className="mt-4 text-xs text-slate-500">{weather.current.friendlyName}</p>
        )}
      </article>

      <article className="min-w-0 rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-4 sm:p-5">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Hourly</h3>
        <div className="hourly-scroll mt-3 flex max-w-full gap-2 overflow-x-auto pb-1">
          {weather.hourly.length === 0 ? (
            <p className="text-sm text-slate-400">Hourly forecast unavailable</p>
          ) : (
            weather.hourly.map((hour) => (
              <div
                key={hour.datetime ?? hour.condition}
                className="flex min-w-[4.4rem] flex-col items-center gap-1 rounded-xl border border-white/5 bg-black/20 px-2 py-2"
              >
                <span className="text-[11px] text-slate-400">{formatHourLabel(hour.datetime)}</span>
                <WeatherIcon condition={hour.condition} className="h-5 w-5 text-[#38bdf8]" />
                <span className="text-sm font-medium text-slate-100 tabular-nums">
                  {formatTemperatureF(hour.temperatureF)}
                </span>
              </div>
            ))
          )}
        </div>
      </article>

      <article className="min-w-0 rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-4 sm:p-5">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Daily forecast</h3>
        <ul className="mt-3 divide-y divide-white/5">
          {weather.daily.length === 0 ? (
            <li className="py-2 text-sm text-slate-400">Daily forecast unavailable</li>
          ) : (
            weather.daily.map((day, index) => (
              <li key={day.datetime ?? index} className="flex items-center justify-between gap-3 py-2.5">
                <span className="w-16 text-sm text-slate-300">{formatDayLabel(day.datetime, index)}</span>
                <span className="flex min-w-0 flex-1 items-center gap-2 text-[#38bdf8]">
                  <WeatherIcon condition={day.condition} className="h-4 w-4 shrink-0" />
                  <span className="truncate text-sm text-slate-300">{formatCondition(day.condition)}</span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-slate-100">
                  {formatTemperatureF(day.temperatureF)}
                  <span className="text-slate-500"> / {formatTemperatureF(day.templowF)}</span>
                </span>
              </li>
            ))
          )}
        </ul>
      </article>
    </div>
  )
}

function CalendarPanel({ data }: { data: DailyPayload }) {
  const highlight = nextEvent(data.calendar.events)
  const agenda = agendaAfter(data.calendar.events, highlight)
  const empty = data.calendar.events.length === 0
  const doneForToday = !empty && !highlight && agenda.length === 0

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-4 sm:p-5">
      <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Today</h3>

      {empty ? (
        <div className="mt-6 flex flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-8">
          <p className="text-base font-medium text-slate-100">No events left today</p>
          <p className="mt-2 text-sm text-slate-400">The rest of the day is clear.</p>
        </div>
      ) : (
        <>
          {highlight ? <NextEventCard event={highlight} /> : null}
          {doneForToday ? (
            <p className="mt-4 text-sm text-slate-400">No events left today. Earlier events are listed below.</p>
          ) : null}
          <div className="mt-5">
            <h4 className="text-[11px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
              {doneForToday ? 'Today’s events' : 'Rest of the day'}
            </h4>
            {(doneForToday ? data.calendar.events : agenda).length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">Nothing else scheduled after this.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {(doneForToday ? data.calendar.events : agenda).map((event) => (
                  <li
                    key={event.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/5 bg-black/20 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{event.summary}</p>
                      <p className="truncate text-xs text-slate-500">
                        {event.location || event.calendar}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#f5a623] tabular-nums">
                      {formatEventTime(event)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {data.calendar.setupHint ? (
        <p className="mt-5 break-words text-xs leading-5 text-slate-500">{data.calendar.setupHint}</p>
      ) : null}
    </article>
  )
}

function NextEventCard({ event }: { event: CalendarEvent }) {
  return (
    <div className="mt-4 rounded-xl border border-[rgba(245,166,35,0.28)] bg-[rgba(245,166,35,0.08)] px-4 py-4">
      <p className="text-[11px] font-semibold tracking-[0.16em] text-[#f5a623] uppercase">Next event</p>
      <p className="mt-2 text-lg font-semibold text-slate-50">{event.summary}</p>
      <p className="mt-1 text-sm text-amber-200/90 tabular-nums">{formatEventTime(event)}</p>
      <p className="mt-1 text-xs text-slate-400">{event.location || event.calendar}</p>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="text-sm font-medium text-slate-100 tabular-nums">{value}</dd>
    </div>
  )
}
