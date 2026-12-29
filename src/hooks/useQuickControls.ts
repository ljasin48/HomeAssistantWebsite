import { useMemo, useState } from 'react'
import type { Device } from '../lib/devices'
import {
  hiddenQuickControlIds,
  loadQuickControlsPrefs,
  moveId,
  saveQuickControlsPrefs,
  visibleQuickControlIds,
  type QuickControlsPrefs,
} from '../lib/quickControls'

export function useQuickControls(devices: Device[]): {
  visibleDevices: Device[]
  hiddenDevices: Device[]
  customized: boolean
  hide: (deviceId: string) => void
  add: (deviceId: string) => void
  move: (deviceId: string, targetId: string) => void
  shift: (deviceId: string, delta: number) => void
  reset: () => void
} {
  const [prefs, setPrefs] = useState<QuickControlsPrefs | null>(() =>
    typeof window === 'undefined' ? null : loadQuickControlsPrefs(),
  )

  const deviceIds = useMemo(() => devices.map((device) => device.id), [devices])
  const byId = useMemo(() => new Map(devices.map((device) => [device.id, device])), [devices])
  const visibleIds = useMemo(() => visibleQuickControlIds(deviceIds, prefs), [deviceIds, prefs])
  const hiddenIds = useMemo(() => hiddenQuickControlIds(deviceIds, visibleIds), [deviceIds, visibleIds])

  const persist = (next: QuickControlsPrefs | null) => {
    setPrefs(next)
    saveQuickControlsPrefs(next)
  }

  const currentIds = () => (prefs ? prefs.ids : deviceIds)

  const hide = (deviceId: string) => {
    persist({ ids: currentIds().filter((id) => id !== deviceId) })
  }

  const add = (deviceId: string) => {
    if (!byId.has(deviceId)) return
    const ids = currentIds().filter((id) => id !== deviceId)
    persist({ ids: [...ids, deviceId] })
  }

  const move = (deviceId: string, targetId: string) => {
    persist({ ids: moveId(currentIds(), deviceId, targetId) })
  }

  const shift = (deviceId: string, delta: number) => {
    const visible = visibleQuickControlIds(deviceIds, prefs)
    const index = visible.indexOf(deviceId)
    const neighbor = visible[index + delta]
    if (!neighbor) return
    persist({ ids: moveId(currentIds(), deviceId, neighbor) })
  }

  const reset = () => {
    persist(null)
  }

  return {
    visibleDevices: visibleIds.map((id) => byId.get(id)).filter((device): device is Device => Boolean(device)),
    hiddenDevices: hiddenIds.map((id) => byId.get(id)).filter((device): device is Device => Boolean(device)),
    customized: prefs !== null,
    hide,
    add,
    move,
    shift,
    reset,
  }
}
