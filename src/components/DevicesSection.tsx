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
}

export function DevicesSection({ rooms, devices, demo, error, loading, onToggle }: DevicesSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const onCount = devices.filter((device) => device.state === 'on').length

  return (
    <section className="flex min-w-0 flex-col gap-4 px-4 pb-5 sm:px-7 sm:pb-7" aria-label="Devices">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#38bdf8] uppercase">Devices</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-100 sm:text-xl">Map and Quick Controls</h2>
        </div>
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

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
        <HomeMap
          rooms={rooms}
          devices={devices}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onToggle={onToggle}
        />

        <article className="min-w-0 rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-4 sm:p-5">
          <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Controls</h3>
          <ul className="mt-3 space-y-2">
            {devices.map((device) => {
              const on = device.state === 'on'
              const selected = device.id === selectedId
              return (
                <li key={device.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(device.id)
                      onToggle(device.id)
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left ${
                      selected
                        ? 'border-[rgba(245,166,35,0.4)] bg-[rgba(245,166,35,0.08)]'
                        : 'border-white/5 bg-black/20'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-100">{device.name}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {kindLabel(device.kind)} · {roomName(rooms, device.room)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
                        on ? 'bg-amber-400/15 text-amber-300' : 'bg-white/5 text-slate-400'
                      }`}
                    >
                      {on ? 'On' : 'Off'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </article>
      </div>
    </section>
  )
}
