import { COUNTRIES } from '../data/countries'

export const FAVORITE_COUNTRIES_STORAGE_KEY = 'geonomics_favorite_countries'

const KNOWN_COUNTRY_IDS = new Set(COUNTRIES.map((country) => country.id))

/**
 * Loads favorite country ids (ISO alpha-3, e.g. 'KOR') from localStorage.
 * Returns an empty list for missing, corrupted, or unexpected stored values.
 */
export function loadFavoriteCountryIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_COUNTRIES_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const ids: string[] = []
    for (const value of parsed) {
      if (typeof value === 'string' && KNOWN_COUNTRY_IDS.has(value) && !ids.includes(value)) {
        ids.push(value)
      }
    }
    return ids
  } catch {
    return []
  }
}

export function saveFavoriteCountryIds(ids: string[]): void {
  try {
    localStorage.setItem(FAVORITE_COUNTRIES_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage unavailable (private mode, quota) — favorites just won't persist.
  }
}
