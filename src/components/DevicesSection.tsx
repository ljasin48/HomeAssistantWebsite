import { useState } from 'react'
import { kindLabel, roomName, type Device, type DeviceRoom } from '../lib/devices'
import { HomeMap } from './HomeMap'

type DevicesSectionProps = {
  rooms: DeviceRoom[]
  devices: Device[]
  demo: boolean
  error: string | null
  loading: boolean
  onToggle: (deviceId: string) => void
  onBrightness: (deviceId: string, brightness: number) => void
}

export function DevicesSection({
  rooms,
  devices,
  demo,
  error,
  loading,
  onToggle,
  onBrightness,
}: DevicesSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const onCount = devices.filter((device) => device.state === 'on').length

  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-1.5" aria-label="Devices">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100 lg:text-lg">
          <span className="mr-2 text-[11px] font-semibold tracking-[0.22em] text-[#38bdf8] uppercase">Devices</span>
          Map and Quick Controls
        </h2>
        <div className="flex items-center gap-2">
          {demo ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-amber-300">
              Demo devices
            </span>
          ) : null}
          <span className="text-xs text-slate-400 tabular-nums">
            {onCount} on · {devices.length} total
          </span>
        </div>
      </div>

      {loading ? <p className="text-sm text-slate-400">Loading devices…</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      {!loading && !error && devices.length === 0 ? (
        <p className="text-sm text-slate-400">
          {demo
            ? 'No demo devices are available.'
            : 'No Home Assistant lights, switches, or plugs were found.'}
        </p>
      ) : null}

      <div className="grid min-h-0 min-w-0 flex-1 gap-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
        <HomeMap
          rooms={rooms}
          devices={devices}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onToggle={onToggle}
        />

        <article className="flex min-h-0 min-w-0 flex-col rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-3">
          <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Quick Controls</h3>
          <ul className="mt-2 grid min-h-0 flex-1 grid-cols-1 gap-1.5 overflow-y-auto lg:grid-cols-2">
            {devices.map((device) => {
              const on = device.state === 'on'
              const selected = device.id === selectedId
              return (
                <li key={device.id}>
                  <div
                    className={`rounded-xl border px-2 py-0.5 ${
                      selected
                        ? 'border-[rgba(245,166,35,0.4)] bg-[rgba(245,166,35,0.08)]'
                        : 'border-white/5 bg-black/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(device.id)
                        onToggle(device.id)
                      }}
                      className="flex w-full items-center justify-between gap-2 text-left"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-100">{device.name}</span>
                        <span className="block truncate text-[11px] text-slate-500">
                          {kindLabel(device.kind)} · {roomName(rooms, device.room)}
                          {device.supportsBrightness && device.brightness !== null
                            ? ` · ${on ? device.brightness : 0}%`
                            : ''}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
                          on ? 'bg-amber-400/15 text-amber-300' : 'bg-white/5 text-slate-400'
                        }`}
                      >
                        {on ? 'On' : 'Off'}
                      </span>
                    </button>
                    {device.supportsBrightness ? (
                      <label className="mt-1 flex items-center gap-2">
                        <span className="sr-only">{device.name} brightness</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={on ? (device.brightness ?? 0) : 0}
                          aria-label={`${device.name} brightness`}
                          onClick={(event) => event.stopPropagation()}
                          onChange={(event) => {
                            setSelectedId(device.id)
                            onBrightness(device.id, Number(event.target.value))
                          }}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#f5a623]"
                        />
                      </label>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </article>
      </div>
    </section>
  )
}
