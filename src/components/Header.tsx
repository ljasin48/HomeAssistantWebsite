import type { ConnectionStatus } from '../lib/ha'
import { formatTemperatureF, type WeatherSnapshot } from '../lib/weather'
import { MicrophoneIcon } from './VoiceChat'
import { WeatherIcon } from './WeatherIcon'

type HeaderProps = {
  status: ConnectionStatus
  weather: WeatherSnapshot
  clock: string
  voiceActive: boolean
  onVoiceClick: () => void
}

const STATUS_COPY: Record<ConnectionStatus, string> = {
  connected: 'Connected',
  demo: 'Demo Mode',
  reconnecting: 'Reconnecting',
  disconnected: 'Disconnected',
}

export function Header({ status, weather, clock, voiceActive, onVoiceClick }: HeaderProps) {
  return (
    <header className="flex min-w-0 flex-col gap-2 border-b border-[rgba(56,189,248,0.16)] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 lg:px-4">
      <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start sm:gap-4">
        <h1 className="text-[13px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase sm:text-base sm:tracking-[0.28em]">
          Summit Station
        </h1>
        <StatusPill status={status} />
      </div>

      <div className="flex items-center justify-end gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onVoiceClick}
          aria-label={voiceActive ? 'End Grok Assist' : 'Start Grok Assist'}
          aria-pressed={voiceActive}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
            voiceActive
              ? 'border-[#f5a623]/50 bg-[#f5a623]/15 text-[#f5a623] shadow-[0_0_12px_rgba(245,166,35,0.35)]'
              : 'border-[rgba(56,189,248,0.28)] bg-black/25 text-[#38bdf8] hover:border-[#38bdf8]/60 hover:bg-[#38bdf8]/10'
          }`}
        >
          <MicrophoneIcon className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2 text-[#38bdf8]">
          <WeatherIcon condition={weather.condition} className="h-5 w-5" />
          <span className="text-sm font-medium tabular-nums sm:text-[15px]">
            {formatTemperatureF(weather.temperatureF)}
          </span>
        </div>
        <span className="h-5 w-px bg-[rgba(56,189,248,0.22)]" aria-hidden="true" />
        <time className="min-w-[4.6rem] text-right text-lg font-semibold tracking-wide text-[#f5a623] tabular-nums sm:text-xl">
          {clock}
        </time>
      </div>
    </header>
  )
}

function StatusPill({ status }: { status: ConnectionStatus }) {
  const tone =
    status === 'connected'
      ? 'text-emerald-300'
      : status === 'demo'
        ? 'text-amber-300'
        : 'text-rose-300'

  const dot =
    status === 'connected'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
      : status === 'demo'
        ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
        : 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.8)]'

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-black/25 px-2.5 py-1 text-[11px] font-medium tracking-wide ${tone}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      {STATUS_COPY[status]}
    </span>
  )
}
