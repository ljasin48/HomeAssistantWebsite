export type FloorId = 'main' | 'upper' | 'basement'

export type MapMarker = {
  id: string
  entityId: string
  x: number
  y: number
  label?: string
  icon?: string
}

export type FloorLayout = {
  floors: Record<FloorId, MapMarker[]>
}

export const FLOORS: { id: FloorId; label: string; src: string }[] = [
  { id: 'main', label: 'Main', src: '/floors/main.svg' },
  { id: 'upper', label: 'Upstairs', src: '/floors/upper.svg' },
  { id: 'basement', label: 'Basement', src: '/floors/basement.svg' },
]

export function emptyLayout(): FloorLayout {
  return { floors: { main: [], upper: [], basement: [] } }
}

export async function fetchLayout(): Promise<FloorLayout> {
  const response = await fetch('/api/layout')
  if (!response.ok) throw new Error('Unable to load map layout')
  return response.json() as Promise<FloorLayout>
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
