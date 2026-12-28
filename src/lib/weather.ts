import type { HaEntityState } from './ha'

export type WeatherSnapshot = {
  condition: string
  temperatureF: number | null
}

const DEMO_WEATHER: WeatherSnapshot = {
  condition: 'partlycloudy',
  temperatureF: 72,
}

export function weatherFromEntity(entity: HaEntityState | null, demo: boolean): WeatherSnapshot {
  if (!entity) {
    return demo ? DEMO_WEATHER : { condition: 'unknown', temperatureF: null }
  }

  const raw = entity.attributes.temperature
  const unit = String(entity.attributes.temperature_unit ?? '')
  const numeric = typeof raw === 'number' ? raw : Number(raw)
  const temperatureF = Number.isFinite(numeric) ? toFahrenheit(numeric, unit) : demo ? DEMO_WEATHER.temperatureF : null

  return {
    condition: entity.state || (demo ? DEMO_WEATHER.condition : 'unknown'),
    temperatureF,
  }
}

export function formatTemperatureF(value: number | null): string {
  if (value === null) return '—°F'
  return `${Math.round(value)}°F`
}

function toFahrenheit(value: number, unit: string): number {
  const normalized = unit.trim().toLowerCase()
  if (normalized.includes('f')) return value
  return (value * 9) / 5 + 32
}
