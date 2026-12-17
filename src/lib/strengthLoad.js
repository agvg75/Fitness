// Prospective only: missing version means legacy, never guess historical equipment.
export const LOAD_BASES = {
  total: "Total / machine weight (lb)",
  per_hand: "Each dumbbell (lb), reps per arm",
  one_dumbbell: "One dumbbell (lb)",
  per_side: "Each side (lb), reps per side",
  one_side: "One side only (lb)",
  bodyweight: "Bodyweight (BW)",
  added: "Added weight (lb)",
  assisted: "Assistance (lb)",
  band: "Band description",
  unknown: "Choose weight convention"
}
export function inferLoadBasis(name, variant, rawLoad) {
  const n = String(name || "").toLowerCase(), v = String(variant || "").toLowerCase()
  const t = n + " " + v, load = String(rawLoad ?? "").trim().toLowerCase()
  if (/assisted.*(?:pull|chin)|(?:pull|chin).*assist/.test(t)) return "assisted"
  if (/weighted.*(?:pull|chin)|(?:pull|chin).*weighted/.test(t)) return "added"
  if (/\b(?:pull[- ]?ups?|chin[- ]?ups?)\b/.test(n)) return /^(bw|bodyweight|—)?$/.test(load) ? "bodyweight" : "added"
  if (/^(bw|bodyweight)$/.test(load)) return "bodyweight"
  if (/band/.test(load) && !/\d/.test(load)) return "band"
  if (/\b(?:one|single) dumbbell\b|goblet|suitcase carry/.test(t)) return "one_dumbbell"
  if (/left only|right only|one side only/.test(t)) return "one_side"
  if (/single[- ]arm|one[- ]arm|unilateral/.test(t)) return "per_side"
  // Alternative-specific descriptors take precedence over the parent exercise name.
  const desc = v || n
  if (/\bor\b|\//.test(desc) && /\b(?:db|dumbbell|barbell|cable|band|pec deck)\b/.test(desc) && /\bor\b/.test(desc)) return "unknown"
  if (/dumbbell overhead triceps extension/.test(desc)) return "unknown"
  if (/\bdumbbells?\b|\bdb\b/.test(desc)) return "per_hand"
  if (/barbell|smith|plate-loaded|machine|pec deck|pulldown|pushdown|cable rope|cable bar|cable curl/.test(desc)) return "total"
  if (/cable|kinesis|crossover|pallof/.test(t)) return /pallof/.test(t) ? "total" : "unknown"
  if (/hammer curl/.test(n)) return "unknown"
  return "unknown"
}
export function latestBodyweight(records, date) {
  const candidates = (Array.isArray(records) ? records : []).map(r => ({
    value: Number(r?.weight_lb), date: String(r?.date || r?.record_date || "").slice(0,10)
  })).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date <= date && Number.isFinite(r.value) && r.value > 0)
    .sort((a,b) => b.date.localeCompare(a.date))
  return candidates[0] || null
}
export function makeLoadMetadata(basis, bodyweight = null) {
  const valid = Object.prototype.hasOwnProperty.call(LOAD_BASES,basis) ? basis : "unknown"
  return { load_convention_version: 1, load_basis: valid,
    ...(bodyweight && ["bodyweight","added","assisted"].includes(valid) ? {bodyweight_lb: bodyweight.value, bodyweight_date: bodyweight.date} : {}) }
}
export function isVersionedLoad(exercise) { return exercise?.load_convention_version === 1 }
export function effectiveEnteredLoad(exercise, raw, legacyLoad) {
  if (!isVersionedLoad(exercise)) return legacyLoad
  const str = String(raw ?? "").trim()
  const numeric = /^\d+(?:\.\d+)?(?:\s*lbs?)?$/i.test(str) ? parseFloat(str) : null
  const bw = Number(exercise.bodyweight_lb)
  switch(exercise.load_basis) {
    case "bodyweight": return /^(BW|bodyweight)$/i.test(str) && bw > 0 ? bw : null
    case "added": return numeric !== null && bw > 0 ? bw + numeric : null
    case "assisted": return numeric !== null && bw > numeric ? bw - numeric : null
    case "band": case "unknown": return null
    default: return numeric !== null && numeric > 0 ? numeric : null
  }
}
export function volumeLoad(exercise, effectiveLoad) {
  if (effectiveLoad == null) return null
  return effectiveLoad * (isVersionedLoad(exercise) && ["per_hand","per_side"].includes(exercise.load_basis) ? 2 : 1)
}
export function recordedSetCount(exercise, legacyCount = 1) {
  if (!isVersionedLoad(exercise)) return legacyCount
  const n = Number(exercise?.actual?.sets ?? exercise?.sets)
  return Number.isInteger(n) && n > 0 ? n : null
}
export function validLoadEntry(exercise) {
  if (!isVersionedLoad(exercise)) return true
  const raw = String(exercise.actual?.load ?? exercise.load ?? "").trim()
  if (exercise.load_basis === "band") return !!raw && !/^\d/.test(raw)
  if (exercise.load_basis === "bodyweight") return /^(BW|bodyweight)$/i.test(raw)
  if (exercise.load_basis === "unknown") return false
  if (!/^\d+(?:\.\d+)?(?:\s*lbs?)?$/i.test(raw)) return false
  return exercise.load_basis === "added" || exercise.load_basis === "assisted" || parseFloat(raw) > 0
}
