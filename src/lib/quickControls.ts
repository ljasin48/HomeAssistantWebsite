export const QUICK_CONTROLS_STORAGE_KEY = 'summit-station.quick-controls'

export type QuickControlsPrefs = {
  ids: string[]
}

export function loadQuickControlsPrefs(): QuickControlsPrefs | null {
  try {
    const raw = window.localStorage.getItem(QUICK_CONTROLS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as QuickControlsPrefs).ids)) {
      return null
    }
    const ids = (parsed as QuickControlsPrefs).ids.filter((id): id is string => typeof id === 'string')
    return { ids }
  } catch {
    return null
  }
}

export function saveQuickControlsPrefs(prefs: QuickControlsPrefs | null): void {
  if (!prefs) {
    window.localStorage.removeItem(QUICK_CONTROLS_STORAGE_KEY)
    return
  }
  window.localStorage.setItem(QUICK_CONTROLS_STORAGE_KEY, JSON.stringify(prefs))
}

export function defaultQuickControlIds(deviceIds: string[]): string[] {
  return [...deviceIds]
}

export function visibleQuickControlIds(deviceIds: string[], prefs: QuickControlsPrefs | null): string[] {
  if (!prefs) return defaultQuickControlIds(deviceIds)
  const known = new Set(deviceIds)
  const seen = new Set<string>()
  const visible: string[] = []
  for (const id of prefs.ids) {
    if (!known.has(id) || seen.has(id)) continue
    seen.add(id)
    visible.push(id)
  }
  return visible
}

export function hiddenQuickControlIds(deviceIds: string[], visibleIds: string[]): string[] {
  const shown = new Set(visibleIds)
  return deviceIds.filter((id) => !shown.has(id))
}

export function moveId(ids: string[], id: string, targetId: string): string[] {
  if (id === targetId) return ids
  const from = ids.indexOf(id)
  const to = ids.indexOf(targetId)
  if (from < 0 || to < 0) return ids
  const next = [...ids]
  next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}

