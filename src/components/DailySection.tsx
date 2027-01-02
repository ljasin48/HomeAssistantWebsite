import type { ReactNode } from 'react'
import type { ClimatePayload } from '../lib/climate'
import {
  formatCondition,
  formatDayLabel,
  eventsOnDay,
  formatEventTime,
  formatHourLabel,
  formatSunTime,
  hourlyWithSunEvents,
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
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden" aria-label="Overview">
      {loading ? <p className="shrink-0 text-[18px] text-slate-400">Loading daily conditions…</p> : null}
      {error ? <p className="shrink-0 text-[18px] text-rose-300">{error}</p> : null}

      <div className="grid min-h-0 min-w-0 shrink-0 items-stretch gap-2 overflow-hidden grid-cols-[minmax(0,0.86fr)_minmax(0,1.12fr)_minmax(248px,1.02fr)]">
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

      <div className="grid min-h-0 min-w-0 flex-1 items-stretch gap-2 overflow-hidden grid-cols-[minmax(0,0.86fr)_minmax(0,1.12fr)_minmax(248px,1.02fr)]">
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
      className={`dash-card flex h-auto min-h-0 min-w-0 flex-col overflow-hidden p-3 ${weatherCardClass(condition)}`}
      aria-label="Weather"
      data-weather={mood}
      data-condition={condition}
    >
      <div className="flex flex-nowrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <IconChip tone={weatherChipTone(condition)} size="lg">
            <WeatherIcon condition={condition} className={`h-7 w-7 ${tone}`} />
          </IconChip>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-3xl font-semibold tracking-tight text-slate-50 tabular-nums">
                {formatTemperatureF(weather.current.temperatureF)}
              </p>
              <div className="flex flex-col text-[16px] leading-5 tabular-nums text-slate-200" data-today-high-low="">
                <span data-today-high={todayHigh ?? ''}>High {formatTemperatureF(todayHigh)}</span>
                <span data-today-low={todayLow ?? ''}>Low {formatTemperatureF(todayLow)}</span>
              </div>
            </div>
            <p className={`text-[16px] font-medium ${tone}`}>{formatCondition(condition)}</p>
          </div>
        </div>
        <dl className="ml-auto grid shrink-0 grid-cols-2 gap-1">
          <Metric
            compact
            icon={<HumidityIcon className="h-4 w-4" />}
            tone="cyan"
            label="Humidity"
            value={weather.current.humidity === null ? '—' : `${Math.round(weather.current.humidity)}%`}
          />
          <Metric
            compact
            icon={<WindIcon className="h-4 w-4" />}
            tone="slate"
            label="Wind"
            value={weather.current.windSpeedMph === null ? '—' : `${Math.round(weather.current.windSpeedMph)} mph`}
          />
        </dl>
      </div>
      {weather.demo ? (
        <p className="mt-1 text-[16px] text-amber-300/90 lg:hidden">Demo weather · Home Assistant is not connected</p>
      ) : (
        <p className="mt-1 text-[16px] text-slate-500 lg:hidden">{weather.current.friendlyName}</p>
      )}

      <div className="hourly-scroll mt-2 flex max-w-full shrink-0 gap-1.5 overflow-x-auto pb-1">
        {hourlyItems.length === 0 ? (
          <p className="text-[18px] text-slate-400">Hourly forecast unavailable</p>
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

      <ul className="mt-1.5 grid shrink-0 grid-flow-col auto-cols-fr gap-1 overflow-hidden">
        {weather.daily.length === 0 ? (
          <li className="py-1.5 text-[18px] text-slate-400">Daily forecast unavailable</li>
        ) : (
          weather.daily.map((day, index) => (
            <li
              key={day.datetime ?? index}
              className="flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-0.5"
            >
              <span className="text-[15px] leading-5 text-slate-300">{formatDayLabel(day.datetime, index)}</span>
              <WeatherIcon condition={day.condition} className={`h-5 w-5 shrink-0 ${weatherTone(day.condition)}`} />
              <span className="whitespace-nowrap text-[15px] leading-5 tabular-nums text-slate-100">
                {formatDailyTemp(day.temperatureF)}
                <span className="text-slate-500">/{formatDailyTemp(day.templowF)}</span>
              </span>
              <span className="whitespace-nowrap text-[14px] leading-5 text-sky-300 tabular-nums">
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
  const todayEvents = eventsOnDay(data.calendar.events)
  const empty = todayEvents.length === 0

  return (
    <article className="dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-3" aria-label="Today events">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <IconChip tone="violet" size="sm">
            <CalendarIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="truncate text-[16px] font-semibold tracking-[0.14em] text-violet-300 uppercase">Today’s Events</h3>
        </div>
        {data.calendar.demo ? (
          <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[14px] font-medium tracking-wide text-amber-300">
            Demo
          </span>
        ) : null}
      </div>

      {empty ? (
        <div className="mt-3 flex min-h-0 flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-emerald-400/20 bg-emerald-400/8 px-3 py-4">
          <p className="text-[18px] font-medium text-slate-100">No events today</p>
          <p className="mt-1 text-[16px] text-emerald-200/80">Nothing is scheduled for today.</p>
        </div>
      ) : (
        <ul className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
          {todayEvents.map((event) => (
            <li
              key={event.id}
              className="dash-tile flex items-start justify-between gap-3 px-2.5 py-1.5"
            >
              <div className="flex min-w-0 items-start gap-2">
                <ClockIcon className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" />
                <div className="min-w-0">
                  <p className="truncate text-[18px] font-medium text-slate-100">{event.summary}</p>
                  <p className="truncate text-[16px] text-slate-500">{event.location || event.calendar}</p>
                </div>
              </div>
              <span className="shrink-0 text-right text-[16px] font-medium text-amber-300 tabular-nums">
                {formatEventTime(event)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {data.calendar.setupHint ? (
        <p className="mt-2 line-clamp-2 text-[16px] leading-4 text-slate-500 lg:hidden">{data.calendar.setupHint}</p>
      ) : null}
    </article>
  )
}

function HourlyForecastTile({ hour }: { hour: ForecastPoint }) {
  return (
    <div className="dash-tile flex min-w-[4.4rem] flex-col items-center gap-0.5 px-1.5 py-1">
      <span className="text-[15px] text-slate-400">{formatHourLabel(hour.datetime)}</span>
      <WeatherIcon condition={hour.condition} className={`h-6 w-6 ${weatherTone(hour.condition)}`} />
      <span className="text-[16px] font-medium text-slate-100 tabular-nums">
        {formatTemperatureF(hour.temperatureF)}
      </span>
      <span className="text-[15px] text-sky-300 tabular-nums">{formatRainAmount(hour)}</span>
    </div>
  )
}

function SunEventTile({ kind, at }: { kind: 'sunrise' | 'sunset'; at: string }) {
  const sunrise = kind === 'sunrise'
  return (
    <div
      className={`dash-tile flex min-w-[4.6rem] flex-col items-center gap-0.5 px-1.5 py-1 ${
        sunrise ? 'text-amber-300' : 'text-orange-300'
      }`}
    >
      <span className="text-[15px] tabular-nums">{formatSunTime(at)}</span>
      {sunrise ? <SunriseIcon className="h-6 w-6" /> : <SunsetIcon className="h-6 w-6" />}
      <span className="text-[15px] font-medium">{sunrise ? 'Sunrise' : 'Sunset'}</span>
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

function formatDailyTemp(value: number | null): string {
  if (value === null) return '—°'
  return `${Math.round(value)}°`
}

function Metric({
  icon,
  tone,
  label,
  value,
  compact = false,
}: {
  icon: ReactNode
  tone: 'cyan' | 'amber' | 'orange' | 'slate'
  label: string
  value: string
  compact?: boolean
}) {
  const colors = {
    cyan: 'text-sky-300',
    amber: 'text-amber-300',
    orange: 'text-orange-300',
    slate: 'text-slate-300',
  }
  return (
    <div className={`dash-tile ${compact ? 'min-w-[3.5rem] px-1.5 py-1' : 'min-w-[4.2rem] px-2 py-1.5'}`}>
      <dt className={`flex items-center gap-1 tracking-wide uppercase ${compact ? 'text-[12px]' : 'text-[15px]'} ${colors[tone]}`}>
        {icon}
        {label}
      </dt>
      <dd className={`font-semibold text-slate-50 tabular-nums ${compact ? 'mt-0.5 text-[14px]' : 'mt-0.5 text-[16px]'}`}>{value}</dd>
    </div>
  )
}
