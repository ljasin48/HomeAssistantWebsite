import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Device } from '../lib/devices'
import {
  emptyLayout,
  fetchLayout,
  FLOORS,
  newMarkerId,
  rotateLayout,
  saveLayout,
  type FloorId,
  type FloorLayout,
  type MapMarker,
} from '../lib/layout'
import { mapMarkerIcon, RotateIcon } from './Icons'

type HaEntityState = {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
}

type FloorplanPanelProps = {
  devices: Device[]
  visibleDeviceIds: string[]
  dropHandlerRef: { current: ((deviceId: string, clientX: number, clientY: number) => void) | null }
  onToggleDevice: (deviceId: string) => void
  onBrightness: (deviceId: string, brightness: number) => void
}

export function FloorplanPanel({
  devices,
  visibleDeviceIds,
  dropHandlerRef,
  onToggleDevice,
  onBrightness,
}: FloorplanPanelProps) {
  const [floor, setFloor] = useState<FloorId>('main')
  const [layout, setLayout] = useState<FloorLayout>(emptyLayout)
  const [states, setStates] = useState<Record<string, HaEntityState>>({})
  const [statusText, setStatusText] = useState('')
  const [popupId, setPopupId] = useState<string | null>(null)
  const mapRef = useRef<HTMLDivElement | null>(null)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const dragMarkerId = useRef<string | null>(null)
  const dragMoved = useRef(false)
  const lastTap = useRef<{ id: string; time: number } | null>(null)
  const longPressTimer = useRef<number | null>(null)
  const longPressOpened = useRef(false)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const ignorePopupDismissUntil = useRef(0)
  const pendingToggle = useRef<number | null>(null)
  const onToggleRef = useRef(onToggleDevice)
  const layoutRef = useRef(layout)
  onToggleRef.current = onToggleDevice
  const [mapSize, setMapSize] = useState<{ width: number; height: number } | null>(null)
  layoutRef.current = layout

  const visibleIds = useMemo(() => new Set(visibleDeviceIds), [visibleDeviceIds])
  const deviceById = useMemo(() => new Map(devices.map((device) => [device.id, device])), [devices])
  const markers = layout.floors[floor].filter((marker) => visibleIds.has(marker.entityId))
  const markerSize = Math.max(16, Math.min(32, (mapSize?.width ?? 320) * 0.055))
  const popupMarker = markers.find((marker) => marker.id === popupId) ?? null
  const rotation = layout.rotation
  const sideways = rotation === 90 || rotation === 270

  useEffect(() => {
    void fetchLayout()
      .then(setLayout)
      .catch(() => setStatusText('Could not load the saved map layout.'))
  }, [])

  useEffect(() => () => {
    clearLongPress()
    clearPendingToggle()
  }, [])

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const image = viewport.querySelector('img')

    const fitMap = () => {
      const naturalWidth = image?.naturalWidth ?? 0
      const naturalHeight = image?.naturalHeight ?? 0
      if (!naturalWidth || !naturalHeight) return
      const bounds = viewport.getBoundingClientRect()
      if (bounds.width < 8) return
      const displayNaturalWidth = sideways ? naturalHeight : naturalWidth
      const displayNaturalHeight = sideways ? naturalWidth : naturalHeight
      const desktop = window.matchMedia('(min-width: 1024px)').matches
      let width = bounds.width
      let height = (width * displayNaturalHeight) / displayNaturalWidth
      if (desktop && bounds.height >= 8) {
        const scale = Math.min(bounds.width / displayNaturalWidth, bounds.height / displayNaturalHeight)
        width = displayNaturalWidth * scale
        height = displayNaturalHeight * scale
      }
      setMapSize((current) => {
        if (current && Math.abs(current.width - width) < 0.5 && Math.abs(current.height - height) < 0.5) return current
        return { width, height }
      })
    }

    fitMap()
    image?.addEventListener('load', fitMap)
    const observer = new ResizeObserver(fitMap)
    observer.observe(viewport)
    window.addEventListener('resize', fitMap)
    return () => {
      image?.removeEventListener('load', fitMap)
      observer.disconnect()
      window.removeEventListener('resize', fitMap)
    }
  }, [floor, sideways])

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
    dropHandlerRef.current = (deviceId, clientX, clientY) => {
      const point = pointFromEvent({ clientX, clientY })
      if (point) placeDevice(deviceId, point)
    }
    return () => {
      dropHandlerRef.current = null
    }
  })

  async function persist(next: FloorLayout) {
    setLayout(next)
    try {
      const saved = await saveLayout(next)
      setLayout(saved)
      setStatusText('')
    } catch {
      setStatusText('Could not save the map.')
    }
  }

  function pointFromEvent(event: { clientX: number; clientY: number }) {
    const box = mapRef.current?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return null
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      return null
    }
    return {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    }
  }

  function placeDevice(entityId: string, point: { x: number; y: number }) {
    if (!visibleIds.has(entityId)) return
    if (layout.floors[floor].some((marker) => marker.entityId === entityId)) {
      setStatusText('That device is already on this floor.')
      return
    }
    const device = deviceById.get(entityId)
    const marker: MapMarker = {
      id: newMarkerId(),
      entityId,
      x: point.x,
      y: point.y,
      label: device?.name,
      icon: device?.kind,
    }
    void persist({ ...layout, floors: { ...layout.floors, [floor]: [...layout.floors[floor], marker] } })
  }

  function removeMarker(id: string) {
    void persist({
      ...layout,
      floors: { ...layout.floors, [floor]: layout.floors[floor].filter((marker) => marker.id !== id) },
    })
    setPopupId(null)
  }

  function clearPendingToggle() {
    if (pendingToggle.current != null) {
      window.clearTimeout(pendingToggle.current)
      pendingToggle.current = null
    }
  }

  function openPopup(id: string) {
    clearPendingToggle()
    lastTap.current = null
    setPopupId(id)
  }

  function clearLongPress() {
    if (longPressTimer.current != null) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  function scheduleToggle(entityId: string) {
    clearPendingToggle()
    pendingToggle.current = window.setTimeout(() => {
      pendingToggle.current = null
      lastTap.current = null
      onToggleRef.current(entityId)
    }, 500)
  }

  function onMarkerPointerDown(event: PointerEvent<HTMLButtonElement>, marker: MapMarker) {
    event.stopPropagation()
    clearPendingToggle()
    dragMarkerId.current = marker.id
    dragMoved.current = false
    longPressOpened.current = false
    pointerStart.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
    clearLongPress()
    longPressTimer.current = window.setTimeout(() => {
      longPressTimer.current = null
      if (dragMarkerId.current !== marker.id || dragMoved.current) return
      longPressOpened.current = true
      lastTap.current = null
      ignorePopupDismissUntil.current = Date.now() + 500
      openPopup(marker.id)
    }, 550)
  }

  function onMarkerPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (dragMarkerId.current !== event.currentTarget.dataset.markerId) return
    const start = pointerStart.current
    if (start && !dragMoved.current) {
      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y)
      if (distance < 8) return
    }
    clearLongPress()
    const point = pointFromEvent(event)
    if (!point) return
    dragMoved.current = true
    setLayout((current) => ({
      ...current,
      floors: {
        ...current.floors,
        [floor]: current.floors[floor].map((marker) =>
          marker.id === dragMarkerId.current ? { ...marker, x: point.x, y: point.y } : marker,
        ),
      },
    }))
  }

  function finishMarkerPointer(marker: MapMarker | null) {
    clearLongPress()
    const moved = dragMoved.current
    const openedByLongPress = longPressOpened.current
    dragMarkerId.current = null
    dragMoved.current = false
    longPressOpened.current = false
    pointerStart.current = null
    if (moved) {
      clearPendingToggle()
      void persist(layoutRef.current)
      return
    }
    if (!marker || openedByLongPress) return
    const now = Date.now()
    if (lastTap.current && lastTap.current.id === marker.id && now - lastTap.current.time < 500) {
      lastTap.current = null
      openPopup(marker.id)
      return
    }
    lastTap.current = { id: marker.id, time: now }
    scheduleToggle(marker.entityId)
  }

  function onMarkerPointerUp(marker: MapMarker) {
    finishMarkerPointer(marker)
  }

  function onMarkerPointerCancel() {
    finishMarkerPointer(null)
  }

  const floorMeta = FLOORS.find((item) => item.id === floor) ?? FLOORS[0]
  const popupDevice = popupMarker ? deviceById.get(popupMarker.entityId) : undefined
  const popupEntity = popupMarker ? states[popupMarker.entityId] : undefined
  const popupKind = popupDevice?.kind ?? popupMarker?.entityId.split('.')[0] ?? 'switch'
  const popupName = popupMarker?.label || popupDevice?.name || friendlyName(popupEntity) || popupMarker?.entityId || ''
  const popupState = popupDevice?.state ?? popupEntity?.state ?? 'unknown'
  const popupCanToggle = Boolean(popupDevice)
  const imageWidth = mapSize ? (sideways ? mapSize.height : mapSize.width) : undefined
  const imageHeight = mapSize ? (sideways ? mapSize.width : mapSize.height) : undefined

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
                setPopupId(null)
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium tracking-wide ${
                floor === item.id ? 'bg-[#38bdf8]/15 text-[#38bdf8]' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void persist(rotateLayout(layout))}
          aria-label="Rotate map 90 degrees"
          className="inline-flex items-center gap-1 rounded-full border border-[rgba(56,189,248,0.28)] px-3 py-1 text-[11px] font-medium text-[#38bdf8]"
        >
          <RotateIcon className="h-3.5 w-3.5" />
          Rotate
        </button>
      </div>

      {statusText ? <p className="mb-2 text-xs text-amber-200">{statusText}</p> : null}

      <div className="relative grid min-h-0 flex-1 gap-2">
        <div
          ref={viewportRef}
          className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-[rgba(56,189,248,0.16)] bg-[#060b10]"
        >
          <div
            ref={mapRef}
            className="relative overflow-visible"
            data-floorplan-map="true"
            style={mapSize ? { width: mapSize.width, height: mapSize.height } : undefined}
          >
            <img
              src={floorMeta.src}
              alt={`${floorMeta.label} floorplan`}
              className={mapSize ? 'absolute left-1/2 top-1/2 max-w-none select-none' : 'block h-auto w-full select-none'}
              style={
                mapSize
                  ? {
                      width: imageWidth,
                      height: imageHeight,
                      transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                    }
                  : undefined
              }
              draggable={false}
            />
            {markers.map((marker) => {
              const device = deviceById.get(marker.entityId)
              const entity = states[marker.entityId]
              const kind = device?.kind ?? marker.icon ?? marker.entityId.split('.')[0] ?? 'switch'
              const state = device?.state ?? entity?.state
              const active = state === 'on'
              const label = marker.label || device?.name || friendlyName(entity) || marker.entityId
              return (
                <div
                  key={marker.id}
                  className="absolute"
                  style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }}
                >
                  <button
                    type="button"
                    data-marker-id={marker.id}
                    data-entity-id={marker.entityId}
                    title={`${label}: ${state ?? 'unknown'}`}
                    onPointerDown={(event) => onMarkerPointerDown(event, marker)}
                    onPointerMove={onMarkerPointerMove}
                    onPointerUp={() => onMarkerPointerUp(marker)}
                    onPointerCancel={onMarkerPointerCancel}
                    onContextMenu={(event) => event.preventDefault()}
                    onDoubleClick={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      openPopup(marker.id)
                    }}
                    className={`absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border ${
                      active
                        ? 'border-[#f5a623] bg-[#f5a623]/20 text-[#f5a623] shadow-[0_0_16px_rgba(245,166,35,0.55)]'
                        : 'border-[#38bdf8]/70 bg-[#0b1219] text-[#9fd3e3]'
                    }`}
                    style={{ width: markerSize, height: markerSize }}
                  >
                    {mapMarkerIcon(kind, 'h-[70%] w-[70%]')}
                  </button>
                  <span
                    className="pointer-events-none absolute left-0 max-w-[72px] -translate-x-1/2 truncate text-center text-[8px] leading-tight text-slate-200 lg:text-[9px]"
                    style={{ top: markerSize / 2 + 2 }}
                  >
                    {label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {popupMarker ? (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3"
            onClick={() => {
              if (Date.now() < ignorePopupDismissUntil.current) return
              setPopupId(null)
            }}
          >
            <div
              role="dialog"
              aria-label={`${popupName} map controls`}
              className="w-full max-w-[240px] rounded-2xl border border-white/10 bg-[#0b1219] p-3 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/8 text-slate-100">
                  {mapMarkerIcon(popupKind, 'h-5 w-5')}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">{popupName}</p>
                  <p className="text-[11px] text-slate-400">{popupState}</p>
                </div>
              </div>
              {popupCanToggle ? (
                <button
                  type="button"
                  onClick={() => onToggleDevice(popupMarker.entityId)}
                  className="mt-3 w-full rounded-full bg-[#f5a623] px-3 py-1.5 text-[12px] font-semibold text-[#1a1204]"
                >
                  {popupState === 'on' ? 'Turn off' : 'Turn on'}
                </button>
              ) : null}
              {popupDevice?.supportsBrightness ? (
                <label className="mt-3 flex items-center gap-2">
                  <span className="sr-only">{popupName} brightness</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={popupDevice.state === 'on' ? (popupDevice.brightness ?? 0) : 0}
                    aria-label={`${popupName} brightness`}
                    onChange={(event) => onBrightness(popupMarker.entityId, Number(event.target.value))}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#f5a623]"
                  />
                </label>
              ) : null}
              <div className="mt-3 flex items-center justify-between">
                <button type="button" onClick={() => removeMarker(popupMarker.id)} className="text-[11px] text-rose-300">
                  Delete
                </button>
                <button type="button" onClick={() => setPopupId(null)} className="text-[11px] text-slate-300">
                  Close
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function friendlyName(entity: HaEntityState | undefined): string {
  const name = entity?.attributes.friendly_name
  return typeof name === 'string' && name.trim() ? name : entity?.entity_id ?? ''
}
