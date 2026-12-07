// Durable, per-account gym draft snapshots. No network dependency.
export const GYM_DRAFT_KEY = "lift-session-draft-v1"
export const MAX_DRAFT_AGE_MS = 30 * 86400000
export function readGymDraft(storage, userId, now = Date.now()) {
  if (!storage || !userId) return null
  try {
    const raw = storage.getItem(GYM_DRAFT_KEY)
    if (!raw) return null
    const value = JSON.parse(raw)
    if (!value || typeof value !== "object" || Array.isArray(value)) return null
    if (value.userId != null && value.userId !== userId) return null
    if (!value.sessions || typeof value.sessions !== "object" || Array.isArray(value.sessions)) return null
    const savedAt = Number(value.savedAt)
    if (!Number.isFinite(savedAt) || savedAt > now + 60000 || now - savedAt > MAX_DRAFT_AGE_MS) return null
    return value
  } catch { return null }
}
export function saveGymDraft(storage, draft, userId, now = Date.now()) {
  if (!storage || !userId) return false
  try {
    storage.setItem(GYM_DRAFT_KEY, JSON.stringify({ ...draft, userId, savedAt: now, version: 2 }))
    return true
  } catch { return false }
}
export function fieldEditsFromSessionStore(sessions, allowed = {}) {
  const out = {}
  for (const [day, daySessions] of Object.entries(sessions || {})) {
    if (!daySessions || typeof daySessions !== "object" || Array.isArray(daySessions)) continue
    const ids = allowed[day] ? new Set(allowed[day].map(String)) : null
    for (const [id, value] of Object.entries(daySessions)) {
      if (ids && !ids.has(String(id))) continue
      if (!value || typeof value !== "object" || Array.isArray(value)) continue
      if (!["sets","reps","load","notes"].some(k => Object.prototype.hasOwnProperty.call(value,k))) continue
      out[day + "_" + id] = Object.fromEntries(["sets","reps","load","notes"].filter(k =>
        Object.prototype.hasOwnProperty.call(value,k)).map(k => [k,value[k]]))
    }
  }
  return out
}
export function mergeHydratedFields(current, incoming) {
  // Current unsaved user edits always win over stale remote wt-sessions.
  return { ...incoming, ...current }
}
