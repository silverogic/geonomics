import type { BaseCurrency } from '../types/economics'
import { getCurrencySymbol } from './formatters'

export interface AssetPriceSpec {
  /** Display unit, e.g. 'bbl', 'oz', '%', 'idx'. */
  unit: string
  /** Fraction digits used for the original USD/USX quote. */
  decimals: number
}

export interface AssetPriceQuote {
  price: number
  /** Yahoo quote currency: 'USD', or 'USX' for cent-quoted futures. */
  currency: string
}

/**
 * Converts an asset quote into the site's selected currency.
 * Returns null when conversion does not apply (yield/index units,
 * USD selected, missing/invalid rate, or a non-USD quote), so callers
 * fall back to the original quote instead of showing a wrong value.
 */
export function convertAssetPrice(
  asset: AssetPriceSpec,
  quote: AssetPriceQuote,
  baseCurrency: BaseCurrency,
  usdToBaseRate: number | null | undefined,
): number | null {
  if (asset.unit === '%' || asset.unit === 'idx') return null
  if (baseCurrency === 'USD') return null
  if (usdToBaseRate == null || !Number.isFinite(usdToBaseRate) || usdToBaseRate <= 0) return null
  if (!Number.isFinite(quote.price)) return null
  if (quote.currency === 'USX') return (quote.price / 100) * usdToBaseRate
  if (quote.currency === 'USD') return quote.price * usdToBaseRate
  return null
}

function convertedDecimals(asset: AssetPriceSpec, converted: number, baseCurrency: BaseCurrency): number {
  const magnitude = Math.abs(converted)
  if (magnitude >= 10000) return 0
  // KRW/JPY amounts are not shown with fraction digits at this scale.
  if (magnitude >= 100) return baseCurrency === 'KRW' || baseCurrency === 'JPY' ? 0 : 2
  if (magnitude >= 1) return Math.max(2, Math.min(asset.decimals, 4))
  return 4
}

/**
 * Formats an asset price in the selected currency when a valid rate is
 * available; otherwise keeps the original USD/USX display unchanged.
 */
export function formatAssetPrice(
  asset: AssetPriceSpec,
  quote: AssetPriceQuote,
  baseCurrency: BaseCurrency,
  usdToBaseRate: number | null | undefined,
): string {
  const converted = convertAssetPrice(asset, quote, baseCurrency, usdToBaseRate)
  if (converted != null) {
    const decimals = convertedDecimals(asset, converted, baseCurrency)
    const value = converted.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
    return `${getCurrencySymbol(baseCurrency)}${value}`
  }
  const value = quote.price.toLocaleString('en-US', {
    minimumFractionDigits: asset.decimals,
    maximumFractionDigits: asset.decimals,
  })
  if (asset.unit === '%') return `${value}%`
  if (asset.unit === 'idx') return value
  // Grain/soft futures are often quoted in cents (USX) by Yahoo.
  if (quote.currency === 'USX') return `${value}¢`
  return `$${value}`
}
