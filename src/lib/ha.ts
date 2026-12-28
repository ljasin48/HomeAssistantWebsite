export type ConnectionStatus = 'demo' | 'connected' | 'reconnecting' | 'disconnected'

export type HaEntityState = {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
  last_changed?: string
  last_updated?: string
}

export type HealthResponse = {
  ok: boolean
  mode: 'demo' | 'live'
  haConfigured: boolean
  haReachable: boolean
}

export const WEATHER_ENTITY_ID = 'weather.forecast_home'

export function websocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws/ha`
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health')
  if (!response.ok) {
    throw new Error('Health check failed')
  }
  return response.json() as Promise<HealthResponse>
}

export async function fetchEntityState(entityId: string): Promise<HaEntityState> {
  const response = await fetch(`/api/state/${encodeURIComponent(entityId)}`)
  if (!response.ok) {
    throw new Error(`Unable to load ${entityId}`)
  }
  return response.json() as Promise<HaEntityState>
}
