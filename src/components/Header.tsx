import { formatLongDate, formatWeekday } from '../lib/daily'
import type { ConnectionStatus } from '../lib/ha'
import { formatTemperatureF, type WeatherSnapshot } from '../lib/weather'
import { AlertIcon, CheckIcon, HomeIcon, IconChip, WifiIcon } from './Icons'
import { MicrophoneIcon } from './VoiceChat'
import { WeatherIcon, weatherTone } from './WeatherIcon'

type HeaderProps = {
  status: ConnectionStatus
  weather: WeatherSnapshot
  clock: string
  voiceActive: boolean
  onVoiceClick: () => void
}

function localIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const STATUS_COPY: Record<ConnectionStatus, string> = {
  connected: 'Connected',
  demo: 'Demo Mode',
  reconnecting: 'Reconnecting',
  disconnected: 'Disconnected',
}

export function Header({ status, weather, clock, voiceActive, onVoiceClick }: HeaderProps) {
  const now = new Date()
  const weekday = formatWeekday(now)
  const longDate = formatLongDate(now)

  return (
    <header className="flex min-w-0 flex-col gap-2 border-b border-white/8 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:gap-4 lg:px-4">
      <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start sm:gap-3 lg:gap-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <IconChip tone="cyan" size="sm">
            <HomeIcon className="h-3.5 w-3.5" />
          </IconChip>
          <h1 className="text-[13px] font-semibold tracking-[0.18em] text-sky-300 uppercase sm:text-sm sm:tracking-[0.2em] lg:text-base lg:tracking-[0.28em]">
            Summit Station
          </h1>
        </div>
        <StatusPill status={status} />
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1.5 sm:gap-x-3 lg:gap-x-4">
        <button
          type="button"
          onClick={onVoiceClick}
          aria-label={voiceActive ? 'End Grok Assist' : 'Start Grok Assist'}
          aria-pressed={voiceActive}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
            voiceActive
              ? 'border-amber-400/50 bg-amber-400/15 text-amber-300 shadow-[0_0_12px_rgba(245,166,35,0.35)]'
              : 'border-sky-400/30 bg-sky-400/10 text-sky-300 hover:border-sky-300/70 hover:bg-sky-400/15'
          }`}
        >
          <MicrophoneIcon className="h-4 w-4" />
        </button>
        <div className={`flex items-center gap-2 ${weatherTone(weather.condition)}`}>
          <WeatherIcon condition={weather.condition} className="h-5 w-5" />
          <span className="text-sm font-medium tabular-nums text-slate-50 sm:text-[15px]">
            {formatTemperatureF(weather.temperatureF)}
          </span>
        </div>
        <span className="hidden h-5 w-px bg-white/12 sm:block" aria-hidden="true" />
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <time
            dateTime={localIsoDate(now)}
            className="flex min-w-0 flex-col items-end leading-tight sm:flex-row sm:items-baseline sm:gap-2"
          >
            <span className="text-[10px] font-semibold tracking-[0.18em] text-violet-300 uppercase sm:text-[11px] sm:tracking-[0.2em]">
              {weekday}
            </span>
            <span className="whitespace-nowrap text-[11px] font-medium text-slate-200 sm:text-sm">{longDate}</span>
          </time>
          <time className="min-w-[4.6rem] text-right text-lg font-semibold tracking-wide text-amber-300 tabular-nums sm:text-xl">
            {clock}
          </time>
        </div>
      </div>
    </header>
  )
}

function StatusPill({ status }: { status: ConnectionStatus }) {
  const tone =
    status === 'connected'
      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
      : status === 'demo'
        ? 'border-amber-400/25 bg-amber-400/10 text-amber-300'
        : 'border-rose-400/25 bg-rose-400/10 text-rose-300'

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-wide ${tone}`}
    >
      {status === 'connected' ? (
        <CheckIcon className="h-3.5 w-3.5" />
      ) : status === 'demo' ? (
        <WifiIcon className="h-3.5 w-3.5" />
      ) : (
        <AlertIcon className="h-3.5 w-3.5" />
      )}
      {STATUS_COPY[status]}
    </span>
  )
}
