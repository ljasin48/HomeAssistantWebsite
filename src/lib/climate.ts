export type ClimatePayload = {
  demo: boolean
  available: boolean
  entityId: string | null
  name: string
  hvacMode: string | null
  hvacAction: string | null
  currentTemperatureF: number | null
  targetTemperatureF: number | null
  targetTempLowF: number | null
  targetTempHighF: number | null
  humidity: number | null
  presetMode: string | null
  presetModes: string[]
  hvacModes: string[]
  fanMode: string | null
  fanModes: string[]
  fanRunning: boolean
  equipmentRunning: string
  climateMode: string | null
  occupied: boolean | null
  minTemp: number
  maxTemp: number
  step: number
  scheduleAvailable: boolean
  scheduleNote: string | null
  schedule: ClimateSchedulePeriod[]
}

export type ClimateSchedulePeriod = {
  start: string | null
  climate: string | null
  heatF: number | null
}

export type ClimateActivity = 'heating' | 'cooling' | 'fan' | 'idle'

export async function fetchClimate(): Promise<ClimatePayload> {
  const response = await fetch('/api/climate')
  if (!response.ok) {
    throw new Error('Unable to load thermostat')
  }
  return response.json() as Promise<ClimatePayload>
}

export async function setClimateTemperature(temperature: number): Promise<ClimatePayload> {
  const response = await fetch('/api/climate/temperature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ temperature }),
  })
  if (!response.ok) {
    throw new Error('Unable to set thermostat temperature')
  }
  return response.json() as Promise<ClimatePayload>
}

export async function setClimatePreset(preset: string): Promise<ClimatePayload> {
  const response = await fetch('/api/climate/preset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preset }),
  })
  if (!response.ok) {
    throw new Error('Unable to set thermostat comfort setting')
  }
  return response.json() as Promise<ClimatePayload>
}

export async function setClimateHvacMode(hvacMode: string): Promise<ClimatePayload> {
  const response = await fetch('/api/climate/hvac', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hvac_mode: hvacMode }),
  })
  if (!response.ok) {
    throw new Error('Unable to set thermostat mode')
  }
  return response.json() as Promise<ClimatePayload>
}

export async function setClimateFanMode(fanMode: string): Promise<ClimatePayload> {
  const response = await fetch('/api/climate/fan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fan_mode: fanMode }),
  })
  if (!response.ok) {
    throw new Error('Unable to set thermostat fan mode')
  }
  return response.json() as Promise<ClimatePayload>
}

export function formatClimateTemp(value: number | null): string {
  if (value === null) return '—°F'
  return `${value.toFixed(1)}°F`
}

export function formatSetpointTemp(value: number | null): string {
  if (value === null) return '—°F'
  return `${Math.round(value)}°F`
}

export function displaySetpoint(value: number | null): number | null {
  if (value === null) return null
  return Math.round(value)
}

export function climateSetpoint(data: ClimatePayload): number | null {
  if (data.targetTemperatureF !== null && data.targetTemperatureF > 0) return data.targetTemperatureF
  if (data.targetTempLowF !== null && data.targetTempLowF > 0) return data.targetTempLowF
  if (data.targetTempHighF !== null && data.targetTempHighF > 0) return data.targetTempHighF
  return data.targetTemperatureF
}

export function formatClimateSetpoint(data: ClimatePayload): string {
  if (
    data.hvacMode === 'heat_cool' &&
    data.targetTempLowF !== null &&
    data.targetTempLowF > 0 &&
    data.targetTempHighF !== null &&
    data.targetTempHighF > 0
  ) {
    return `${Math.round(data.targetTempLowF)}–${Math.round(data.targetTempHighF)}°F`
  }
  return formatSetpointTemp(climateSetpoint(data))
}

export function nextWholeSetpoint(current: number, direction: -1 | 1, min: number, max: number): number {
  const next = Math.round(current) + direction
  return Math.max(Math.ceil(min), Math.min(Math.floor(max), next))
}

export function climateActivity(data: ClimatePayload | null, preview?: string | null): ClimateActivity {
  if (preview === 'heating' || preview === 'heat') return 'heating'
  if (preview === 'cooling' || preview === 'cool') return 'cooling'
  if (preview === 'fan') return 'fan'
  if (!data) return 'idle'

  const action = String(data.hvacAction || '').toLowerCase()
  const equipment = String(data.equipmentRunning || '')
    .toLowerCase()
    .replace(/\s+/g, '')
  const parts = equipment.split(',').filter(Boolean)
  const heating = action === 'heating' || parts.some((part) => /heat/.test(part))
  const cooling = action === 'cooling' || parts.some((part) => /cool|comp/.test(part))
  const fanOnly =
    action === 'fan' ||
    data.fanRunning ||
    parts.some((part) => part === 'fan' || part.startsWith('fan'))

  if (heating) return 'heating'
  if (cooling) return 'cooling'
  if (fanOnly) return 'fan'
  return 'idle'
}

export function formatClimateLabel(value: string | null): string {
  if (!value) return '—'
  if (value === 'away_indefinitely') return 'Away indefinitely'
  if (value === 'heat_cool') return 'Heat/Cool'
  return value
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function snapClimateTemp(value: number, min: number, max: number, step: number): number {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1
  const clamped = Math.max(min, Math.min(max, value))
  return Math.round(clamped / safeStep) * safeStep
}
