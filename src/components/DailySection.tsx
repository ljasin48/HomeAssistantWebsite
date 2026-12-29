import type { ReactNode } from 'react'
import type { ClimatePayload } from '../lib/climate'
import {
  formatCondition,
  formatDayLabel,
  formatEventWhen,
  formatHourLabel,
  formatSunTime,
  hourlyWithSunEvents,
  upcomingEvents,
  type CalendarEvent,
  type DailyPayload,
  type ForecastPoint,
} from '../lib/daily'
import { formatTemperatureF } from '../lib/weather'
import { useCrypto } from '../hooks/useCrypto'
import { useNews } from '../hooks/useNews'
import { useStocks } from '../hooks/useStocks'
import { CryptoWidget } from './CryptoWidget'
import { EcobeeWidget } from './EcobeeWidget'
import { NewsWidget } from './NewsWidget'
import { StocksWidget } from './StocksWidget'
import {
  CalendarIcon,
  ClockIcon,
  HumidityIcon,
  IconChip,
  SunriseIcon,
  SunsetIcon,
  WindIcon,
} from './Icons'
import {
  previewWeatherCondition,
  WeatherIcon,
  weatherCardClass,
  weatherCardMood,
  weatherChipTone,
  weatherTone,
} from './WeatherIcon'

type DailySectionProps = {
  data: DailyPayload | null
  error: string | null
  loading: boolean
  climate: ClimatePayload | null
  climateError: string | null
  climateLoading: boolean
  climateBusy: boolean
  onClimateNudge: (direction: -1 | 1) => void
  onClimatePreset: (preset: string) => void
  onClimateHvacMode: (hvacMode: string) => void
  onClimateFanMode: (fanMode: string) => void
}

export function DailySection({
  data,
  error,
  loading,
  climate,
  climateError,
  climateLoading,
  climateBusy,
  onClimateNudge,
  onClimatePreset,
  onClimateHvacMode,
  onClimateFanMode,
}: DailySectionProps) {
  const stocks = useStocks()
  const news = useNews()
  const crypto = useCrypto()

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden" aria-label="Daily">
      {loading ? <p className="shrink-0 text-sm text-slate-400">Loading daily conditions…</p> : null}
      {error ? <p className="shrink-0 text-sm text-rose-300">{error}</p> : null}

      <div className="grid min-h-0 min-w-0 flex-1 items-stretch gap-2 overflow-hidden grid-cols-[minmax(0,0.92fr)_minmax(0,1.18fr)_minmax(220px,0.9fr)]">
        {data ? <CalendarPanel data={data} /> : <article className="dash-card min-h-[12rem] p-3" />}
        {data ? <WeatherForecastPanel data={data} /> : <article className="dash-card min-h-[12rem] p-3" />}
        <EcobeeWidget
          data={climate}
          error={climateError}
          loading={climateLoading}
          busy={climateBusy}
          onNudge={onClimateNudge}
          onPreset={onClimatePreset}
          onHvacMode={onClimateHvacMode}
          onFanMode={onClimateFanMode}
        />
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 items-stretch gap-2 overflow-hidden grid-cols-[minmax(0,0.92fr)_minmax(0,1.18fr)_minmax(220px,0.9fr)]">
        <NewsWidget data={news.data} error={news.error} loading={news.loading} tab={news.tab} onTab={news.setTab} />
        <StocksWidget
          data={stocks.data}
          error={stocks.error}
          loading={stocks.loading}
          range={stocks.range}
          onRange={stocks.setRange}
          onSaveTickers={stocks.saveTickers}
        />
        <CryptoWidget
          data={crypto.data}
          error={crypto.error}
          loading={crypto.loading}
          range={crypto.range}
          onRange={crypto.setRange}
          onSaveCoins={crypto.saveCoins}
        />
      </div>
    </section>
  )
}

function WeatherForecastPanel({ data }: { data: DailyPayload }) {
  const { weather, sun } = data
  const preview = previewWeatherCondition(new URLSearchParams(window.location.search).get('weather'))
  const condition = preview ?? weather.current.condition
  const tone = weatherTone(condition)
  const mood = weatherCardMood(condition)
  const hourlyItems = hourlyWithSunEvents(weather.hourly, sun.sunrise, sun.sunset)
  const today = weather.daily[0]
  const todayHigh = today?.temperatureF ?? null
  const todayLow = today?.templowF ?? null

  return (
    <article
      className={`dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-3 ${weatherCardClass(condition)}`}
      aria-label="Weather"
      data-weather={mood}
      data-condition={condition}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <IconChip tone={weatherChipTone(condition)} size="lg">
            <WeatherIcon condition={condition} className={`h-6 w-6 ${tone}`} />
          </IconChip>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-semibold tracking-tight text-slate-50 tabular-nums lg:text-3xl">
                {formatTemperatureF(weather.current.temperatureF)}
              </p>
              <div className="flex flex-col text-[11px] leading-4 tabular-nums text-slate-200" data-today-high-low="">
                <span data-today-high={todayHigh ?? ''}>High {formatTemperatureF(todayHigh)}</span>
                <span data-today-low={todayLow ?? ''}>Low {formatTemperatureF(todayLow)}</span>
              </div>
            </div>
            <p className={`text-xs font-medium ${tone}`}>{formatCondition(condition)}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-1.5">
          <Metric
            icon={<HumidityIcon className="h-3.5 w-3.5" />}
            tone="cyan"
            label="Humidity"
            value={weather.current.humidity === null ? '—' : `${Math.round(weather.current.humidity)}%`}
          />
          <Metric
            icon={<WindIcon className="h-3.5 w-3.5" />}
            tone="slate"
            label="Wind"
            value={weather.current.windSpeedMph === null ? '—' : `${Math.round(weather.current.windSpeedMph)} mph`}
          />
        </dl>
      </div>
      {weather.demo ? (
        <p className="mt-1 text-[11px] text-amber-300/90 lg:hidden">Demo weather · Home Assistant is not connected</p>
      ) : (
        <p className="mt-1 text-[11px] text-slate-500 lg:hidden">{weather.current.friendlyName}</p>
      )}

      <div className="hourly-scroll mt-2 flex max-w-full shrink-0 gap-1.5 overflow-x-auto pb-1">
        {hourlyItems.length === 0 ? (
          <p className="text-sm text-slate-400">Hourly forecast unavailable</p>
        ) : (
          hourlyItems.map((item) =>
            item.kind === 'hour' ? (
              <HourlyForecastTile key={item.hour.datetime ?? item.hour.condition} hour={item.hour} />
            ) : (
              <SunEventTile key={`${item.kind}-${item.at}`} kind={item.kind} at={item.at} />
            ),
          )
        )}
      </div>

      <ul className="mt-1.5 min-h-0 flex-1 overflow-hidden divide-y divide-white/5">
        {weather.daily.length === 0 ? (
          <li className="py-1.5 text-sm text-slate-400">Daily forecast unavailable</li>
        ) : (
          weather.daily.map((day, index) => (
            <li
              key={day.datetime ?? index}
              className="grid grid-cols-[2.75rem_minmax(5.75rem,auto)_auto_minmax(2.4rem,auto)] items-center justify-start gap-x-3 py-px leading-5"
            >
              <span className="text-xs text-slate-300">{formatDayLabel(day.datetime, index)}</span>
              <span className={`flex min-w-0 items-center gap-1.5 ${weatherTone(day.condition)}`}>
                <WeatherIcon condition={day.condition} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate text-xs text-slate-300">{formatCondition(day.condition)}</span>
              </span>
              <span className="text-xs tabular-nums text-slate-100">
                {formatTemperatureF(day.temperatureF)}
                <span className="text-slate-500"> / {formatTemperatureF(day.templowF)}</span>
              </span>
              <span className="text-xs text-sky-300 tabular-nums">
                {formatRainAmount(day)}
              </span>
            </li>
          ))
        )}
      </ul>
    </article>
  )
}

function CalendarPanel({ data }: { data: DailyPayload }) {
  const upcoming = upcomingEvents(data.calendar.events, 3)
  const [highlight, ...rest] = upcoming
  const empty = upcoming.length === 0

  return (
    <article className="dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <IconChip tone="violet" size="sm">
            <CalendarIcon className="h-3.5 w-3.5" />
          </IconChip>
          <h3 className="text-[11px] font-semibold tracking-[0.18em] text-violet-300 uppercase">Upcoming Events</h3>
        </div>
        {data.calendar.demo ? (
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-amber-300">
            Demo calendar
          </span>
        ) : null}
      </div>

      {empty ? (
        <div className="mt-3 flex flex-col items-start justify-center rounded-xl border border-dashed border-emerald-400/20 bg-emerald-400/8 px-3 py-4">
          <p className="text-sm font-medium text-slate-100">No upcoming events</p>
          <p className="mt-1 text-xs text-emerald-200/80">Nothing is scheduled in the next few weeks.</p>
        </div>
      ) : (
        <>
          {highlight ? <NextEventCard event={highlight} /> : null}
          {rest.length > 0 ? (
            <div className="mt-2">
              <h4 className="text-[11px] font-semibold tracking-[0.16em] text-slate-400 uppercase">Next events</h4>
              <ul className="mt-2 space-y-1.5">
                {rest.map((event) => (
                  <li
                    key={event.id}
                    className="dash-tile flex items-start justify-between gap-3 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <ClockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-100">{event.summary}</p>
                        <p className="truncate text-xs text-slate-500">{event.location || event.calendar}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-right text-xs font-medium text-amber-300 tabular-nums">
                      {formatEventWhen(event)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">Nothing else scheduled after this.</p>
          )}
        </>
      )}

      {data.calendar.setupHint ? (
        <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-slate-500 lg:hidden">{data.calendar.setupHint}</p>
      ) : null}
    </article>
  )
}

function NextEventCard({ event }: { event: CalendarEvent }) {
  return (
    <div className="mt-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-amber-300 uppercase">
        <ClockIcon className="h-3.5 w-3.5" />
        Next event
      </p>
      <p className="mt-0.5 text-base font-semibold text-slate-50">{event.summary}</p>
      <p className="text-xs text-amber-200/90 tabular-nums">{formatEventWhen(event)}</p>
      <p className="truncate text-xs text-slate-400">{event.location || event.calendar}</p>
    </div>
  )
}

function HourlyForecastTile({ hour }: { hour: ForecastPoint }) {
  return (
    <div className="dash-tile flex min-w-[3.6rem] flex-col items-center gap-0.5 px-1.5 py-1">
      <span className="text-[10px] text-slate-400">{formatHourLabel(hour.datetime)}</span>
      <WeatherIcon condition={hour.condition} className={`h-4 w-4 ${weatherTone(hour.condition)}`} />
      <span className="text-xs font-medium text-slate-100 tabular-nums">
        {formatTemperatureF(hour.temperatureF)}
      </span>
      <span className="text-[10px] text-sky-300 tabular-nums">{formatRainAmount(hour)}</span>
    </div>
  )
}

function SunEventTile({ kind, at }: { kind: 'sunrise' | 'sunset'; at: string }) {
  const sunrise = kind === 'sunrise'
  return (
    <div
      className={`dash-tile flex min-w-[3.8rem] flex-col items-center gap-0.5 px-1.5 py-1 ${
        sunrise ? 'text-amber-300' : 'text-orange-300'
      }`}
    >
      <span className="text-[10px] tabular-nums">{formatSunTime(at)}</span>
      {sunrise ? <SunriseIcon className="h-4 w-4" /> : <SunsetIcon className="h-4 w-4" />}
      <span className="text-[10px] font-medium">{sunrise ? 'Sunrise' : 'Sunset'}</span>
    </div>
  )
}

function formatRainAmount(point: { precipitationProbability: number | null; precipitation: number | null; precipitationUnit: string | null }): string {
  if (point.precipitationProbability !== null && Number.isFinite(point.precipitationProbability)) {
    return `${Math.round(point.precipitationProbability)}%`
  }
  if (point.precipitation !== null && Number.isFinite(point.precipitation)) {
    const unit = point.precipitationUnit?.trim() || 'in'
    return `${formatPrecipAmount(point.precipitation)} ${unit}`
  }
  return '—'
}

function formatPrecipAmount(value: number): string {
  if (Number.isInteger(value)) return String(value)
  return String(Number(value.toFixed(2)))
}

function Metric({
  icon,
  tone,
  label,
  value,
}: {
  icon: ReactNode
  tone: 'cyan' | 'amber' | 'orange' | 'slate'
  label: string
  value: string
}) {
  const colors = {
    cyan: 'text-sky-300',
    amber: 'text-amber-300',
    orange: 'text-orange-300',
    slate: 'text-slate-300',
  }
  return (
    <div className="dash-tile min-w-[4.2rem] px-2 py-1.5">
      <dt className={`flex items-center gap-1 text-[10px] tracking-wide uppercase ${colors[tone]}`}>
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 text-xs font-semibold text-slate-50 tabular-nums">{value}</dd>
    </div>
  )
}
