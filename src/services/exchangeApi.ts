import type { ExchangeRates } from '../types/economics'

interface CoinbaseApiResponse {
  data?: {
    currency: string
    rates: Record<string, string>
  }
}

interface ErApiResponse {
  result: string
  time_last_update_utc: string
  rates: Record<string, number>
}

interface FawazCurrencyResponse {
  date?: string
  usd?: Record<string, number>
}

interface ProxyQuoteItem {
  price: number
  prevClose: number | null
  changePct: number | null
  time: number | null
}

const PROXY_URL = (import.meta.env?.VITE_STOCK_PROXY_URL as string | undefined)?.replace(/\/$/, '')

/**
 * Major & actively traded global currencies to overlay from Yahoo Finance via Cloudflare Worker proxy
 * when VITE_STOCK_PROXY_URL is configured (`USD{CODE}=X` quotes `1 USD = X units`).
 */
const PROXY_FX_CURRENCIES = [
  'EUR', 'JPY', 'CNY', 'GBP', 'KRW', 'CHF', 'AUD', 'CAD', 'INR', 'BRL',
  'MXN', 'RUB', 'IDR', 'TRY', 'SAR', 'PLN', 'SEK', 'ARS', 'NOK', 'ILS',
  'AED', 'SGD', 'MYR', 'ZAR', 'PHP', 'DKK', 'VND', 'THB', 'HKD', 'NZD',
  'TWD', 'COP', 'CLP', 'CZK', 'RON', 'PEN', 'QAR', 'HUF', 'KWD', 'UAH',
  'PKR', 'KZT', 'EGP', 'BDT', 'NGN',
]

let cachedRates: ExchangeRates | null = null
let cacheTimestamp = 0
const CACHE_DURATION_MS = 60 * 1000 // 1 minute cache for real-time market spot rates
let inFlightRequest: Promise<ExchangeRates> | null = null

async function fetchWithTimeout(url: string, timeoutMs = 5000): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Fetches previous daily close rates (`1 USD = X currency`) from public CDN / reference APIs
 * so we can compute 24h change percentages for all 100+ currencies even without a custom proxy.
 */
async function fetchReferenceCloseRates(excludeDateIso?: string): Promise<Record<string, number>> {
  const prevRates: Record<string, number> = { USD: 1 }

  try {
    const fawazRes = await fetchWithTimeout(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
      4500
    )
    if (fawazRes.ok) {
      const fawazData: FawazCurrencyResponse = await fawazRes.json()
      let targetUsdMap = fawazData.usd

      // If the caller is using a daily benchmark from the exact same date, step back 1 day
      if (excludeDateIso && fawazData.date && fawazData.date === excludeDateIso) {
        const prevDateObj = new Date(new Date(fawazData.date).getTime() - 86400 * 1000)
        const prevDateStr = prevDateObj.toISOString().slice(0, 10)
        try {
          const prevDayRes = await fetchWithTimeout(
            `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${prevDateStr}/v1/currencies/usd.min.json`,
            4000
          )
          if (prevDayRes.ok) {
            const prevDayData: FawazCurrencyResponse = await prevDayRes.json()
            if (prevDayData.usd) targetUsdMap = prevDayData.usd
          }
        } catch {
          // Keep latest fawaz snapshot if stepping back fails
        }
      }

      if (targetUsdMap) {
        for (const [k, v] of Object.entries(targetUsdMap)) {
          if (typeof v === 'number' && v > 0) {
            prevRates[k.toUpperCase()] = v
          }
        }
      }
    }
  } catch {
    // Ignore CDN failure; open.er-api fallback handles reference rates below
  }

  return prevRates
}

/**
 * Overlay near-real-time Yahoo Finance `USD{C}=X` quotes and `chartPreviousClose` when proxy is configured.
 */
async function overlayYahooProxyRates(
  rates: Record<string, number>,
  prevRates: Record<string, number>
): Promise<void> {
  if (!PROXY_URL) return
  try {
    const symbols = PROXY_FX_CURRENCIES.map((c) => `USD${c}=X`)
    const res = await fetchWithTimeout(
      `${PROXY_URL}/?symbols=${encodeURIComponent(symbols.join(','))}`,
      5000
    )
    if (!res.ok) return
    const data = (await res.json()) as { quotes?: Record<string, ProxyQuoteItem> }
    const quotes = data.quotes || {}
    for (const c of PROXY_FX_CURRENCIES) {
      const q = quotes[`USD${c}=X`]
      if (q && typeof q.price === 'number' && q.price > 0) {
        rates[c] = q.price
        if (typeof q.prevClose === 'number' && q.prevClose > 0) {
          prevRates[c] = q.prevClose
        }
      }
    }
  } catch {
    // Proxy overlay is optional; silent fallback to Coinbase + ER-API
  }
}

/**
 * Fetches real-time exchange rates and previous daily close reference rates on-demand:
 * 1. Coinbase Public Exchange Rates API (real-time live spot rates, covers 600+ currencies, CORS open)
 * 2. open.er-api.com + @fawazahmed0/currency-api (daily official close reference for 24h change % & fallback)
 * 3. Yahoo Finance via Cloudflare Worker proxy (when VITE_STOCK_PROXY_URL is configured)
 * 4. api.frankfurter.dev (European Central Bank reference rates fallback)
 */
export async function fetchExchangeRates(forceRefresh = false): Promise<ExchangeRates> {
  const now = Date.now()
  if (!forceRefresh && cachedRates && now - cacheTimestamp < CACHE_DURATION_MS) {
    return cachedRates
  }

  if (inFlightRequest) {
    return inFlightRequest
  }

  inFlightRequest = (async () => {
    try {
      // Fetch Live Spot (Coinbase), Daily Official Close (open.er-api), and CDN Reference Close in parallel
      const [cbResult, erResult, cdnPrevRates] = await Promise.allSettled([
        fetchWithTimeout('https://api.coinbase.com/v2/exchange-rates?currency=USD', 5500).then((r) =>
          r.ok ? (r.json() as Promise<CoinbaseApiResponse>) : null
        ),
        fetchWithTimeout('https://open.er-api.com/v6/latest/USD', 5500).then((r) =>
          r.ok ? (r.json() as Promise<ErApiResponse>) : null
        ),
        fetchReferenceCloseRates(),
      ])

      const cbData = cbResult.status === 'fulfilled' ? cbResult.value : null
      const erData = erResult.status === 'fulfilled' ? erResult.value : null
      const prevRates: Record<string, number> =
        cdnPrevRates.status === 'fulfilled' ? { ...cdnPrevRates.value } : { USD: 1 }

      // Merge open.er-api daily close rates into prevRates as authoritative daily close benchmark
      if (erData?.result === 'success' && erData.rates) {
        for (const [k, v] of Object.entries(erData.rates)) {
          if (typeof v === 'number' && v > 0) {
            prevRates[k] = v
          }
        }
      }

      // Tier 1: Coinbase real-time live spot feed
      if (cbData?.data?.rates) {
        const liveRates: Record<string, number> = {
          USD: 1,
          // Pre-populate with daily benchmark for any rare currency not listed on Coinbase
          ...(erData?.rates || {}),
        }

        for (const [key, val] of Object.entries(cbData.data.rates)) {
          const num = parseFloat(val)
          if (!isNaN(num) && num > 0) {
            liveRates[key] = num
          }
        }

        if (liveRates.KRW && liveRates.EUR && liveRates.JPY) {
          await overlayYahooProxyRates(liveRates, prevRates)
          const nowUtc = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
          cachedRates = {
            base: 'USD',
            timeLastUpdateUtc: nowUtc,
            rates: liveRates,
            prevRates,
          }
          cacheTimestamp = Date.now()
          return cachedRates
        }
      }

      // Tier 2: open.er-api.com (Daily benchmark rates)
      if (erData?.result === 'success' && erData.rates) {
        const erDateIso = erData.time_last_update_utc
          ? new Date(erData.time_last_update_utc).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10)
        const distinctPrevRates = await fetchReferenceCloseRates(erDateIso)
        const ratesCopy: Record<string, number> = { USD: 1, ...erData.rates }
        await overlayYahooProxyRates(ratesCopy, distinctPrevRates)

        cachedRates = {
          base: 'USD',
          timeLastUpdateUtc: erData.time_last_update_utc || new Date().toUTCString(),
          rates: ratesCopy,
          prevRates: distinctPrevRates,
        }
        cacheTimestamp = Date.now()
        return cachedRates
      }

      // Tier 3: Frankfurter API (European Central Bank reference rates)
      const fbResponse = await fetch('https://api.frankfurter.dev/v1/latest?base=USD')
      if (!fbResponse.ok) throw new Error('All exchange rate providers failed')
      const fbData = await fbResponse.json()

      const ratesWithUsd: Record<string, number> = {
        USD: 1,
        ...fbData.rates,
      }
      await overlayYahooProxyRates(ratesWithUsd, prevRates)

      cachedRates = {
        base: 'USD',
        timeLastUpdateUtc: `${fbData.date} 16:00 CET (ECB)`,
        rates: ratesWithUsd,
        prevRates,
      }
      cacheTimestamp = Date.now()
      return cachedRates
    } catch (finalErr) {
      console.error('All exchange rate providers failed:', finalErr)
      if (cachedRates) return cachedRates
      throw new Error('Failed to retrieve exchange rate data from public providers.')
    } finally {
      inFlightRequest = null
    }
  })()

  return inFlightRequest
}

/**
 * Calculates conversion multiplier between two currencies: 1 unit of fromCurrency = X units of toCurrency.
 */
export function getConversionRate(
  exchangeRates: ExchangeRates,
  fromCurrency: string,
  toCurrency: string
): number {
  if (fromCurrency === toCurrency) return 1
  const fromRate = exchangeRates.rates[fromCurrency]
  const toRate = exchangeRates.rates[toCurrency]

  if (!fromRate || !toRate) return 0
  return toRate / fromRate
}

/**
 * Calculates previous daily close conversion rate: 1 unit of fromCurrency = X units of toCurrency.
 */
export function getPreviousConversionRate(
  exchangeRates: ExchangeRates | null | undefined,
  fromCurrency: string,
  toCurrency: string
): number | null {
  if (!exchangeRates?.prevRates || fromCurrency === toCurrency) return null
  const fromPrev = exchangeRates.prevRates[fromCurrency]
  const toPrev = exchangeRates.prevRates[toCurrency]

  if (!fromPrev || !toPrev || fromPrev <= 0 || toPrev <= 0) return null
  return toPrev / fromPrev
}

/**
 * Calculates 24h percentage change of 1 unit of fromCurrency expressed in toCurrency.
 * Matches the 777 Slot Machine convention (positive = fromCurrency strengthened vs toCurrency).
 */
export function getFxChangePct(
  exchangeRates: ExchangeRates | null | undefined,
  fromCurrency: string,
  toCurrency: string
): number | null {
  if (!exchangeRates || fromCurrency === toCurrency) return null
  const currentRate = getConversionRate(exchangeRates, fromCurrency, toCurrency)
  const prevRate = getPreviousConversionRate(exchangeRates, fromCurrency, toCurrency)
  if (!currentRate || !prevRate || prevRate <= 0) return null
  return Number((((currentRate - prevRate) / prevRate) * 100).toFixed(2))
}

export interface FxHistoryPoint {
  date: string
  rate: number
}

export interface FxHistoryDataset {
  snapshots: Array<{ date: string; rates: Record<string, number> }>
  fetchedAt: number
}

let cachedWeeklyHistory: FxHistoryDataset | null = null
let inFlightHistoryRequest: Promise<FxHistoryDataset | null> | null = null
const HISTORY_CACHE_DURATION_MS = 60 * 60 * 1000 // 1 hour cache for daily historical snapshots

async function fetchSingleDayUsdSnapshot(
  dateStr: string
): Promise<{ date: string; rates: Record<string, number> } | null> {
  const urls = [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/usd.min.json`,
    `https://${dateStr}.currency-api.pages.dev/v1/currencies/usd.min.json`,
  ]

  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, 4500)
      if (!res.ok) continue
      const data: FawazCurrencyResponse = await res.json()
      if (!data.usd) continue
      const normalized: Record<string, number> = { USD: 1 }
      for (const [k, v] of Object.entries(data.usd)) {
        if (typeof v === 'number' && v > 0) {
          normalized[k.toUpperCase()] = v
        }
      }
      if (normalized.EUR && normalized.JPY) {
        return { date: data.date || dateStr, rates: normalized }
      }
    } catch {
      // Try fallback mirror
    }
  }
  return null
}

/**
 * Fetches the last 7 days of USD-based daily FX snapshots from the @fawazahmed0/currency-api CDN
 * in parallel and caches them in memory so all 110+ countries × any baseCurrency can derive
 * 7-day cross-rate charts instantaneously with zero extra requests.
 */
export async function fetchWeeklyFxHistory(
  forceRefresh = false
): Promise<FxHistoryDataset | null> {
  const now = Date.now()
  if (
    !forceRefresh &&
    cachedWeeklyHistory &&
    now - cachedWeeklyHistory.fetchedAt < HISTORY_CACHE_DURATION_MS
  ) {
    return cachedWeeklyHistory
  }

  if (inFlightHistoryRequest) {
    return inFlightHistoryRequest
  }

  inFlightHistoryRequest = (async () => {
    try {
      // Query 8 calendar days back so we reliably obtain at least 7 distinct daily snapshots
      // even before today's UTC snapshot is published.
      const dateStrings: string[] = []
      const todayUtc = new Date()
      for (let offset = 7; offset >= 0; offset--) {
        const d = new Date(todayUtc.getTime() - offset * 86400 * 1000)
        dateStrings.push(d.toISOString().slice(0, 10))
      }

      const settled = await Promise.allSettled(
        dateStrings.map((ds) => fetchSingleDayUsdSnapshot(ds))
      )

      const byDate = new Map<string, Record<string, number>>()
      for (const res of settled) {
        if (res.status === 'fulfilled' && res.value) {
          byDate.set(res.value.date, res.value.rates)
        }
      }

      const snapshots = Array.from(byDate.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-7)
        .map(([date, rates]) => ({ date, rates }))

      if (snapshots.length < 2) {
        return cachedWeeklyHistory
      }

      cachedWeeklyHistory = { snapshots, fetchedAt: Date.now() }
      return cachedWeeklyHistory
    } catch {
      return cachedWeeklyHistory
    } finally {
      inFlightHistoryRequest = null
    }
  })()

  return inFlightHistoryRequest
}

/**
 * Derives a 7-day cross-rate time series (`1 fromCurrency = X toCurrency`) from the cached
 * USD snapshot dataset, optionally anchoring the final point to the current live spot rate.
 */
export function getFxHistorySeries(
  dataset: FxHistoryDataset | null | undefined,
  fromCurrency: string,
  toCurrency: string,
  currentLiveRate?: number | null
): FxHistoryPoint[] {
  if (!dataset || fromCurrency === toCurrency) return []
  const fromKey = fromCurrency.toUpperCase()
  const toKey = toCurrency.toUpperCase()

  const points: FxHistoryPoint[] = []
  for (const snap of dataset.snapshots) {
    const fromUsd = snap.rates[fromKey]
    const toUsd = snap.rates[toKey]
    if (fromUsd && toUsd && fromUsd > 0 && toUsd > 0) {
      points.push({ date: snap.date, rate: toUsd / fromUsd })
    }
  }

  if (currentLiveRate && currentLiveRate > 0 && Number.isFinite(currentLiveRate)) {
    const todayIso = new Date().toISOString().slice(0, 10)
    const last = points[points.length - 1]
    if (last && last.date === todayIso) {
      points[points.length - 1] = { date: todayIso, rate: currentLiveRate }
    } else if (!last || last.date < todayIso) {
      points.push({ date: todayIso, rate: currentLiveRate })
    }
  }

  const trimmed = points.slice(-7)
  return trimmed.length >= 2 ? trimmed : []
}
