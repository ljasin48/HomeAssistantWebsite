import { useEffect, useState } from 'react'
import {
  fetchDevices,
  setDeviceBrightness,
  toggleDevice,
  type Device,
  type DeviceRoom,
} from '../lib/devices'

export function useDevices(): {
  rooms: DeviceRoom[]
  devices: Device[]
  demo: boolean
  error: string | null
  loading: boolean
  toggle: (deviceId: string) => Promise<void>
  setBrightness: (deviceId: string, brightness: number) => Promise<void>
} {
  const [rooms, setRooms] = useState<DeviceRoom[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [demo, setDemo] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const payload = await fetchDevices()
        if (!cancelled) {
          setRooms(payload.rooms)
          setDevices(payload.devices)
          setDemo(payload.demo)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Device controls are unavailable')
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

  const toggle = async (deviceId: string) => {
    const previous = devices
    setDevices((current) =>
      current.map((device) =>
        device.id === deviceId ? { ...device, state: device.state === 'on' ? 'off' : 'on' } : device,
      ),
    )
    try {
      const payload = await toggleDevice(deviceId)
      setDevices(payload.devices)
      if (payload.rooms.length > 0) setRooms(payload.rooms)
      setDemo(payload.demo)
      setError(null)
    } catch {
      setDevices(previous)
      setError('Unable to toggle that device')
    }
  }

  const setBrightness = async (deviceId: string, brightness: number) => {
    const previous = devices
    const next = Math.max(0, Math.min(100, Math.round(brightness)))
    setDevices((current) =>
      current.map((device) =>
        device.id === deviceId
          ? { ...device, brightness: next, state: next > 0 ? 'on' : 'off' }
          : device,
      ),
    )
    try {
      const payload = await setDeviceBrightness(deviceId, next)
      setDevices(payload.devices)
      if (payload.rooms.length > 0) setRooms(payload.rooms)
      setDemo(payload.demo)
      setError(null)
    } catch {
      setDevices(previous)
      setError('Unable to set that brightness')
    }
  }

  return { rooms, devices, demo, error, loading, toggle, setBrightness }
}
