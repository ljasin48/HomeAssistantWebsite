export type DeviceKind = 'light' | 'switch' | 'plug'

export type DeviceRoom = {
  id: string
  name: string
  x: number
  y: number
  w: number
  h: number
}

export type Device = {
  id: string
  name: string
  kind: DeviceKind
  room: string
  state: 'on' | 'off'
  x: number
  y: number
}

export type DevicesPayload = {
  demo: boolean
  rooms: DeviceRoom[]
  devices: Device[]
}

export async function fetchDevices(): Promise<DevicesPayload> {
  const response = await fetch('/api/devices')
  if (!response.ok) {
    throw new Error('Unable to load devices')
  }
  return response.json() as Promise<DevicesPayload>
}

export async function toggleDevice(deviceId: string): Promise<DevicesPayload> {
  const response = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/toggle`, {
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error(`Unable to toggle ${deviceId}`)
  }
  const payload = (await response.json()) as { devices: Device[] }
  return {
    demo: true,
    rooms: [],
    devices: payload.devices,
  }
}

export function roomName(rooms: DeviceRoom[], roomId: string): string {
  return rooms.find((room) => room.id === roomId)?.name ?? roomId
}

export function kindLabel(kind: DeviceKind): string {
  if (kind === 'light') return 'Light'
  if (kind === 'plug') return 'Plug'
  return 'Switch'
}
