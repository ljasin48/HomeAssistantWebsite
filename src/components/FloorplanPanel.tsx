import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent } from 'react'
import type { Device } from '../lib/devices'
import {
  emptyLayout,
  fetchLayout,
  FLOORS,
  newMarkerId,
  saveLayout,
  type FloorId,
  type FloorLayout,
  type MapMarker,
} from '../lib/layout'

type HaEntityState = {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
}

type FloorplanPanelProps = {
  devices: Device[]
  onToggleDevice: (deviceId: string) => void
}

const ICON_CHOICES = ['auto', 'light', 'switch', 'fan', 'climate', 'media', 'sensor', 'lock', 'cover']

export function FloorplanPanel({ devices, onToggleDevice }: FloorplanPanelProps) {
  const [floor, setFloor] = useState<FloorId>('main')
  const [editing, setEditing] = useState(false)
  const [layout, setLayout] = useState<FloorLayout>(emptyLayout)
  const [draft, setDraft] = useState<FloorLayout>(emptyLayout)
  const [states, setStates] = useState<Record<string, HaEntityState>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusText, setStatusText] = useState('')
  const mapRef = useRef<HTMLDivElement | null>(null)
  const dragMarkerId = useRef<string | null>(null)

  const activeLayout = editing ? draft : layout
  const markers = activeLayout.floors[floor]
  const selected = markers.find((marker) => marker.id === selectedId) ?? null
  const deviceById = useMemo(() => new Map(devices.map((device) => [device.id, device])), [devices])

  useEffect(() => {
    void fetchLayout()
      .then((saved) => {
        setLayout(saved)
        setDraft(saved)
      })
      .catch(() => setStatusText('Could not load the saved map layout.'))
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const response = await fetch('/api/states')
        if (!response.ok) throw new Error('states')
        const list = (await response.json()) as HaEntityState[]
        if (cancelled) return
        const next: Record<string, HaEntityState> = {}
        for (const entity of list) next[entity.entity_id] = entity
        setStates(next)
      } catch {
        if (!cancelled) setStatusText('Could not load Home Assistant entities.')
      }
    }
    void load()
    const id = window.setInterval(() => void load(), 8000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [devices])

  useEffect(() => {
    if (!editing) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        const target = event.target as HTMLElement | null
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
        event.preventDefault()
        removeMarker(selectedId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, selectedId, floor, draft])

  const groupedEntities = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const groups = new Map<string, HaEntityState[]>()
    for (const entity of Object.values(states)) {
      if (entity.entity_id.startsWith('weather.')) continue
      const name = friendlyName(entity)
      if (needle && !entity.entity_id.toLowerCase().includes(needle) && !name.toLowerCase().includes(needle)) continue
      const domain = entity.entity_id.split('.')[0] ?? ''
      const list = groups.get(domain) ?? []
      list.push(entity)
      groups.set(domain, list)
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([domain, entities]) => ({
        domain,
        entities: entities.sort((a, b) => friendlyName(a).localeCompare(friendlyName(b))),
      }))
  }, [query, states])

  function updateDraft(nextMarkers: MapMarker[]) {
    setDraft((current) => ({ floors: { ...current.floors, [floor]: nextMarkers } }))
  }

  function pointFromEvent(event: { clientX: number; clientY: number }) {
    const box = mapRef.current?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return null
    return {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    }
  }

  function placeEntity(entityId: string, point: { x: number; y: number }) {
    const marker: MapMarker = { id: newMarkerId(), entityId, x: point.x, y: point.y }
    updateDraft([...draft.floors[floor], marker])
    setSelectedId(marker.id)
  }

  function removeMarker(id: string) {
    updateDraft(draft.floors[floor].filter((marker) => marker.id !== id))
    setSelectedId((current) => (current === id ? null : current))
  }

  function startEdit() {
    setDraft(layout)
    setEditing(true)
    setSelectedId(null)
    setStatusText('')
  }

  function cancelEdit() {
    setDraft(layout)
    setEditing(false)
    setSelectedId(null)
    setStatusText('')
  }

  async function saveEdit() {
    try {
      const saved = await saveLayout(draft)
      setLayout(saved)
      setDraft(saved)
      setEditing(false)
      setSelectedId(null)
      setStatusText('Map saved.')
    } catch {
      setStatusText('Could not save the map.')
    }
  }

  function onMapDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!editing) return
    const entityId = event.dataTransfer.getData('text/entity-id')
    const point = pointFromEvent(event)
    if (entityId && point) placeEntity(entityId, point)
  }

  function onMarkerPointerDown(event: PointerEvent<HTMLButtonElement>, marker: MapMarker) {
    if (!editing) return
    event.preventDefault()
    event.stopPropagation()
    setSelectedId(marker.id)
    dragMarkerId.current = marker.id
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onMarkerPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!editing || dragMarkerId.current !== event.currentTarget.dataset.markerId) return
    const point = pointFromEvent(event)
    if (!point) return
    updateDraft(
      draft.floors[floor].map((marker) =>
        marker.id === dragMarkerId.current ? { ...marker, x: point.x, y: point.y } : marker,
      ),
    )
  }

  async function onMarkerClick(marker: MapMarker) {
    if (editing) {
      setSelectedId(marker.id)
      return
    }
    const domain = marker.entityId.split('.')[0] ?? ''
    if (domain !== 'light' && domain !== 'switch' && domain !== 'fan') return
    try {
      if (deviceById.has(marker.entityId)) {
        onToggleDevice(marker.entityId)
      } else {
        const response = await fetch(`/api/services/${domain}/toggle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entity_id: marker.entityId }),
        })
        if (!response.ok) throw new Error('toggle')
        const updated = (await response.json()) as HaEntityState[]
        if (updated[0]) setStates((current) => ({ ...current, [updated[0].entity_id]: updated[0] }))
      }
    } catch {
      setStatusText(`Could not toggle ${marker.entityId}.`)
    }
  }

  const floorMeta = FLOORS.find((item) => item.id === floor) ?? FLOORS[0]

  return (
    <div className="dash-card flex min-h-[280px] min-w-0 flex-col overflow-hidden p-2 lg:min-h-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-full border border-[rgba(56,189,248,0.16)] bg-black/20 p-1">
          {FLOORS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFloor(item.id)
                setSelectedId(null)
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium tracking-wide ${
                floor === item.id ? 'bg-[#38bdf8]/15 text-[#38bdf8]' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <button type="button" onClick={() => void saveEdit()} className="rounded-full bg-[#f5a623] px-3 py-1 text-[11px] font-semibold text-[#1a1204]">
                Save
              </button>
              <button type="button" onClick={cancelEdit} className="rounded-full border border-white/10 px-3 py-1 text-[11px] text-slate-300">
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={startEdit} className="rounded-full border border-[rgba(56,189,248,0.28)] px-3 py-1 text-[11px] font-medium text-[#38bdf8]">
              Edit map
            </button>
          )}
        </div>
      </div>

      {statusText ? <p className="mb-2 text-xs text-amber-200">{statusText}</p> : null}

      <div className={`grid min-h-0 flex-1 gap-2 ${editing ? 'lg:grid-cols-[minmax(0,1fr)_220px]' : ''}`}>
        <div
          className="min-h-0 flex-1 overflow-auto rounded-xl border border-[rgba(56,189,248,0.16)] bg-[#060b10]"
          onDragOver={(event) => {
            if (editing) event.preventDefault()
          }}
          onDrop={onMapDrop}
        >
          <div ref={mapRef} className="relative">
          <img src={floorMeta.src} alt={`${floorMeta.label} floorplan`} className="block h-auto w-full select-none" draggable={false} />
          {markers.map((marker) => {
            const device = deviceById.get(marker.entityId)
            const entity = states[marker.entityId]
            const domain = marker.entityId.split('.')[0] ?? ''
            const state = device?.state ?? entity?.state
            const active = (domain === 'light' || domain === 'switch' || domain === 'fan') && state === 'on'
            const label = marker.label || device?.name || friendlyName(entity) || marker.entityId
            return (
              <button
                key={marker.id}
                type="button"
                data-marker-id={marker.id}
                title={`${label}: ${state ?? 'unknown'}`}
                onClick={() => void onMarkerClick(marker)}
                onPointerDown={(event) => onMarkerPointerDown(event, marker)}
                onPointerMove={onMarkerPointerMove}
                onPointerUp={() => {
                  dragMarkerId.current = null
                }}
                className={`absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[10px] font-semibold uppercase ${
                  active
                    ? 'border-[#f5a623] bg-[#f5a623]/20 text-[#f5a623] shadow-[0_0_16px_rgba(245,166,35,0.55)]'
                    : 'border-[#38bdf8]/70 bg-[#0b1219] text-[#9fd3e3]'
                } ${selectedId === marker.id ? 'ring-2 ring-[#f5a623]' : ''}`}
                style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }}
              >
                {(marker.icon && marker.icon !== 'auto' ? marker.icon : domain).slice(0, 2)}
              </button>
            )
          })}
          </div>
        </div>

        {editing ? (
          <aside className="flex max-h-[50vh] min-h-0 flex-col overflow-hidden rounded-xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-2 lg:max-h-full">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search entities"
              className="mb-2 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-xs text-slate-100 outline-none"
            />
            {selected ? (
              <div className="mb-2 rounded-lg border border-white/10 bg-black/20 p-2">
                <p className="truncate text-[11px] text-slate-400">{selected.entityId}</p>
                <input
                  value={selected.label ?? ''}
                  onChange={(event) =>
                    updateDraft(
                      draft.floors[floor].map((marker) =>
                        marker.id === selected.id ? { ...marker, label: event.target.value } : marker,
                      ),
                    )
                  }
                  placeholder="Custom label"
                  className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-xs text-slate-100"
                />
                <select
                  value={selected.icon ?? 'auto'}
                  onChange={(event) =>
                    updateDraft(
                      draft.floors[floor].map((marker) =>
                        marker.id === selected.id ? { ...marker, icon: event.target.value } : marker,
                      ),
                    )
                  }
                  className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-xs text-slate-100"
                >
                  {ICON_CHOICES.map((icon) => (
                    <option key={icon} value={icon}>
                      {icon}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => removeMarker(selected.id)} className="mt-2 text-[11px] text-rose-300">
                  Delete marker
                </button>
              </div>
            ) : null}
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {groupedEntities.map((group) => (
                <div key={group.domain}>
                  <h3 className="mb-1 text-[10px] font-semibold tracking-[0.16em] text-[#38bdf8] uppercase">{group.domain}</h3>
                  {group.entities.map((entity) => (
                    <button
                      key={entity.entity_id}
                      type="button"
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/entity-id', entity.entity_id)
                        event.dataTransfer.effectAllowed = 'copy'
                      }}
                      className="mb-1 flex w-full items-center justify-between rounded-lg border border-white/5 bg-black/20 px-2 py-1 text-left text-[11px] text-slate-200"
                    >
                      <span className="truncate">{friendlyName(entity)}</span>
                      <span className="ml-2 shrink-0 text-slate-500">{entity.state}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  )
}

function friendlyName(entity: HaEntityState | undefined): string {
  const name = entity?.attributes.friendly_name
  return typeof name === 'string' && name.trim() ? name : entity?.entity_id ?? ''
}
