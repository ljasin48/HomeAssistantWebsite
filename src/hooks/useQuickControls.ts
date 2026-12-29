import { useEffect, useMemo, useRef, useState } from 'react'
import type { Device } from '../lib/devices'
import {
  clearQuickControlsPrefs,
  fetchQuickControlsPrefs,
  hiddenQuickControlIds,
  loadQuickControlsPrefs,
  moveId,
  sameQuickControlsPrefs,
  saveQuickControlsPrefs,
  visibleQuickControlIds,
  type QuickControlsPrefs,
} from '../lib/quickControls'

const POLL_MS = 2000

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
  const [prefs, setPrefs] = useState<QuickControlsPrefs | null>(null)
  const prefsRef = useRef(prefs)
  const savingRef = useRef(false)
  const loadedRef = useRef(false)
  const revisionRef = useRef(0)
  prefsRef.current = prefs

  useEffect(() => {
    let cancelled = false

    const applyRemote = (next: QuickControlsPrefs | null) => {
      if (cancelled || savingRef.current) return
      setPrefs((current) => (sameQuickControlsPrefs(current, next) ? current : next))
    }

    const load = async () => {
      const revision = revisionRef.current
      try {
        const remote = await fetchQuickControlsPrefs()
        if (cancelled || savingRef.current || revision !== revisionRef.current) return
        if (!remote.saved) {
          const local = loadQuickControlsPrefs()
          if (local) {
            savingRef.current = true
            revisionRef.current += 1
            try {
              const saved = await saveQuickControlsPrefs(local)
              if (!cancelled) setPrefs(saved)
            } finally {
              savingRef.current = false
            }
            clearQuickControlsPrefs()
            loadedRef.current = true
            return
          }
        }
        if (remote.saved) clearQuickControlsPrefs()
        applyRemote(remote.prefs)
        loadedRef.current = true
      } catch {
        loadedRef.current = true
      }
    }

    void load()
    const id = window.setInterval(() => {
      if (!loadedRef.current) return
      void load()
    }, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  const deviceIds = useMemo(() => devices.map((device) => device.id), [devices])
  const byId = useMemo(() => new Map(devices.map((device) => [device.id, device])), [devices])
  const visibleIds = useMemo(() => visibleQuickControlIds(deviceIds, prefs), [deviceIds, prefs])
  const hiddenIds = useMemo(() => hiddenQuickControlIds(deviceIds, visibleIds), [deviceIds, visibleIds])

  const persist = (next: QuickControlsPrefs | null) => {
    setPrefs(next)
    prefsRef.current = next
    const revision = ++revisionRef.current
    savingRef.current = true
    void saveQuickControlsPrefs(next)
      .then((saved) => {
        if (revision !== revisionRef.current) return
        setPrefs(saved)
        prefsRef.current = saved
        clearQuickControlsPrefs()
      })
      .catch(() => {
        if (revision !== revisionRef.current) return
        void fetchQuickControlsPrefs()
          .then((remote) => {
            if (revision !== revisionRef.current) return
            setPrefs(remote.prefs)
            prefsRef.current = remote.prefs
          })
          .catch(() => undefined)
      })
      .finally(() => {
        if (revision === revisionRef.current) savingRef.current = false
      })
  }

  const currentIds = () => (prefsRef.current ? prefsRef.current.ids : deviceIds)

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
    const visible = visibleQuickControlIds(deviceIds, prefsRef.current)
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
