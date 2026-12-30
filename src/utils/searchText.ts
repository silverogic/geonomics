/**
 * Normalize text for search matching: lowercase and strip diacritics so
 * "Japon" matches "Japón" and "Alemania" matches the displayed Spanish
 * country name regardless of accents or case.
 */
export function normalizeSearchText(value: string): string {
  // Strip only Latin combining diacritical marks (U+0300–U+036F) so
  // accents are ignored without touching other scripts: a blanket
  // \p{M} removal would decompose Hangul jamo, drop Devanagari
  // matra/virama, and strip Japanese dakuten. NFC recomposes the rest.
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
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
