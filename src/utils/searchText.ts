/**
 * Normalize text for search matching: lowercase and strip diacritics so
 * "Japon" matches "Japón" and "Alemania" matches the displayed Spanish
 * country name regardless of accents or case.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

/** True when the (already normalized) query appears in any candidate. */
export function matchesSearchText(
  normalizedQuery: string,
  candidates: Array<string | null | undefined>,
): boolean {
  if (!normalizedQuery) return true
  return candidates.some(
    (candidate) => candidate != null && normalizeSearchText(candidate).includes(normalizedQuery),
  )
}
