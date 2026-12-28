export type TeslaSolar = {
  productionKw: number | null
  homeUsageKw: number | null
  gridFlowKw: number | null
  gridState: string | null
  panelCount: number
  capacityKw: number
}

export type EnergyPeriod = 'day' | 'month' | 'year' | 'total'

export type TeslaWallConnector = {
  name: string
  state: string | null
  powerKw: number | null
  vehicle: string | null
  connected?: boolean
  sessionKwh: number | null
  dailyKwh: number | null
  lifetimeKwh: number | null
  voltageV: number | null
  currentA: number | null
}

export type EnergyPeriodCoverage = {
  partial: boolean
  daysAvailable: number
  daysExpected: number | null
  from: string | null
  to: string | null
  note: string | null
}

export type EnergyPeriodTotals = {
  producedKwh: number | null
  usedKwh: number | null
  exportedKwh: number | null
  importedKwh: number | null
  wallKwh: number | null
  energyOffsetPercent: number | null
  coverage: EnergyPeriodCoverage
}

export type TeslaEnergyPeriods = Record<EnergyPeriod, EnergyPeriodTotals>

export type TeslaVehicle = {
  id: string
  name: string
  model?: string | null
  chargePercent: number | null
  rangeMiles: number | null
  chargingState: string | null
  chargeLimitPercent: number | null
  chargeLimitMin?: number
  chargeLimitMax?: number
  chargeLimitStep?: number
  location: string | null
  climateOn: boolean | null
  insideTempF: number | null
  available?: boolean
  canWake?: boolean
  canControlClimate?: boolean
  canToggleCharge?: boolean
  pluggedIn?: boolean
  frunkState?: string | null
  trunkState?: string | null
  lockState?: string | null
  canOpenFrunk?: boolean
  canControlTrunk?: boolean
  canControlLock?: boolean
  canHomelink?: boolean
  chargeTimeToFullAt?: string | null
  chargeTimeRemainingMinutes?: number | null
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
  energyOffsetPercent: number | null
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
  periods: TeslaEnergyPeriods | null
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

export async function wakeTeslaVehicle(vehicleId: string): Promise<TeslaPayload> {
  const response = await fetch(`/api/tesla/vehicles/${encodeURIComponent(vehicleId)}/wake`, {
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error('Unable to wake vehicle')
  }
  return response.json() as Promise<TeslaPayload>
}

export async function setTeslaVehicleClimate(vehicleId: string, on: boolean): Promise<TeslaPayload> {
  const response = await fetch(`/api/tesla/vehicles/${encodeURIComponent(vehicleId)}/climate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ on }),
  })
  if (!response.ok) {
    throw new Error('Unable to change vehicle climate')
  }
  return response.json() as Promise<TeslaPayload>
}

export async function toggleTeslaVehicleCharge(vehicleId: string): Promise<TeslaPayload> {
  const response = await fetch(`/api/tesla/vehicles/${encodeURIComponent(vehicleId)}/charge`, {
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error('Unable to change charging')
  }
  return response.json() as Promise<TeslaPayload>
}

export function chargeBelowLimit(vehicle: TeslaVehicle): boolean {
  return (
    vehicle.chargePercent !== null &&
    vehicle.chargeLimitPercent !== null &&
    vehicle.chargePercent < vehicle.chargeLimitPercent
  )
}

export function vehiclePluggedIn(vehicle: TeslaVehicle): boolean {
  if (vehicle.pluggedIn === false) return false
  const state = (vehicle.chargingState ?? '').toLowerCase()
  return state !== 'disconnected' && state !== 'not_connected'
}

export function vehicleIsCharging(vehicle: TeslaVehicle): boolean {
  const state = (vehicle.chargingState ?? '').toLowerCase()
  return state === 'charging' || state === 'charging_reduced' || state === 'starting'
}

export function chargeTimeRemainingMinutes(vehicle: TeslaVehicle, now = Date.now()): number | null {
  if (vehicle.chargeTimeToFullAt) {
    const at = Date.parse(vehicle.chargeTimeToFullAt)
    if (Number.isFinite(at) && at > now) {
      return Math.max(1, Math.round((at - now) / 60_000))
    }
  }
  if (typeof vehicle.chargeTimeRemainingMinutes === 'number' && vehicle.chargeTimeRemainingMinutes > 0) {
    return Math.round(vehicle.chargeTimeRemainingMinutes)
  }
  return null
}

export function formatChargeTimeRemaining(minutes: number | null): string | null {
  if (minutes === null || minutes <= 0) return null
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`
  if (hours > 0) return `${hours}h`
  return `${rest}m`
}

export function canToggleCharge(vehicle: TeslaVehicle): boolean {
  return (
    Boolean(vehicle.canToggleCharge) &&
    vehicle.available !== false &&
    vehiclePluggedIn(vehicle) &&
    chargeBelowLimit(vehicle)
  )
}

async function postVehicleCommand(vehicleId: string, command: string): Promise<TeslaPayload> {
  const response = await fetch(`/api/tesla/vehicles/${encodeURIComponent(vehicleId)}/${command}`, {
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error(`Unable to run ${command}`)
  }
  return response.json() as Promise<TeslaPayload>
}

export function openTeslaVehicleFrunk(vehicleId: string): Promise<TeslaPayload> {
  return postVehicleCommand(vehicleId, 'frunk')
}

export function toggleTeslaVehicleTrunk(vehicleId: string): Promise<TeslaPayload> {
  return postVehicleCommand(vehicleId, 'trunk')
}

export function toggleTeslaVehicleLock(vehicleId: string): Promise<TeslaPayload> {
  return postVehicleCommand(vehicleId, 'lock')
}

export function pressTeslaVehicleHomelink(vehicleId: string): Promise<TeslaPayload> {
  return postVehicleCommand(vehicleId, 'homelink')
}

export async function setTeslaVehicleChargeLimit(vehicleId: string, limit: number): Promise<TeslaPayload> {
  const response = await fetch(`/api/tesla/vehicles/${encodeURIComponent(vehicleId)}/charge-limit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ limit }),
  })
  if (!response.ok) {
    throw new Error('Unable to change charge limit')
  }
  return response.json() as Promise<TeslaPayload>
}

export function formatKw(value: number | null): string {
  if (value === null) return '—'
  return `${value.toFixed(1)} kW`
}

export function formatVolts(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value.toFixed(1)} V`
}

export function formatAmps(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value.toFixed(1)} A`
}

export function formatKwh(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kWh`
}

export function formatLifetimeKwh(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Unavailable'
  return formatKwh(value)
}

export const ENERGY_PERIODS: EnergyPeriod[] = ['day', 'month', 'year', 'total']

export function periodButtonLabel(period: EnergyPeriod): string {
  if (period === 'day') return 'Day'
  if (period === 'month') return 'Month'
  if (period === 'year') return 'Year'
  return 'Lifetime'
}

export function periodEnergyLabel(period: EnergyPeriod): string {
  if (period === 'day') return 'Today'
  if (period === 'month') return 'Month'
  if (period === 'year') return 'Year'
  return 'Lifetime'
}

export function periodGridLabel(period: EnergyPeriod, direction: 'Exported' | 'Imported'): string {
  if (period === 'day') return `${direction} today`
  if (period === 'total') return `${direction} lifetime`
  return `${direction} ${period}`
}

export function formatOffsetPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Unavailable'
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}

export function formatPercent(value: number | null): string {
  if (value === null) return '—'
  return `${Math.round(value)}%`
}

export const SOLAR_PANEL_COUNT = 20
export const SOLAR_CAPACITY_KW = 8.6
export const SOLAR_REAL_WORLD_MAX_KW = 7.5

export function solarGlowIntensity(productionKw: number | null): number {
  if (productionKw === null || !Number.isFinite(productionKw) || productionKw <= 0) return 0
  return Math.min(1, productionKw / SOLAR_REAL_WORLD_MAX_KW)
}

export const WALL_CONNECTOR_GLOW_MAX_KW = 11.5

export function wallConnectorGlowIntensity(powerKw: number | null): number {
  if (powerKw === null || !Number.isFinite(powerKw) || powerKw <= 0.05) return 0
  return Math.min(1, powerKw / WALL_CONNECTOR_GLOW_MAX_KW)
}

export function wallConnectorIsCharging(wallConnector: Pick<TeslaWallConnector, 'state' | 'powerKw'>): boolean {
  const state = (wallConnector.state ?? '').toLowerCase()
  return state === 'charging' || state === 'charging_reduced' || (wallConnector.powerKw ?? 0) > 0.05
}

export function wallConnectorIsConnected(wallConnector: Pick<TeslaWallConnector, 'connected' | 'vehicle'>): boolean {
  if (wallConnector.connected === true) return true
  if (wallConnector.connected === false) return false
  return Boolean(wallConnector.vehicle)
}

export function wallConnectorLabel(wallConnector: Pick<TeslaWallConnector, 'state' | 'powerKw' | 'connected' | 'vehicle'>): string {
  if (wallConnectorIsCharging(wallConnector)) return 'Charging'
  if (wallConnectorIsConnected(wallConnector)) return 'Idle'
  return 'Disconnected'
}

export function wallConnectorTone(wallConnector: Pick<TeslaWallConnector, 'state' | 'powerKw' | 'connected' | 'vehicle'>): string {
  const label = wallConnectorLabel(wallConnector)
  if (label === 'Charging') return 'bg-emerald-400/15 text-emerald-300'
  if (label === 'Idle') return 'bg-white/8 text-slate-300'
  return 'bg-white/8 text-slate-300'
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

export function vehicleChargingLabel(state: string | null): string {
  if ((state ?? '').toLowerCase() === 'disconnected') return 'Unplugged'
  return chargingLabel(state)
}

export function batteryTone(charge: number | null): string {
  if (charge === null) return 'text-slate-100'
  if (charge < 20) return 'text-rose-200'
  if (charge < 50) return 'text-amber-200'
  return 'text-emerald-200'
}

export function batteryBarClass(charge: number | null): string {
  if (charge === null) return 'bg-slate-500'
  if (charge < 20) return 'bg-rose-400'
  if (charge < 50) return 'bg-amber-400'
  return 'bg-emerald-400'
}
