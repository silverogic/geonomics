import React, { useState, useEffect, useMemo } from 'react'
import { ArrowLeftRight, Coins, ChevronUp, ChevronDown, TrendingUp, TrendingDown } from 'lucide-react'
import type { ExchangeRates, BaseCurrency, CountryMeta, Language } from '../types/economics'
import {
  getConversionRate,
  getFxChangePct,
  fetchWeeklyFxHistory,
  getFxHistorySeries,
  type FxHistoryDataset,
} from '../services/exchangeApi'
import {
  formatExchangeRate,
  getFxRateColorClass,
  getFxBadgeColorClass,
  formatFxChangeBadgeText,
} from '../utils/formatters'
import { translations } from '../i18n/translations'

const FX_CHART_LABELS: Record<
  Language,
  { title: string; high: string; low: string }
> = {
  ko: { title: '7일 환율 추이', high: '최고', low: '최저' },
  en: { title: '7D FX Trend', high: 'H', low: 'L' },
  ja: { title: '7日間為替推移', high: '高', low: '安' },
  es: { title: 'Tendencia 7D', high: 'Máx', low: 'Mín' },
  zh: { title: '7日汇率走势', high: '高', low: '低' },
  hi: { title: '7D विनिमय रुझान', high: 'उच्च', low: 'निम्न' },
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${Number(parts[1])}/${Number(parts[2])}`
}

function getRateDecimals(rate: number): number {
  if (rate < 0.01) return 5
  if (rate < 1) return 4
  if (rate < 20) return 3
  return 2
}

interface CurrencyConverterProps {
  country: CountryMeta
  baseCurrency: BaseCurrency
  exchangeRates: ExchangeRates | null
  lang: Language
}

export const CurrencyConverter: React.FC<CurrencyConverterProps> = ({
  country,
  baseCurrency,
  exchangeRates,
  lang,
}) => {
  const t = translations[lang]
  const chartLabels = FX_CHART_LABELS[lang] || FX_CHART_LABELS.en
  const [amount, setAmount] = useState<number>(1000)
  const [fromCurrency, setFromCurrency] = useState<string>(country.currencyCode)
  const [toCurrency, setToCurrency] = useState<string>(baseCurrency)
  const [fxHistory, setFxHistory] = useState<FxHistoryDataset | null>(null)
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  useEffect(() => {
    setFromCurrency(country.currencyCode)
    setToCurrency(baseCurrency)
    setHoveredIdx(null)
    if (country.currencyCode === 'KRW') {
      setAmount(100000)
    } else if (country.currencyCode === 'JPY') {
      setAmount(10000)
    } else {
      setAmount(100)
    }
  }, [country, baseCurrency])

  useEffect(() => {
    if (fromCurrency === toCurrency) return
    let active = true
    setIsLoadingHistory(true)
    fetchWeeklyFxHistory()
      .then((dataset) => {
        if (active) setFxHistory(dataset)
      })
      .finally(() => {
        if (active) setIsLoadingHistory(false)
      })
    return () => {
      active = false
    }
  }, [fromCurrency, toCurrency])

  const conversionRate = exchangeRates
    ? getConversionRate(exchangeRates, fromCurrency, toCurrency)
    : 0

  const weeklySeries = useMemo(() => {
    if (!fxHistory || fromCurrency === toCurrency) return []
    return getFxHistorySeries(fxHistory, fromCurrency, toCurrency, conversionRate)
  }, [fxHistory, fromCurrency, toCurrency, conversionRate])

  if (!exchangeRates) return null

  const convertedAmount = amount * conversionRate

  // Official rate info for the banner row
  const countryToBase = getConversionRate(exchangeRates, country.currencyCode, baseCurrency)
  const baseToCountry = getConversionRate(exchangeRates, baseCurrency, country.currencyCode)
  const fxChangePct = getFxChangePct(exchangeRates, country.currencyCode, baseCurrency)

  const handleSwap = () => {
    setFromCurrency(toCurrency)
    setToCurrency(fromCurrency)
    setHoveredIdx(null)
  }

  const getStepSize = (currency: string) => {
    if (currency === 'KRW' || currency === 'IDR' || currency === 'VND') return 10000
    if (currency === 'JPY') return 1000
    return 10
  }

  const handleStep = (delta: 1 | -1) => {
    const step = getStepSize(fromCurrency)
    setAmount((prev) => Math.max(0, prev + delta * step))
  }

  return (
    <div className="bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-900 border border-indigo-900/40 rounded-xl p-4 space-y-3">
      {/* Header: Title + Official Rate Summary + 24h Change Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
          <Coins className="w-4 h-4 text-indigo-400" />
          <span>{t.converterTitle}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {country.currencyCode === baseCurrency ? (
            <span className="text-slate-300 font-semibold">
              1 {country.currencyCode} = 1.00 {baseCurrency}
            </span>
          ) : (
            <>
              <span className={`font-bold ${getFxRateColorClass(fxChangePct)}`}>
                1 {country.currencyCode} = {formatExchangeRate(countryToBase, country.currencyCode === 'KRW' ? 4 : 2)} {baseCurrency}
              </span>
              {fxChangePct !== null && (
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${getFxBadgeColorClass(
                    fxChangePct
                  )}`}
                >
                  {formatFxChangeBadgeText(fxChangePct)}
                </span>
              )}
              <span className="text-slate-400">
                (1 {baseCurrency} = {formatExchangeRate(baseToCountry, 2)} {country.currencyCode})
              </span>
            </>
          )}
        </div>
      </div>

      {/* Converter Input/Output */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Input Box */}
        <div className="flex-1 min-w-0 bg-slate-950/80 border border-slate-700/60 rounded-xl p-2.5 sm:p-3 focus-within:border-indigo-500 transition-colors">
          <div className="text-[11px] font-semibold text-slate-400 mb-0.5 flex justify-between items-center">
            <span className="truncate">{t.converterSending}</span>
            <span className="text-slate-300 font-bold font-mono shrink-0 ml-1">{fromCurrency}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              step={getStepSize(fromCurrency)}
              value={amount === 0 ? '' : amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
              className="w-full min-w-0 bg-transparent text-base sm:text-lg font-mono font-bold text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              placeholder="0"
            />
            {/* App-Themed Custom Number Spinner */}
            <div className="flex flex-col shrink-0 rounded-md overflow-hidden border border-slate-800 bg-slate-900/90 shadow-inner">
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="px-1.5 py-0.5 text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/20 active:bg-indigo-500/30 transition-colors border-b border-slate-800/80 flex items-center justify-center"
                aria-label="Increase amount"
              >
                <ChevronUp className="w-3 h-3 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="px-1.5 py-0.5 text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/20 active:bg-indigo-500/30 transition-colors flex items-center justify-center"
                aria-label="Decrease amount"
              >
                <ChevronDown className="w-3 h-3 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>

        {/* Swap Button */}
        <button
          onClick={handleSwap}
          className="shrink-0 p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-all transform hover:rotate-180 duration-200"
          title={t.swapCurrencies}
          aria-label={t.swapCurrencies}
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        {/* Output Box */}
        <div className="flex-1 min-w-0 bg-slate-950/80 border border-slate-700/60 rounded-xl p-2.5 sm:p-3">
          <div className="text-[11px] font-semibold text-slate-400 mb-0.5 flex justify-between items-center">
            <span className="truncate">{t.converterConverted}</span>
            <span className="text-indigo-400 font-bold font-mono shrink-0 ml-1">{toCurrency}</span>
          </div>
          <div className="text-base sm:text-lg font-mono font-bold text-emerald-400 truncate">
            {formatExchangeRate(convertedAmount, 2)}
          </div>
        </div>
      </div>

      {/* 7-Day Interactive FX Trend Chart */}
      {fromCurrency !== toCurrency && (weeklySeries.length >= 2 || isLoadingHistory) && (
        <div className="pt-2.5 border-t border-indigo-900/40">
          {weeklySeries.length >= 2 ? (() => {
            const firstRate = weeklySeries[0].rate
            const lastRate = weeklySeries[weeklySeries.length - 1].rate
            const weekChangePct =
              firstRate > 0
                ? Number((((lastRate - firstRate) / firstRate) * 100).toFixed(2))
                : 0
            const isUp = weekChangePct >= 0
            const rates = weeklySeries.map((p) => p.rate)
            const minRate = Math.min(...rates)
            const maxRate = Math.max(...rates)
            const range = maxRate - minRate
            const decimals = getRateDecimals(lastRate)

            const svgW = 360
            const svgH = 72
            const padX = 8
            const padTop = 8
            const padBottom = 8
            const usableW = svgW - padX * 2
            const usableH = svgH - padTop - padBottom

            const coords = weeklySeries.map((p, idx) => {
              const x = padX + (idx / (weeklySeries.length - 1)) * usableW
              const y =
                range === 0
                  ? svgH / 2
                  : svgH - padBottom - ((p.rate - minRate) / range) * usableH
              return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), ...p }
            })

            const linePath = coords
              .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x},${pt.y}`)
              .join(' ')
            const areaPath = `${linePath} L ${coords[coords.length - 1].x},${svgH - padBottom} L ${coords[0].x},${svgH - padBottom} Z`

            const strokeColor = isUp ? '#34d399' : '#fb7185'
            const fillColor = isUp ? '#10b981' : '#f43f5e'
            const gradId = `fx-7d-grad-${fromCurrency}-${toCurrency}`
            const activePoint =
              hoveredIdx !== null && coords[hoveredIdx] ? coords[hoveredIdx] : null
            const midIdx = Math.floor((coords.length - 1) / 2)

            return (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isUp ? (
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="font-bold text-slate-300">{chartLabels.title}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      1 {fromCurrency} → {toCurrency}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${getFxBadgeColorClass(
                        weekChangePct
                      )}`}
                    >
                      {formatFxChangeBadgeText(weekChangePct)}
                    </span>
                  </div>

                  <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {activePoint ? (
                      <span className="text-slate-200 font-semibold">
                        {formatShortDate(activePoint.date)} ·{' '}
                        <span className={isUp ? 'text-emerald-300' : 'text-rose-300'}>
                          {formatExchangeRate(activePoint.rate, decimals)} {toCurrency}
                        </span>
                      </span>
                    ) : (
                      <span>
                        {chartLabels.low}{' '}
                        <span className="text-slate-300">
                          {formatExchangeRate(minRate, decimals)}
                        </span>
                        <span className="mx-1 text-slate-600">·</span>
                        {chartLabels.high}{' '}
                        <span className="text-slate-300">
                          {formatExchangeRate(maxRate, decimals)}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="relative bg-slate-950/60 border border-slate-800/70 rounded-lg px-2 pt-1.5 pb-1 select-none"
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-[64px] sm:h-[72px] block overflow-visible"
                    role="img"
                    aria-label={`${fromCurrency}/${toCurrency} 7D trend`}
                  >
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={fillColor} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={fillColor} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>

                    {/* Subtle baseline at first day's rate */}
                    <line
                      x1={padX}
                      y1={coords[0].y}
                      x2={svgW - padX}
                      y2={coords[0].y}
                      stroke="rgba(148, 163, 184, 0.22)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />

                    {/* Gradient area */}
                    <path d={areaPath} fill={`url(#${gradId})`} />

                    {/* Trend polyline */}
                    <path
                      d={linePath}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Vertical hover guide */}
                    {activePoint && (
                      <line
                        x1={activePoint.x}
                        y1={padTop}
                        x2={activePoint.x}
                        y2={svgH - padBottom}
                        stroke="rgba(148, 163, 184, 0.45)"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}

                    {/* Data point markers + wide invisible hit targets for smooth hovering */}
                    {coords.map((pt, idx) => {
                      const isActive = hoveredIdx === idx
                      const isLast = idx === coords.length - 1
                      const slotW = usableW / Math.max(1, coords.length - 1)
                      return (
                        <g key={pt.date}>
                          {(isActive || isLast) && (
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isActive ? 4.2 : 2.8}
                              fill={isActive ? '#ffffff' : strokeColor}
                              stroke={strokeColor}
                              strokeWidth={isActive ? 2 : 0}
                            />
                          )}
                          <rect
                            x={pt.x - slotW / 2}
                            y={0}
                            width={slotW}
                            height={svgH}
                            fill="transparent"
                            className="cursor-crosshair"
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onClick={() => setHoveredIdx(idx)}
                          />
                        </g>
                      )
                    })}
                  </svg>

                  {/* Compact X-axis Date Labels */}
                  <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 px-1 mt-0.5 tabular-nums">
                    <span>{formatShortDate(coords[0].date)}</span>
                    {coords.length >= 3 && <span>{formatShortDate(coords[midIdx].date)}</span>}
                    <span>{formatShortDate(coords[coords.length - 1].date)}</span>
                  </div>
                </div>
              </div>
            )
          })() : (
            <div className="h-[88px] rounded-lg bg-slate-950/50 border border-slate-800/60 animate-pulse" />
          )}
        </div>
      )}
    </div>
  )
}
