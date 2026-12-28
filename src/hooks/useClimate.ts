import { useEffect, useState } from 'react'
import {
  fetchClimate,
  setClimateFanMode,
  setClimateHvacMode,
  setClimatePreset,
  climateSetpoint,
  nextWholeSetpoint,
  setClimateTemperature,
  snapClimateTemp,
  type ClimatePayload,
} from '../lib/climate'

export function useClimate(): {
  data: ClimatePayload | null
  error: string | null
  loading: boolean
  busy: boolean
  setTemperature: (temperature: number) => Promise<void>
  nudgeTemperature: (direction: -1 | 1) => Promise<void>
  setPreset: (preset: string) => Promise<void>
  setHvacMode: (hvacMode: string) => Promise<void>
  setFanMode: (fanMode: string) => Promise<void>
} {
  const [data, setData] = useState<ClimatePayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const payload = await fetchClimate()
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Thermostat is unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    const id = window.setInterval(() => {
      void load()
    }, 8000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  const setTemperature = async (temperature: number) => {
    if (!data) return
    const previous = data
    const next = snapClimateTemp(temperature, data.minTemp, data.maxTemp, data.step)
    setBusy(true)
    setData({ ...data, targetTemperatureF: next })
    try {
      const payload = await setClimateTemperature(next)
      setData(payload)
      setError(null)
    } catch {
      setData(previous)
      setError('Unable to set that temperature')
    } finally {
      setBusy(false)
    }
  }

  const nudgeTemperature = async (direction: -1 | 1) => {
    if (!data) return
    const current = climateSetpoint(data) ?? data.currentTemperatureF
    if (current === null) return
    await setTemperature(nextWholeSetpoint(current, direction, data.minTemp, data.maxTemp))
  }

  const setPreset = async (preset: string) => {
    if (!data) return
    const previous = data
    setBusy(true)
    setData({ ...data, presetMode: preset })
    try {
      const payload = await setClimatePreset(preset)
      setData(payload)
      setError(null)
    } catch {
      setData(previous)
      setError('Unable to set that comfort setting')
    } finally {
      setBusy(false)
    }
  }

  const setHvacMode = async (hvacMode: string) => {
    if (!data) return
    const previous = data
    setBusy(true)
    setData({ ...data, hvacMode })
    try {
      const payload = await setClimateHvacMode(hvacMode)
      setData(payload)
      setError(null)
    } catch {
      setData(previous)
      setError('Unable to set that mode')
    } finally {
      setBusy(false)
    }
  }

  const setFanMode = async (fanMode: string) => {
    if (!data) return
    const previous = data
    setBusy(true)
    setData({ ...data, fanMode, fanRunning: fanMode === 'on' })
    try {
      const payload = await setClimateFanMode(fanMode)
      setData(payload)
      setError(null)
    } catch {
      setData(previous)
      setError('Unable to set that fan mode')
    } finally {
      setBusy(false)
    }
  }

  return { data, error, loading, busy, setTemperature, nudgeTemperature, setPreset, setHvacMode, setFanMode }
}
