import { useEffect, useState } from 'react'
import { fetchDevices, toggleDevice, type Device, type DeviceRoom } from '../lib/devices'

export function useDevices(): {
  rooms: DeviceRoom[]
  devices: Device[]
  demo: boolean
  error: string | null
  loading: boolean
  toggle: (deviceId: string) => Promise<void>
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
    return () => {
      cancelled = true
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
      setError(null)
    } catch {
      setDevices(previous)
      setError('Unable to toggle that device')
    }
  }

  return { rooms, devices, demo, error, loading, toggle }
}
