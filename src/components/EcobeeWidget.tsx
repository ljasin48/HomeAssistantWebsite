import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  climateActivity,
  formatClimateLabel,
  formatClimateSetpoint,
  formatClimateTemp,
  type ClimatePayload,
} from '../lib/climate'
import { HomeIcon, HumidityIcon, IconChip } from './Icons'

type EcobeeWidgetProps = {
  data: ClimatePayload | null
  error: string | null
  loading: boolean
  busy: boolean
  onNudge: (direction: -1 | 1) => void
  onPreset: (preset: string) => void
  onHvacMode: (hvacMode: string) => void
  onFanMode: (fanMode: string) => void
}

type OpenMenu = 'mode' | 'fan' | 'comfort' | null

export function EcobeeWidget({
  data,
  error,
  loading,
  busy,
  onNudge,
  onPreset,
  onHvacMode,
  onFanMode,
}: EcobeeWidgetProps) {
  const preview = new URLSearchParams(window.location.search).get('ecobee')
  const activity = climateActivity(data, preview)
  const tone = activity === 'cooling' || activity === 'fan' ? 'cyan' : activity === 'heating' ? 'orange' : 'amber'
  const activityClass =
    activity === 'heating'
      ? 'ecobee-heating'
      : activity === 'cooling'
        ? 'ecobee-cooling'
        : activity === 'fan'
          ? 'ecobee-fan'
          : ''
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)
  const cardRef = useRef<HTMLElement | null>(null)
  const setpointTone = climateSetpointTone(data?.hvacMode)

  useEffect(() => {
    if (!openMenu) return
    const onPointer = (event: MouseEvent) => {
      if (!cardRef.current?.contains(event.target as Node)) setOpenMenu(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [openMenu])

  return (
    <article
      ref={cardRef}
      className={`dash-card relative flex h-full min-h-0 min-w-0 flex-col overflow-visible p-3 ${activityClass}`}
      aria-label="Ecobee thermostat"
      data-activity={activity}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <IconChip tone={tone} size="sm">
            <ThermometerIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="text-[16px] font-semibold tracking-[0.18em] text-orange-300 uppercase">Ecobee Thermostat</h3>
        </div>
        <div className="flex items-center gap-1.5">
          {activity !== 'idle' ? (
            <span className="rounded-full border border-white/15 bg-black/20 px-2 py-0.5 text-[15px] font-semibold tracking-wide uppercase">
              {activity === 'heating' ? 'Heating' : activity === 'cooling' ? 'Cooling' : 'Fan'}
            </span>
          ) : null}
          {data?.demo ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[16px] font-medium tracking-wide text-amber-300">
              Demo thermostat
            </span>
          ) : null}
        </div>
      </div>

      {loading && !data ? <p className="mt-3 text-[18px] text-slate-400">Loading thermostat…</p> : null}
      {error ? <p className="mt-2 text-[18px] text-rose-300">{error}</p> : null}
      {!loading && data && !data.available ? (
        <p className="mt-3 text-[18px] text-slate-400">Home thermostat was not found in Home Assistant.</p>
      ) : null}

      {data?.available ? (
        <>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div>
              <p className="text-[16px] tracking-wide text-slate-400 uppercase">Inside</p>
              <p className="text-4xl font-semibold tracking-tight text-slate-50 tabular-nums">
                {formatClimateTemp(data.currentTemperatureF)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[16px] tracking-wide text-slate-400 uppercase">Setpoint</p>
              <div className="mt-1 flex items-center justify-end gap-1.5">
                <TempButton
                  label="Lower temperature"
                  disabled={busy}
                  tone={setpointTone}
                  onClick={() => onNudge(-1)}
                >
                  −
                </TempButton>
                <span className={`min-w-[4.2rem] text-center text-2xl font-semibold tabular-nums ${setpointTone.text}`}>
                  {formatClimateSetpoint(data)}
                </span>
                <TempButton
                  label="Raise temperature"
                  disabled={busy}
                  tone={setpointTone}
                  onClick={() => onNudge(1)}
                >
                  +
                </TempButton>
              </div>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-1.5">
            <Stat
              icon={<HumidityIcon className="h-5 w-5" />}
              label="Humidity"
              value={data.humidity === null ? '—' : `${Math.round(data.humidity)}%`}
            />
            <Stat
              icon={<HomeIcon className="h-5 w-5" />}
              label="Occupancy"
              value={data.occupied === null ? '—' : data.occupied ? 'Home' : 'Away'}
            />
            <MenuStat
              label="Mode"
              value={formatClimateLabel(data.hvacMode)}
              options={data.hvacModes}
              selected={data.hvacMode}
              open={openMenu === 'mode'}
              disabled={busy}
              openUp
              onToggle={() => setOpenMenu((current) => (current === 'mode' ? null : 'mode'))}
              onSelect={(value) => {
                setOpenMenu(null)
                onHvacMode(value)
              }}
            />
            <Stat label="Status" value={formatClimateLabel(data.hvacAction)} />
            <MenuStat
              label="Comfort"
              value={formatClimateLabel(data.presetMode)}
              options={data.presetModes}
              selected={data.presetMode}
              open={openMenu === 'comfort'}
              disabled={busy}
              openUp
              onToggle={() => setOpenMenu((current) => (current === 'comfort' ? null : 'comfort'))}
              onSelect={(value) => {
                setOpenMenu(null)
                onPreset(value)
              }}
            />
            <MenuStat
              label="Fan"
              value={formatClimateLabel(data.fanMode)}
              options={data.fanModes}
              selected={data.fanMode}
              open={openMenu === 'fan'}
              disabled={busy}
              openUp
              onToggle={() => setOpenMenu((current) => (current === 'fan' ? null : 'fan'))}
              onSelect={(value) => {
                setOpenMenu(null)
                onFanMode(value)
              }}
            />
          </dl>
        </>
      ) : null}
    </article>
  )
}

function climateSetpointTone(hvacMode: string | null | undefined) {
  const mode = String(hvacMode || '').toLowerCase()
  if (mode === 'heat') {
    return {
      text: 'text-rose-200',
      button: 'border-rose-300/35 bg-rose-400/10 text-rose-200',
    }
  }
  if (mode === 'cool') {
    return {
      text: 'text-sky-200',
      button: 'border-sky-300/35 bg-sky-400/10 text-sky-200',
    }
  }
  return {
    text: 'text-slate-100',
    button: 'border-white/25 bg-white/8 text-slate-100',
  }
}

function TempButton({
  label,
  disabled,
  tone,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  tone: ReturnType<typeof climateSetpointTone>
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-xl font-semibold disabled:opacity-40 ${tone.button}`}
    >
      {children}
    </button>
  )
}

function Stat({ icon, label, value }: { icon?: ReactNode; label: string; value: string }) {
  return (
    <div className="dash-tile px-2 py-1.5">
      <dt className="flex items-center gap-1 text-[15px] tracking-wide text-slate-400 uppercase">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-[16px] font-semibold text-slate-50">{value}</dd>
    </div>
  )
}

function MenuStat({
  label,
  value,
  options,
  selected,
  open,
  openUp = false,
  disabled,
  onToggle,
  onSelect,
}: {
  label: string
  value: string
  options: string[]
  selected: string | null
  open: boolean
  openUp?: boolean
  disabled: boolean
  onToggle: () => void
  onSelect: (value: string) => void
}) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label} ${value}`}
        disabled={disabled}
        onClick={onToggle}
        className={`dash-tile w-full px-2 py-1.5 text-left ${open ? 'border-orange-400/40 bg-orange-400/10' : ''}`}
      >
        <span className="flex items-center justify-between gap-1 text-[15px] tracking-wide text-slate-400 uppercase">
          {label}
          <span aria-hidden="true">▾</span>
        </span>
        <span className="mt-0.5 block truncate text-[16px] font-semibold text-slate-50">{value}</span>
      </button>
      {open ? (
        <ul
          role="listbox"
          aria-label={`${label} options`}
          className={`absolute left-0 right-0 z-20 max-h-36 overflow-y-auto rounded-xl border border-white/12 bg-[#101820] py-1 shadow-[0_10px_24px_rgba(0,0,0,0.45)] ${
            openUp ? 'bottom-full mb-1' : 'mt-1'
          }`}
        >
          {options.map((option) => {
            const active = option === selected
            return (
              <li key={option}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => onSelect(option)}
                  className={`flex w-full px-2 py-1 text-left text-[16px] ${
                    active ? 'bg-orange-400/15 text-orange-200' : 'text-slate-100 hover:bg-white/6'
                  }`}
                >
                  {formatClimateLabel(option)}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}

function ThermometerIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M10 13.4V6.2a2 2 0 1 1 4 0v7.2a3.4 3.4 0 1 1-4 0Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12 8.2v6.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="16.6" r="1.35" fill="currentColor" />
    </svg>
  )
}
