export const QUICK_CONTROLS_STORAGE_KEY = 'summit-station.quick-controls'

export type QuickControlsPrefs = {
  ids: string[]
}

export type QuickControlsServerState = {
  saved: boolean
  prefs: QuickControlsPrefs | null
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

export function clearQuickControlsPrefs(): void {
  try {
    window.localStorage.removeItem(QUICK_CONTROLS_STORAGE_KEY)
  } catch {
    // Ignore storage access errors; the server list is the source of truth.
  }
}

export async function fetchQuickControlsPrefs(): Promise<QuickControlsServerState> {
  const response = await fetch('/api/quick-controls')
  if (!response.ok) throw new Error('Unable to load quick controls')
  return parseQuickControlsPayload(await response.json())
}

export async function saveQuickControlsPrefs(prefs: QuickControlsPrefs | null): Promise<QuickControlsPrefs | null> {
  const response = await fetch('/api/quick-controls', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: prefs ? prefs.ids : null }),
  })
  if (!response.ok) throw new Error('Unable to save quick controls')
  return parseQuickControlsPayload(await response.json()).prefs
}

export function sameQuickControlsPrefs(left: QuickControlsPrefs | null, right: QuickControlsPrefs | null): boolean {
  if (left === right) return true
  if (!left || !right) return false
  if (left.ids.length !== right.ids.length) return false
  return left.ids.every((id, index) => id === right.ids[index])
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

function parseQuickControlsPayload(payload: unknown): QuickControlsServerState {
  if (!payload || typeof payload !== 'object') return { saved: false, prefs: null }
  const record = payload as { saved?: unknown; ids?: unknown }
  const saved = record.saved === true
  if (record.ids === null || record.ids === undefined) return { saved, prefs: null }
  if (!Array.isArray(record.ids)) return { saved: false, prefs: null }
  const ids = record.ids.filter((id): id is string => typeof id === 'string')
  return { saved, prefs: { ids } }
}
