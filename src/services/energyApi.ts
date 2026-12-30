import type { Language } from '../types/economics'

const PROXY_URL = (import.meta.env?.VITE_STOCK_PROXY_URL as string | undefined)?.replace(/\/$/, '')
const CACHE_TTL_MS = 60 * 1000

export type CommodityIconType = 'oil' | 'gas' | 'gold' | 'silver'

export interface EnergyBenchmark {
  symbol: string
  code: string
  unit: string
  decimals: number
  iconType: CommodityIconType
  names: Record<Language, string>
}

export const ENERGY_BENCHMARKS: EnergyBenchmark[] = [
  {
    symbol: 'CL=F',
    code: 'WTI',
    unit: 'bbl',
    decimals: 2,
    iconType: 'oil',
    names: {
      ko: 'WTI 원유',
      en: 'WTI Crude',
      ja: 'WTI原油',
      es: 'WTI Crudo',
      zh: 'WTI 原油',
      hi: 'WTI क्रूड',
    },
  },
  {
    symbol: 'BZ=F',
    code: 'Brent',
    unit: 'bbl',
    decimals: 2,
    iconType: 'oil',
    names: {
      ko: '브렌트유',
      en: 'Brent Crude',
      ja: 'ブレント原油',
      es: 'Brent Crudo',
      zh: '布伦特原油',
      hi: 'ब्रेंट क्रूड',
    },
  },
  {
    symbol: 'NG=F',
    code: 'NatGas',
    unit: 'MMBtu',
    decimals: 3,
    iconType: 'gas',
    names: {
      ko: '천연가스',
      en: 'Natural Gas',
      ja: '天然ガス',
      es: 'Gas Natural',
      zh: '天然气',
      hi: 'प्राकृतिक गैस',
    },
  },
  {
    symbol: 'RB=F',
    code: 'Gasoline',
    unit: 'gal',
    decimals: 4,
    iconType: 'oil',
    names: {
      ko: '휘발유 선물',
      en: 'Gasoline',
      ja: 'ガソリン先物',
      es: 'Gasolina',
      zh: '汽油期货',
      hi: 'गैसोलीन',
    },
  },
  {
    symbol: 'GC=F',
    code: 'Gold',
    unit: 'oz',
    decimals: 2,
    iconType: 'gold',
    names: {
      ko: '금',
      en: 'Gold',
      ja: '金',
      es: 'Oro',
      zh: '黄金',
      hi: 'सोना',
    },
  },
  {
    symbol: 'SI=F',
    code: 'Silver',
    unit: 'oz',
    decimals: 2,
    iconType: 'silver',
    names: {
      ko: '은',
      en: 'Silver',
      ja: '銀',
      es: 'Plata',
      zh: '白银',
      hi: 'चांदी',
    },
  },
]

export interface EnergyQuote {
  price: number
  prevClose: number | null
  changePct: number | null
  currency: string
  isOpen: boolean
  /** Intraday high/low; null when the Worker or market does not provide them. */
  dayHigh?: number | null
  dayLow?: number | null
  /** Today's cumulative volume (contracts for futures, coins for crypto). */
  volume?: number | null
}

export interface AssetHistory {
  closes: number[]
  volumes: (number | null)[]
  currency: string | null
}

const quoteCaches = new Map<string, { quotes: Record<string, EnergyQuote>; fetchedAt: number }>()

/**
 * Fetches near-real-time global energy futures quotes via the Cloudflare Worker (/?symbols=...).
 * Returns an empty map silently when the proxy is not configured or unavailable.
 */
export async function fetchLiveEnergyQuotes(
  forceRefresh = false
): Promise<Record<string, EnergyQuote>> {
  return (await fetchQuotes(ENERGY_BENCHMARKS.map((b) => b.symbol), forceRefresh)).quotes
}

/** Fetches quotes for the full commodities/assets tab symbol set. */
export async function fetchLiveAssetQuotes(
  forceRefresh = false
): Promise<Record<string, EnergyQuote>> {
  return (await fetchQuotes(ASSET_BENCHMARKS.map((b) => b.symbol), forceRefresh)).quotes
}

export interface QuoteFetchResult {
  quotes: Record<string, EnergyQuote>
  /** When these quotes were actually received from the Worker. */
  fetchedAt: number | null
  /** False when the refresh failed and `quotes` is a stale cache fallback. */
  fresh: boolean
}

/** Like fetchLiveAssetQuotes, but distinguishes a fresh fetch from a
 *  stale-cache fallback so callers can show an honest "as of" time. */
export async function fetchLiveAssetQuotesDetailed(
  forceRefresh = false
): Promise<QuoteFetchResult> {
  return fetchQuotes(ASSET_BENCHMARKS.map((b) => b.symbol), forceRefresh)
}

async function fetchQuotes(
  symbols: string[],
  forceRefresh = false
): Promise<QuoteFetchResult> {
  const cacheKey = symbols.join(',')
  const cached = quoteCaches.get(cacheKey)
  if (!PROXY_URL) {
    return { quotes: cached?.quotes || {}, fetchedAt: cached?.fetchedAt ?? null, fresh: false }
  }

  const now = Date.now()
  if (!forceRefresh && cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return { quotes: cached.quotes, fetchedAt: cached.fetchedAt, fresh: true }
  }
  try {
    const res = await fetch(
      `${PROXY_URL}/?symbols=${encodeURIComponent(symbols.join(','))}`,
      { signal: AbortSignal.timeout(5000) }
    )
    if (!res.ok) return { quotes: cached?.quotes || {}, fetchedAt: cached?.fetchedAt ?? null, fresh: false }

    const json = (await res.json()) as {
      quotes?: Record<
        string,
        {
          price?: number
          prevClose?: number | null
          changePct?: number | null
          currency?: string
          isOpen?: boolean
          dayHigh?: number | null
          dayLow?: number | null
          volume?: number | null
        }
      >
    }

    const result: Record<string, EnergyQuote> = {}
    for (const sym of symbols) {
      const q = json.quotes?.[sym]
      if (q && typeof q.price === 'number') {
        result[sym] = {
          price: q.price,
          prevClose: q.prevClose ?? null,
          changePct: q.changePct ?? null,
          currency: q.currency || 'USD',
          isOpen: !!q.isOpen,
          dayHigh: typeof q.dayHigh === 'number' ? q.dayHigh : null,
          dayLow: typeof q.dayLow === 'number' ? q.dayLow : null,
          volume: typeof q.volume === 'number' ? q.volume : null,
        }
      }
    }

    if (Object.keys(result).length > 0) {
      quoteCaches.set(cacheKey, { quotes: result, fetchedAt: now })
      return { quotes: result, fetchedAt: now, fresh: true }
    }
    // Empty payload: keep showing the previous cache, marked stale.
    return { quotes: cached?.quotes || {}, fetchedAt: cached?.fetchedAt ?? null, fresh: false }
  } catch {
    return { quotes: cached?.quotes || {}, fetchedAt: cached?.fetchedAt ?? null, fresh: false }
  }
}

export type AssetCategory = 'energy' | 'precious' | 'industrial' | 'agriculture' | 'crypto' | 'rates'

export interface AssetBenchmark extends EnergyBenchmark {
  category: AssetCategory
}

const names = (ko: string, en: string, ja: string, es: string, zh: string, hi: string): Record<Language, string> => ({
  ko,
  en,
  ja,
  es,
  zh,
  hi,
})

/**
 * Full symbol set for the commodities/assets tab. The first six reuse the
 * ticker benchmarks already verified live; the rest follow the same Yahoo
 * futures/crypto symbol pattern through the same Worker proxy. Symbols that
 * return no quote are shown as unavailable instead of breaking the tab.
 */
export const ASSET_BENCHMARKS: AssetBenchmark[] = [
  ...ENERGY_BENCHMARKS.map((b) => ({
    ...b,
    category: (b.code === 'Gold' || b.code === 'Silver' ? 'precious' : 'energy') as AssetCategory,
  })),
  { symbol: 'PL=F', code: 'Platinum', unit: 'oz', decimals: 2, iconType: 'silver', category: 'precious', names: names('백금', 'Platinum', 'プラチナ', 'Platino', '铂金', 'प्लैटिनम') },
  { symbol: 'PA=F', code: 'Palladium', unit: 'oz', decimals: 2, iconType: 'silver', category: 'precious', names: names('팔라듐', 'Palladium', 'パラジウム', 'Paladio', '钯金', 'पैलेडियम') },
  { symbol: 'HG=F', code: 'Copper', unit: 'lb', decimals: 4, iconType: 'oil', category: 'industrial', names: names('구리', 'Copper', '銅', 'Cobre', '铜', 'तांबा') },
  { symbol: 'ZW=F', code: 'Wheat', unit: 'bu', decimals: 2, iconType: 'gas', category: 'agriculture', names: names('밀', 'Wheat', '小麦', 'Trigo', '小麦', 'गेहूं') },
  { symbol: 'ZC=F', code: 'Corn', unit: 'bu', decimals: 2, iconType: 'gas', category: 'agriculture', names: names('옥수수', 'Corn', 'トウモロコシ', 'Maíz', '玉米', 'मक्का') },
  { symbol: 'ZS=F', code: 'Soybean', unit: 'bu', decimals: 2, iconType: 'gas', category: 'agriculture', names: names('대두', 'Soybean', '大豆', 'Soja', '大豆', 'सोयाबीन') },
  { symbol: 'KC=F', code: 'Coffee', unit: 'lb', decimals: 2, iconType: 'gas', category: 'agriculture', names: names('커피', 'Coffee', 'コーヒー', 'Café', '咖啡', 'कॉफ़ी') },
  { symbol: 'SB=F', code: 'Sugar', unit: 'lb', decimals: 2, iconType: 'gas', category: 'agriculture', names: names('설탕', 'Sugar', '砂糖', 'Azúcar', '糖', 'चीनी') },
  { symbol: 'BTC-USD', code: 'Bitcoin', unit: 'BTC', decimals: 0, iconType: 'gold', category: 'crypto', names: names('비트코인', 'Bitcoin', 'ビットコイン', 'Bitcoin', '比特币', 'बिटकॉइन') },
  { symbol: 'ETH-USD', code: 'Ethereum', unit: 'ETH', decimals: 0, iconType: 'silver', category: 'crypto', names: names('이더리움', 'Ethereum', 'イーサリアム', 'Ethereum', '以太坊', 'एथेरियम') },
  { symbol: '^TNX', code: 'US10Y', unit: '%', decimals: 3, iconType: 'gas', category: 'rates', names: names('미 국채 10년물', 'US 10Y Yield', '米10年債利回り', 'Bono EE. UU. 10A', '美国10年期国债', 'अमेरिकी 10-वर्षीय') },
  { symbol: 'DX-Y.NYB', code: 'DXY', unit: 'idx', decimals: 2, iconType: 'gas', category: 'rates', names: names('달러인덱스', 'Dollar Index', 'ドル指数', 'Índice dólar', '美元指数', 'डॉलर सूचकांक') },
]

let cachedHistory: Record<string, AssetHistory> | null = null
let historyFetchedAt = 0
const HISTORY_CACHE_TTL_MS = 60 * 60 * 1000

/**
 * Fetches daily close history (for sparklines) via the Worker ?history=
 * endpoint. Returns an empty map silently when unavailable, so cards fall
 * back to the v1 layout.
 */
export async function fetchLiveAssetHistory(
  forceRefresh = false
): Promise<Record<string, AssetHistory>> {
  if (!PROXY_URL) return {}

  const now = Date.now()
  if (!forceRefresh && cachedHistory && now - historyFetchedAt < HISTORY_CACHE_TTL_MS) {
    return cachedHistory
  }

  const symbols = ASSET_BENCHMARKS.map((b) => b.symbol)
  try {
    const res = await fetch(
      `${PROXY_URL}/?history=${encodeURIComponent(symbols.join(','))}&range=1mo`,
      { signal: AbortSignal.timeout(8000) }
    )
    if (!res.ok) return cachedHistory || {}

    const json = (await res.json()) as {
      history?: Record<string, { closes?: number[]; volumes?: (number | null)[]; currency?: string | null }>
    }

    const result: Record<string, AssetHistory> = {}
    for (const sym of symbols) {
      const h = json.history?.[sym]
      if (h && Array.isArray(h.closes) && h.closes.length >= 2) {
        result[sym] = {
          closes: h.closes,
          volumes: Array.isArray(h.volumes) ? h.volumes : [],
          currency: h.currency ?? null,
        }
      }
    }

    if (Object.keys(result).length > 0) {
      cachedHistory = result
      historyFetchedAt = now
    }
    return result
  } catch {
    return cachedHistory || {}
  }
}
