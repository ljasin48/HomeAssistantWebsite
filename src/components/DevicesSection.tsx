import { useRef, useState, type PointerEvent } from 'react'
import { useQuickControls } from '../hooks/useQuickControls'
import { kindLabel, roomName, type Device, type DeviceKind, type DeviceRoom } from '../lib/devices'
import { FloorplanPanel } from './FloorplanPanel'
import {
  ChevronDownIcon,
  ChevronUpIcon,
  deviceKindIcon,
  DevicesIcon,
  EyeOffIcon,
  GripIcon,
  IconChip,
  PencilIcon,
  PlusIcon,
} from './Icons'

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
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const mapDragStart = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null)
  const mapDropHandler = useRef<((deviceId: string, clientX: number, clientY: number) => void) | null>(null)
  const suppressClick = useRef(false)
  const quickControls = useQuickControls(devices)
  const onCount = devices.filter((device) => device.state === 'on').length
  const visibleDeviceIds = quickControls.visibleDevices.map((device) => device.id)

  const stopEditing = () => {
    setEditing(false)
    setAdding(false)
    setDraggingId(null)
  }

  const startMapDrag = (event: PointerEvent<HTMLButtonElement>, deviceId: string) => {
    if (editing) return
    mapDragStart.current = { id: deviceId, x: event.clientX, y: event.clientY, moved: false }
  }

  const moveMapDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const start = mapDragStart.current
    if (!start || editing) return
    if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
      start.moved = true
      suppressClick.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }

  const endMapDrag = (event?: PointerEvent<HTMLButtonElement>) => {
    const start = mapDragStart.current
    mapDragStart.current = null
    if (start?.moved && event) {
      mapDropHandler.current?.(start.id, event.clientX, event.clientY)
    }
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-1.5 overflow-hidden" aria-label="Devices">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100 lg:text-lg">
          <IconChip tone="amber" size="sm">
            <DevicesIcon className="h-3.5 w-3.5" />
          </IconChip>
          <span className="text-[11px] font-semibold tracking-[0.22em] text-amber-300 uppercase">Devices</span>
          Map and Quick Controls
        </h2>
        <div className="flex items-center gap-2">
          {demo ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-amber-300">
              Demo devices
            </span>
          ) : null}
          <span className="rounded-full border border-white/8 bg-black/25 px-2.5 py-1 text-xs tabular-nums">
            <span className={onCount > 0 ? 'font-semibold text-amber-300' : 'text-slate-400'}>{onCount} on</span>
            <span className="text-slate-500"> · {devices.length} total</span>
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

      <div className="grid min-h-0 min-w-0 flex-1 gap-2 overflow-hidden grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
        <FloorplanPanel
          devices={devices}
          visibleDeviceIds={visibleDeviceIds}
          dropHandlerRef={mapDropHandler}
          onToggleDevice={onToggle}
          onBrightness={onBrightness}
        />

        <article className="dash-card flex min-h-0 min-w-0 flex-col overflow-hidden p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <IconChip tone="amber" size="sm">
                <DevicesIcon className="h-3.5 w-3.5" />
              </IconChip>
              <h3 className="text-[11px] font-semibold tracking-[0.18em] text-amber-300 uppercase">Quick Controls</h3>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {editing && quickControls.customized ? (
                <button
                  type="button"
                  onClick={() => {
                    quickControls.reset()
                    setAdding(false)
                  }}
                  className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-white/20 hover:text-slate-100"
                >
                  Reset
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  if (editing) stopEditing()
                  else setEditing(true)
                }}
                aria-pressed={editing}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium ${
                  editing
                    ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                    : 'border-white/10 bg-black/20 text-slate-300 hover:border-amber-400/30 hover:text-amber-200'
                }`}
              >
                <PencilIcon className="h-3 w-3" />
                {editing ? 'Done' : 'Edit'}
              </button>
            </div>
          </div>

          {editing ? (
            <p className="mt-1.5 text-[11px] text-slate-500">
              Hide, add, or drag to rearrange. Hidden devices are also hidden on the map.
            </p>
          ) : null}

          {editing ? (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setAdding((open) => !open)}
                disabled={quickControls.hiddenDevices.length === 0}
                aria-expanded={adding}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-amber-400/30 hover:text-amber-200 disabled:cursor-default disabled:opacity-40"
              >
                <PlusIcon className="h-3 w-3" />
                Add device
              </button>
              {adding && quickControls.hiddenDevices.length > 0 ? (
                <ul className="mt-1.5 grid max-h-36 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-white/8 bg-black/25 p-1.5">
                  {quickControls.hiddenDevices.map((device) => (
                    <li key={device.id}>
                      <button
                        type="button"
                        onClick={() => {
                          quickControls.add(device.id)
                          if (quickControls.hiddenDevices.length <= 1) setAdding(false)
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/5"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <IconChip tone="slate" size="sm">
                            {deviceKindIcon(device.kind, 'h-3.5 w-3.5')}
                          </IconChip>
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-slate-100">{device.name}</span>
                            <span className="block truncate text-[11px] text-slate-500">
                              {kindLabel(device.kind)} · {roomName(rooms, device.room)}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] font-medium text-amber-200">Add</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <ul
            className={`mt-2 grid min-h-0 flex-1 grid-cols-1 gap-1.5 overflow-y-auto ${
              editing ? '' : 'grid-cols-2'
            }`}
          >
            {quickControls.visibleDevices.length === 0 ? (
              <li className="rounded-xl border border-white/6 bg-black/20 px-3 py-3 text-sm text-slate-400">
                {editing
                  ? 'No devices in Quick Controls. Add one from the list above.'
                  : 'No devices in Quick Controls. Tap Edit to add some.'}
              </li>
            ) : null}
            {quickControls.visibleDevices.map((device, index) => {
              const on = device.state === 'on'
              const selected = device.id === selectedId
              const dragging = device.id === draggingId
              return (
                <li
                  key={device.id}
                  draggable={editing}
                  onDragStart={(event) => {
                    if (!editing) return
                    setDraggingId(device.id)
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', device.id)
                  }}
                  onDragOver={(event) => {
                    if (!editing || !draggingId) return
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'move'
                  }}
                  onDrop={(event) => {
                    if (!editing) return
                    event.preventDefault()
                    const sourceId = event.dataTransfer.getData('text/plain') || draggingId
                    if (sourceId) quickControls.move(sourceId, device.id)
                    setDraggingId(null)
                  }}
                  onDragEnd={() => setDraggingId(null)}
                >
                  <div
                    className={`rounded-xl border px-2 py-1 ${
                      dragging
                        ? 'border-amber-400/50 bg-amber-400/15'
                        : selected
                          ? 'border-amber-400/40 bg-amber-400/10'
                          : on
                            ? 'border-amber-400/20 bg-amber-400/8'
                            : 'border-white/6 bg-black/20'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      {editing ? (
                        <span className="cursor-grab text-slate-500" aria-hidden="true">
                          <GripIcon className="h-4 w-4" />
                        </span>
                      ) : null}
                      {editing ? (
                        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
                          <DeviceSummary device={device} rooms={rooms} on={on} />
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
                              on ? 'bg-amber-400/20 text-amber-200' : 'bg-white/5 text-slate-400'
                            }`}
                          >
                            {on ? 'On' : 'Off'}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onPointerDown={(event) => startMapDrag(event, device.id)}
                          onPointerMove={moveMapDrag}
                          onPointerUp={(event) => endMapDrag(event)}
                          onPointerCancel={() => endMapDrag()}
                          onClick={() => {
                            if (suppressClick.current) {
                              suppressClick.current = false
                              return
                            }
                            setSelectedId(device.id)
                            onToggle(device.id)
                          }}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                        >
                          <DeviceSummary device={device} rooms={rooms} on={on} />
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
                              on ? 'bg-amber-400/20 text-amber-200' : 'bg-white/5 text-slate-400'
                            }`}
                          >
                            {on ? 'On' : 'Off'}
                          </span>
                        </button>
                      )}
                    </div>
                    {editing ? (
                      <div className="mt-1 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => quickControls.shift(device.id, -1)}
                          disabled={index === 0}
                          aria-label={`Move ${device.name} up`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-black/20 text-slate-300 hover:border-white/20 disabled:opacity-30"
                        >
                          <ChevronUpIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => quickControls.shift(device.id, 1)}
                          disabled={index === quickControls.visibleDevices.length - 1}
                          aria-label={`Move ${device.name} down`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-black/20 text-slate-300 hover:border-white/20 disabled:opacity-30"
                        >
                          <ChevronDownIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => quickControls.hide(device.id)}
                          aria-label={`Hide ${device.name} from Quick Controls`}
                          className="inline-flex h-6 items-center gap-1 rounded-md border border-white/10 bg-black/20 px-1.5 text-[11px] text-slate-300 hover:border-rose-400/30 hover:text-rose-200"
                        >
                          <EyeOffIcon className="h-3.5 w-3.5" />
                          Hide
                        </button>
                      </div>
                    ) : device.supportsBrightness ? (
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

function DeviceSummary({
  device,
  rooms,
  on,
}: {
  device: Device
  rooms: DeviceRoom[]
  on: boolean
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <IconChip tone={deviceTone(device.kind, on)} size="sm">
        {deviceKindIcon(device.kind, 'h-3.5 w-3.5')}
      </IconChip>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-slate-100">{device.name}</span>
        <span className="block truncate text-[11px] text-slate-500">
          {kindLabel(device.kind)} · {roomName(rooms, device.room)}
          {device.supportsBrightness && device.brightness !== null
            ? ` · ${on ? device.brightness : 0}%`
            : ''}
        </span>
      </span>
    </span>
  )
}

function deviceTone(kind: DeviceKind, on: boolean): 'amber' | 'cyan' | 'green' | 'slate' {
  if (!on) return 'slate'
  if (kind === 'light') return 'amber'
  if (kind === 'plug') return 'green'
  return 'cyan'
}
