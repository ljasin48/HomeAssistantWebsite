export type TeslaSolar = {
  productionKw: number | null
  homeUsageKw: number | null
  gridFlowKw: number | null
  gridState: string | null
}

export type TeslaWallConnector = {
  name: string
  state: string | null
  powerKw: number | null
  vehicle: string | null
  sessionKwh: number | null
  dailyKwh: number | null
  lifetimeKwh: number | null
}

export type TeslaVehicle = {
  id: string
  name: string
  model?: string | null
  chargePercent: number | null
  rangeMiles: number | null
  chargingState: string | null
  chargeLimitPercent: number | null
  location: string | null
  climateOn: boolean | null
  insideTempF: number | null
  available?: boolean
}

export type TeslaMissing = {
  solar: boolean
  wallConnector: boolean
  model3: boolean
  modelY: boolean
}

export type TeslaSummary = {
  producedKwh: number | null
  usedKwh: number | null
  exportedKwh: number | null
  importedKwh: number | null
}

export type TeslaPayload = {
  demo: boolean
  connected: boolean
  reason: string
  setupHint: string | null
  solar: TeslaSolar | null
  wallConnector: TeslaWallConnector | null
  vehicles: TeslaVehicle[]
  summary: TeslaSummary | null
  missing?: TeslaMissing
}

export async function fetchTesla(options?: { missing?: boolean }): Promise<TeslaPayload> {
  const params = new URLSearchParams()
  if (options?.missing) params.set('missing', '1')
  const query = params.toString()
  const response = await fetch(`/api/tesla${query ? `?${query}` : ''}`, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error('Unable to load Tesla data')
  }
  return response.json() as Promise<TeslaPayload>
}

export function formatKw(value: number | null): string {
  if (value === null) return '—'
  return `${value.toFixed(1)} kW`
}

export function formatKwh(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kWh`
}

export function formatPercent(value: number | null): string {
  if (value === null) return '—'
  return `${Math.round(value)}%`
}

export function chargingLabel(state: string | null): string {
  if (!state) return 'Unknown'
  const labels: Record<string, string> = {
    charging: 'Charging',
    charging_reduced: 'Charging',
    charging_finished: 'Charge complete',
    complete: 'Charge complete',
    idle: 'Idle',
    ready: 'Ready',
    connected: 'Connected',
    not_connected: 'Not connected',
    disconnected: 'Disconnected',
    waiting_car: 'Waiting for car',
    negotiating: 'Negotiating',
    starting: 'Starting',
    stopped: 'Stopped',
    no_power: 'No power',
    booting: 'Booting',
    error: 'Error',
    unknown: 'Unknown',
    unavailable: 'Unavailable',
  }
  return labels[state] ?? state.replace(/_/g, ' ')
}
