export type FloorId = 'main' | 'upper' | 'basement'

export type MapMarker = {
  id: string
  entityId: string
  x: number
  y: number
  label?: string
  icon?: string
}

export type MapRotation = 0 | 90 | 180 | 270

export type FloorLayout = {
  rotation: MapRotation
  floors: Record<FloorId, MapMarker[]>
}

export const FLOORS: { id: FloorId; label: string; src: string }[] = [
  { id: 'main', label: 'Main', src: '/floors/main.svg' },
  { id: 'upper', label: 'Upstairs', src: '/floors/upper.svg' },
  { id: 'basement', label: 'Basement', src: '/floors/basement.svg' },
]

export function emptyLayout(): FloorLayout {
  return { rotation: 0, floors: { main: [], upper: [], basement: [] } }
}

export function normalizeRotation(value: unknown): MapRotation {
  return value === 90 || value === 180 || value === 270 ? value : 0
}

export function rotatePoint(x: number, y: number): { x: number; y: number } {
  return { x: 1 - y, y: x }
}

export function rotateLayout(layout: FloorLayout): FloorLayout {
  const rotation = normalizeRotation((layout.rotation + 90) % 360)
  const floors = { ...layout.floors }
  for (const floor of Object.keys(floors) as FloorId[]) {
    floors[floor] = floors[floor].map((marker) => ({ ...marker, ...rotatePoint(marker.x, marker.y) }))
  }
  return { rotation, floors }
}

export async function fetchLayout(): Promise<FloorLayout> {
  const response = await fetch('/api/layout')
  if (!response.ok) throw new Error('Unable to load map layout')
  const payload = (await response.json()) as Partial<FloorLayout>
  return {
    rotation: normalizeRotation(payload.rotation),
    floors: {
      main: payload.floors?.main ?? [],
      upper: payload.floors?.upper ?? [],
      basement: payload.floors?.basement ?? [],
    },
  }
}

export async function saveLayout(layout: FloorLayout): Promise<FloorLayout> {
  const response = await fetch('/api/layout', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(layout),
  })
  if (!response.ok) throw new Error('Unable to save map layout')
  return response.json() as Promise<FloorLayout>
}

export function newMarkerId(): string {
  return `m_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}
