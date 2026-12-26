import React, { useState, useEffect, useRef, useMemo } from 'react'
import { GitCompare, ArrowRightLeft, TrendingUp, Building2, ChevronDown, Search, Check, X } from 'lucide-react'
import { COUNTRIES } from '../data/countries'
import type { CountryGdpDetail, BaseCurrency, ExchangeRates, Language, EconomicYear, InterestRateInfo } from '../types/economics'
import { ECONOMIC_YEAR_OPTIONS, DEFAULT_ECONOMIC_YEAR } from '../utils/economicYears'
import { fetchCountryGdpDetail } from '../services/worldBankApi'
import { getConversionRate, getFxChangePct } from '../services/exchangeApi'
import { getCountryInterestRate } from '../services/interestRateApi'
import {
  formatGdpCompact,
  formatPerCapita,
  formatExchangeRate,
  getPerCapitaColorClass,
  getInflationColorClass,
  getFxBadgeColorClass,
  formatFxChangeBadgeText,
} from '../utils/formatters'
import { translations } from '../i18n/translations'
import { CountryFlag } from './CountryFlag'
import { GdpChart } from './GdpChart'
import { getCountryName } from '../utils/countryNames'
import { getBigMacData, getBigMacColor, formatBigMacPrice } from '../data/bigMac'
import { Spinner } from './Spinner'
import { CompanyLogo } from './CompanyLogo'
import { TopCompaniesStackedBar, getRankBadgeStyle } from './TopCompaniesStackedBar'
import { fetchCountryTopCompanies, type TopCompanyItem } from '../services/topCompaniesApi'
import { getStockMarketCapUsd, formatStockMarketCap } from '../data/stockMarketCaps'

interface CompareViewProps {
  baseCurrency: BaseCurrency
  exchangeRates: ExchangeRates | null
  interestRates?: Record<string, InterestRateInfo> | null
  lang: Language
  selectedYear?: EconomicYear
  onYearChange?: (year: EconomicYear) => void
  initialCountryAId?: string
  initialCountryBId?: string
  onClose?: () => void
}

export const CompareView: React.FC<CompareViewProps> = ({
  baseCurrency,
  exchangeRates,
  interestRates,
  lang,
  selectedYear = DEFAULT_ECONOMIC_YEAR,
  onYearChange,
  initialCountryAId,
  initialCountryBId,
  onClose,
}) => {
  const t = translations[lang]
  // Never compare a country against itself (e.g. USA vs USA): when B would
  // equal A, fall back to a different country. Shared by the initial state
  // and the prop-sync effect below so both paths stay consistent.
  const normalizeCountryBId = (aId: string, bId: string) =>
    bId === aId ? (aId === 'USA' ? 'CHN' : 'USA') : bId
  const [countryAId, setCountryAId] = useState<string>(initialCountryAId || 'USA')
  const [countryBId, setCountryBId] = useState<string>(() =>
    normalizeCountryBId(initialCountryAId || 'USA', initialCountryBId || 'CHN'),
  )

  // Sync when the parent passes new initial countries while mounted,
  // applying the same same-country correction as the initial state.
  useEffect(() => {
    if (!initialCountryAId && !initialCountryBId) return
    const aId = initialCountryAId || countryAId
    const bId = initialCountryBId || countryBId
    setCountryAId(aId)
    setCountryBId(normalizeCountryBId(aId, bId))
    // countryAId/countryBId are read as the current pair only when the
    // initial props change; including them would reset user selections.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCountryAId, initialCountryBId])

  // Custom App-Themed Combobox States & Refs
  const [isCountryAOpen, setIsCountryAOpen] = useState<boolean>(false)
  const [isCountryBOpen, setIsCountryBOpen] = useState<boolean>(false)
  const [queryA, setQueryA] = useState<string>('')
  const [queryB, setQueryB] = useState<string>('')
  const countryARef = useRef<HTMLDivElement>(null)
  const countryBRef = useRef<HTMLDivElement>(null)

  const [detailA, setDetailA] = useState<CountryGdpDetail | null>(null)
  const [detailB, setDetailB] = useState<CountryGdpDetail | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [topCompaniesA, setTopCompaniesA] = useState<TopCompanyItem[]>([])
  const [topCompaniesB, setTopCompaniesB] = useState<TopCompanyItem[]>([])
  const [topCompaniesLoading, setTopCompaniesLoading] = useState<boolean>(true)

  const countryA = COUNTRIES.find((c) => c.id === countryAId) || COUNTRIES[0]
  const countryB = COUNTRIES.find((c) => c.id === countryBId) || COUNTRIES[1]

  // Close combobox popovers on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (countryARef.current && !countryARef.current.contains(target)) {
        setIsCountryAOpen(false)
      }
      if (countryBRef.current && !countryBRef.current.contains(target)) {
        setIsCountryBOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCountryAOpen(false)
        setIsCountryBOpen(false)
      }
    }
    if (isCountryAOpen || isCountryBOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isCountryAOpen, isCountryBOpen])

  const filteredCountriesA = useMemo(() => {
    const q = queryA.trim().toLowerCase()
    if (!q) return COUNTRIES
    return COUNTRIES.filter(
      (c) =>
        getCountryName(c, lang).toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameKo.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q)
    )
  }, [queryA, lang])

  const filteredCountriesB = useMemo(() => {
    const q = queryB.trim().toLowerCase()
    if (!q) return COUNTRIES
    return COUNTRIES.filter(
      (c) =>
        getCountryName(c, lang).toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameKo.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q)
    )
  }, [queryB, lang])

  useEffect(() => {
    let active = true
    setTopCompaniesLoading(true)
    Promise.all([
      fetchCountryTopCompanies(countryA.id, lang, exchangeRates),
      fetchCountryTopCompanies(countryB.id, lang, exchangeRates),
    ])
      .then(([resA, resB]) => {
        if (active) {
          setTopCompaniesA(resA.companies)
          setTopCompaniesB(resB.companies)
          setTopCompaniesLoading(false)
        }
      })
      .catch(() => {
        if (active) {
          setTopCompaniesA([])
          setTopCompaniesB([])
          setTopCompaniesLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [countryA.id, countryB.id, lang, exchangeRates])

  useEffect(() => {
    let active = true
    setLoading(true)

    Promise.all([
      fetchCountryGdpDetail(countryA.id, selectedYear),
      fetchCountryGdpDetail(countryB.id, selectedYear),
    ])
      .then(([resA, resB]) => {
        if (active) {
          setDetailA(resA)
          setDetailB(resB)
          setLoading(false)
        }
      })
      .catch((err) => {
        console.error('Failed to load comparison details:', err)
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [countryA.id, countryB.id, selectedYear])

  // Picking the country already shown on the other side swaps the two
  // sides instead of comparing a country against itself.
  const handleSelectCountryA = (id: string) => {
    if (id === countryBId) setCountryBId(countryAId)
    setCountryAId(id)
    setIsCountryAOpen(false)
    setQueryA('')
  }

  const handleSelectCountryB = (id: string) => {
    if (id === countryAId) setCountryAId(countryBId)
    setCountryBId(id)
    setIsCountryBOpen(false)
    setQueryB('')
  }

  const handleSwap = () => {
    const temp = countryAId
    setCountryAId(countryBId)
    setCountryBId(temp)
    setIsCountryAOpen(false)
    setIsCountryBOpen(false)
  }

  const setPreset = (a: string, b: string) => {
    setCountryAId(a)
    setCountryBId(b)
    setIsCountryAOpen(false)
    setIsCountryBOpen(false)
  }

  const usdToBase = exchangeRates ? getConversionRate(exchangeRates, 'USD', baseCurrency) : 1
  const rateA = exchangeRates ? getConversionRate(exchangeRates, countryA.currencyCode, baseCurrency) : 0
  const rateB = exchangeRates ? getConversionRate(exchangeRates, countryB.currencyCode, baseCurrency) : 0
  const fxChangeA = getFxChangePct(exchangeRates, countryA.currencyCode, baseCurrency)
  const fxChangeB = getFxChangePct(exchangeRates, countryB.currencyCode, baseCurrency)

  const interestA = getCountryInterestRate(interestRates, countryA)
  const interestB = getCountryInterestRate(interestRates, countryB)
  const interestSpread = interestA && interestB ? interestA.ratePct - interestB.ratePct : null

  const gdpRatio = detailA && detailB && detailB.totalGdpUsd > 0 ? detailA.totalGdpUsd / detailB.totalGdpUsd : 1
  const perCapitaRatio = detailA && detailB && detailB.gdpPerCapitaUsd > 0 ? detailA.gdpPerCapitaUsd / detailB.gdpPerCapitaUsd : 1

  const nameA = getCountryName(countryA, lang)
  const nameB = getCountryName(countryB, lang)

  const insightFormatted = t.compareInsightText
    .replace('{countryA}', nameA)
    .replace('{countryB}', nameB)
    .replace('{gdpRatio}', gdpRatio.toFixed(2))
    .replace('{perCapitaRatio}', perCapitaRatio.toFixed(2))

  return (
    <div className={`space-y-6 ${onClose ? 'pt-3 sm:pt-6' : ''}`}>
      {/* Top Header & Presets */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <GitCompare className="w-6 h-6 text-indigo-400" />
              {t.compareTitle}
            </h2>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="lg:hidden p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title={t.modalClose}
                aria-label={t.modalClose}
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {onYearChange && (
              <div className="flex items-center bg-slate-950/90 border border-slate-800 p-1 rounded-xl shrink-0">
                <span className="text-[11px] font-semibold text-slate-400 px-2 hidden sm:inline">
                  {t.yearLabel}
                </span>
                {ECONOMIC_YEAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.year}
                    onClick={() => onYearChange(opt.year)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${selectedYear === opt.year
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-bold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                  >
                    {t[opt.labelKey].replace('{year}', opt.year)}
                  </button>
                ))}
              </div>
            )}

            {/* Preset Buttons with Vector Flags */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                onClick={() => setPreset('USA', 'CHN')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5"
              >
                <CountryFlag iso2="US" className="w-4 h-3" /> USA vs <CountryFlag iso2="CN" className="w-4 h-3" /> CHN
              </button>
              <button
                onClick={() => setPreset('KOR', 'JPN')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5"
              >
                <CountryFlag iso2="KR" className="w-4 h-3" /> KOR vs <CountryFlag iso2="JP" className="w-4 h-3" /> JPN
              </button>
              <button
                onClick={() => setPreset('DEU', 'GBR')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5"
              >
                <CountryFlag iso2="DE" className="w-4 h-3" /> DEU vs <CountryFlag iso2="GB" className="w-4 h-3" /> GBR
              </button>
              <button
                onClick={() => setPreset('KOR', 'TWN')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5"
              >
                <CountryFlag iso2="KR" className="w-4 h-3" /> KOR vs <CountryFlag iso2="TW" className="w-4 h-3" /> TWN
              </button>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="hidden lg:inline-flex p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title={t.modalClose}
                aria-label={t.modalClose}
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Header Country VS Banner (docks flush at top of modal across entire scroll height) */}
      <div
        style={{ marginBottom: 0, marginBlockEnd: 0 }}
        className={`${
          onClose
            ? 'sticky top-0 -mx-3 px-3 pt-2.5 sm:-mx-6 sm:px-6 sm:pt-3'
            : 'sticky top-16 -mx-[1px]'
        } z-30 bg-slate-950`}
      >
        <div className="bg-slate-900 bg-gradient-to-r from-indigo-950 via-slate-900 to-emerald-950 rounded-t-2xl border border-slate-800 shadow-lg p-3 sm:p-4 md:p-5 flex items-center justify-between gap-2 sm:gap-3 transition-shadow">
            {/* Country A App-Themed Combobox */}
            <div className="relative flex-1 min-w-0" ref={countryARef}>
              <button
                type="button"
                id="countryASelect"
                aria-haspopup="listbox"
                aria-expanded={isCountryAOpen}
                aria-label={t.compareBaseCountry}
                onClick={() => {
                  setIsCountryAOpen((prev) => !prev)
                  setIsCountryBOpen(false)
                  setQueryA('')
                }}
                className={`group flex items-center gap-2 sm:gap-3 w-full min-w-0 text-left rounded-xl px-2 py-1 -mx-2 -my-1 transition-all cursor-pointer select-none ${
                  isCountryAOpen
                    ? 'bg-indigo-500/15 ring-1 ring-indigo-500/40'
                    : 'hover:bg-indigo-500/10'
                }`}
              >
                <CountryFlag iso2={countryA.iso2} className="w-8 h-6 sm:w-10 sm:h-7 shrink-0 rounded-sm shadow" alt={nameA} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm sm:text-lg font-bold text-white group-hover:text-indigo-200 transition-colors truncate flex items-center gap-1">
                      <span className="truncate">{nameA}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400/70 group-hover:text-indigo-300 transition-transform duration-200 shrink-0 ${
                          isCountryAOpen ? 'rotate-180 text-indigo-400' : ''
                        }`}
                      />
                    </span>
                    <span className="text-[10px] sm:text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {countryA.currencyCode}
                    </span>
                  </div>
                </div>
              </button>

              {isCountryAOpen && (
                <div
                  role="listbox"
                  aria-label={t.compareBaseCountry}
                  className="absolute left-0 top-full mt-2 w-64 sm:w-72 max-w-[calc(100vw-24px)] bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-2 shadow-2xl shadow-black/80 z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  {/* Quick search filter */}
                  <div className="relative mb-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={queryA}
                      onChange={(e) => setQueryA(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      autoFocus
                      className="w-full bg-slate-950/90 border border-slate-800 focus:border-indigo-500 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {queryA && (
                      <button
                        type="button"
                        onClick={() => setQueryA('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5 [scrollbar-width:thin]">
                    {filteredCountriesA.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        {t.noCountriesFound}
                      </div>
                    ) : (
                      filteredCountriesA.map((c) => {
                        const isSelected = c.id === countryAId
                        const cName = getCountryName(c, lang)
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectCountryA(c.id)}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all select-none cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600/20 text-white border border-indigo-500/30 shadow-sm'
                                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CountryFlag
                                iso2={c.iso2}
                                className="w-4 h-3 rounded-[1px] shrink-0 shadow-sm"
                                alt={c.nameEn}
                              />
                              <span className={`truncate ${isSelected ? 'text-white font-bold' : 'text-slate-200'}`}>
                                {cName}
                              </span>
                              <span className="text-[10px] font-mono text-indigo-400/90 shrink-0">
                                {c.currencyCode}
                              </span>
                            </div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-indigo-400 stroke-[2.5] shrink-0 ml-1.5" />
                            )}
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* VS Badge */}
            <button
              type="button"
              onClick={handleSwap}
              title={t.swapCurrencies}
              className="px-2.5 sm:px-3 py-1 rounded-full bg-slate-800/90 hover:bg-slate-700 border border-slate-700 hover:border-indigo-400 text-[11px] sm:text-xs font-black tracking-wider text-slate-300 hover:text-white shrink-0 shadow-inner cursor-pointer transition-all transform hover:scale-105 active:scale-95 flex items-center gap-1 group"
            >
              <span>VS</span>
              <ArrowRightLeft className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 group-hover:text-indigo-300 transition-colors" />
            </button>

            {/* Country B App-Themed Combobox */}
            <div className="relative flex-1 min-w-0 flex justify-end" ref={countryBRef}>
              <button
                type="button"
                id="countryBSelect"
                aria-haspopup="listbox"
                aria-expanded={isCountryBOpen}
                aria-label={t.compareTargetCountry}
                onClick={() => {
                  setIsCountryBOpen((prev) => !prev)
                  setIsCountryAOpen(false)
                  setQueryB('')
                }}
                className={`group flex items-center justify-end gap-2 sm:gap-3 w-full min-w-0 text-right rounded-xl px-2 py-1 -mx-2 -my-1 transition-all cursor-pointer select-none ${
                  isCountryBOpen
                    ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40'
                    : 'hover:bg-emerald-500/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-end gap-1.5 flex-wrap">
                    <span className="text-[10px] sm:text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {countryB.currencyCode}
                    </span>
                    <span className="text-sm sm:text-lg font-bold text-white group-hover:text-emerald-200 transition-colors truncate flex items-center gap-1">
                      <span className="truncate">{nameB}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400/70 group-hover:text-emerald-300 transition-transform duration-200 shrink-0 ${
                          isCountryBOpen ? 'rotate-180 text-emerald-400' : ''
                        }`}
                      />
                    </span>
                  </div>
                </div>
                <CountryFlag iso2={countryB.iso2} className="w-8 h-6 sm:w-10 sm:h-7 shrink-0 rounded-sm shadow" alt={nameB} />
              </button>

              {isCountryBOpen && (
                <div
                  role="listbox"
                  aria-label={t.compareTargetCountry}
                  className="absolute right-0 top-full mt-2 w-64 sm:w-72 max-w-[calc(100vw-24px)] bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-2 shadow-2xl shadow-black/80 z-50 animate-in fade-in zoom-in-95 duration-150 text-left"
                >
                  {/* Quick search filter */}
                  <div className="relative mb-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={queryB}
                      onChange={(e) => setQueryB(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      autoFocus
                      className="w-full bg-slate-950/90 border border-slate-800 focus:border-emerald-500 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {queryB && (
                      <button
                        type="button"
                        onClick={() => setQueryB('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5 [scrollbar-width:thin]">
                    {filteredCountriesB.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        {t.noCountriesFound}
                      </div>
                    ) : (
                      filteredCountriesB.map((c) => {
                        const isSelected = c.id === countryBId
                        const cName = getCountryName(c, lang)
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectCountryB(c.id)}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all select-none cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500/20 text-white border border-emerald-500/30 shadow-sm'
                                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CountryFlag
                                iso2={c.iso2}
                                className="w-4 h-3 rounded-[1px] shrink-0 shadow-sm"
                                alt={c.nameEn}
                              />
                              <span className={`truncate ${isSelected ? 'text-white font-bold' : 'text-slate-200'}`}>
                                {cName}
                              </span>
                              <span className="text-[10px] font-mono text-emerald-400/90 shrink-0">
                                {c.currencyCode}
                              </span>
                            </div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5] shrink-0 ml-1.5" />
                            )}
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

      {/* 1:1 Head-to-Head Symmetric Matrix View */}
      <div
        style={{ marginTop: 0, marginBlockStart: 0 }}
        className="bg-slate-900/90 border-x border-b border-slate-800 rounded-b-2xl shadow-xl divide-y divide-slate-800/80"
      >
        {/* Metric 1: Total GDP with Dual Ratio Visualizer Bar */}
        {(() => {
          const gdpA = detailA?.totalGdpUsd || 0
          const gdpB = detailB?.totalGdpUsd || 0
          const sum = gdpA + gdpB
          const pctA = sum > 0 ? (gdpA / sum) * 100 : 50
          const pctB = 100 - pctA
          const ratioText = gdpRatio >= 1
            ? `${nameA} ${gdpRatio.toFixed(2)}x`
            : `${nameB} ${(1 / gdpRatio).toFixed(2)}x`

          return (
            <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors last:rounded-b-2xl">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-slate-300">
                  {t.cardTotalGdp} ({detailA?.latestYear ?? selectedYear})
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  {ratioText}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base sm:text-lg font-bold font-mono text-indigo-400">
                  {detailA ? formatGdpCompact(gdpA, baseCurrency, usdToBase, lang) : '...'}
                </span>
                <span className="text-base sm:text-lg font-bold font-mono text-emerald-400 text-right">
                  {detailB ? formatGdpCompact(gdpB, baseCurrency, usdToBase, lang) : '...'}
                </span>
              </div>

              {sum > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="h-2 w-full rounded-full bg-slate-800 flex overflow-hidden shadow-inner">
                    <div className="bg-indigo-500 h-full transition-all duration-500" style={{ width: `${pctA}%` }} />
                    <div className="bg-emerald-500 h-full transition-all duration-500" style={{ width: `${pctB}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 px-0.5">
                    <span>{pctA.toFixed(1)}%</span>
                    <span>{pctB.toFixed(1)}%</span>
                  </div>
                </div>
              )}
            </div>
          )
        })()}

        {/* Metric 2: GDP per Capita with Dual Ratio Visualizer Bar */}
        {(() => {
          const capA = detailA?.gdpPerCapitaUsd || 0
          const capB = detailB?.gdpPerCapitaUsd || 0
          const sum = capA + capB
          const pctA = sum > 0 ? (capA / sum) * 100 : 50
          const pctB = 100 - pctA
          const ratioText = perCapitaRatio >= 1
            ? `${nameA} ${perCapitaRatio.toFixed(2)}x`
            : `${nameB} ${(1 / perCapitaRatio).toFixed(2)}x`

          return (
            <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors last:rounded-b-2xl">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-slate-300">{t.cardPerCapita}</span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {ratioText}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className={`text-base sm:text-lg font-bold font-mono ${getPerCapitaColorClass(capA)}`}>
                  {detailA ? formatPerCapita(capA, baseCurrency, usdToBase, lang) : '...'}
                </span>
                <span className={`text-base sm:text-lg font-bold font-mono text-right ${getPerCapitaColorClass(capB)}`}>
                  {detailB ? formatPerCapita(capB, baseCurrency, usdToBase, lang) : '...'}
                </span>
              </div>

              {sum > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="h-2 w-full rounded-full bg-slate-800 flex overflow-hidden shadow-inner">
                    <div className="bg-indigo-500 h-full transition-all duration-500" style={{ width: `${pctA}%` }} />
                    <div className="bg-emerald-500 h-full transition-all duration-500" style={{ width: `${pctB}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 px-0.5">
                    <span>{pctA.toFixed(1)}%</span>
                    <span>{pctB.toFixed(1)}%</span>
                  </div>
                </div>
              )}
            </div>
          )
        })()}

        {/* Metric 3: Policy Interest Rate */}
        <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-300">{t.compareInterestRate}</span>
            {interestSpread !== null && (
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-800 text-indigo-300 border border-slate-700">
                {interestSpread > 0 ? nameA : nameB} +{Math.abs(interestSpread).toFixed(2)}%p
              </span>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-bold font-mono text-indigo-300">
                {interestA ? `${interestA.ratePct.toFixed(2)}%` : 'N/A'}
              </span>
              {interestA && (
                <span className="text-[10px] text-slate-400 font-mono hidden sm:inline truncate max-w-[120px]">
                  ({interestA.centralBankName})
                </span>
              )}
            </div>
            <div className="flex items-baseline justify-end gap-1.5 text-right">
              {interestB && (
                <span className="text-[10px] text-slate-400 font-mono hidden sm:inline truncate max-w-[120px]">
                  ({interestB.centralBankName})
                </span>
              )}
              <span className="text-base sm:text-lg font-bold font-mono text-emerald-300">
                {interestB ? `${interestB.ratePct.toFixed(2)}%` : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* Metric 4: Real GDP Growth Rate */}
        <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-300">{t.cardGrowthRate}</span>
            {detailA?.growthRatePct != null && detailB?.growthRatePct != null && (
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                {detailA.growthRatePct > detailB.growthRatePct ? nameA : nameB} +{Math.abs(detailA.growthRatePct - detailB.growthRatePct).toFixed(2)}%p
              </span>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span
              className={`text-base sm:text-lg font-bold font-mono ${
                detailA?.growthRatePct == null
                  ? 'text-slate-400'
                  : detailA.growthRatePct >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {detailA?.growthRatePct != null ? `${detailA.growthRatePct > 0 ? '+' : ''}${detailA.growthRatePct.toFixed(2)}%` : 'N/A'}
            </span>
            <span
              className={`text-base sm:text-lg font-bold font-mono text-right ${
                detailB?.growthRatePct == null
                  ? 'text-slate-400'
                  : detailB.growthRatePct >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {detailB?.growthRatePct != null ? `${detailB.growthRatePct > 0 ? '+' : ''}${detailB.growthRatePct.toFixed(2)}%` : 'N/A'}
            </span>
          </div>
        </div>

        {/* Metric 5: Inflation Rate (CPI) */}
        <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-300">{t.compareInflationRate}</span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className={`text-base sm:text-lg font-bold font-mono ${getInflationColorClass(detailA?.inflationRatePct)}`}>
              {detailA?.inflationRatePct != null ? `${detailA.inflationRatePct.toFixed(1)}%` : 'N/A'}
            </span>
            <span className={`text-base sm:text-lg font-bold font-mono text-right ${getInflationColorClass(detailB?.inflationRatePct)}`}>
              {detailB?.inflationRatePct != null ? `${detailB.inflationRatePct.toFixed(1)}%` : 'N/A'}
            </span>
          </div>
        </div>

        {/* Metric 6: Government Debt Ratio (% GDP) */}
        <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-300">{t.compareDebtRatio}</span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span
              className={`text-base sm:text-lg font-bold font-mono ${
                detailA?.debtRatioPct == null
                  ? 'text-slate-400'
                  : detailA.debtRatioPct < 60
                  ? 'text-emerald-400'
                  : detailA.debtRatioPct < 90
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {detailA?.debtRatioPct != null ? `${detailA.debtRatioPct.toFixed(1)}%` : 'N/A'}
            </span>
            <span
              className={`text-base sm:text-lg font-bold font-mono text-right ${
                detailB?.debtRatioPct == null
                  ? 'text-slate-400'
                  : detailB.debtRatioPct < 60
                  ? 'text-emerald-400'
                  : detailB.debtRatioPct < 90
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {detailB?.debtRatioPct != null ? `${detailB.debtRatioPct.toFixed(1)}%` : 'N/A'}
            </span>
          </div>
        </div>

        {/* Metric 7: Exchange Rate to Base Currency */}
        <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors last:rounded-b-2xl">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-300">{t.cardFxRate}</span>
            <span className="text-[10px] font-mono text-slate-400">vs {baseCurrency}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-mono font-bold">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-indigo-300">
                1 {countryA.currencyCode} = {formatExchangeRate(rateA, countryA.currencyCode === 'KRW' ? 4 : 2)}
              </span>
              {fxChangeA !== null && (
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${getFxBadgeColorClass(fxChangeA)}`}>
                  {formatFxChangeBadgeText(fxChangeA)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-end gap-1.5 flex-wrap text-right">
              {fxChangeB !== null && (
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${getFxBadgeColorClass(fxChangeB)}`}>
                  {formatFxChangeBadgeText(fxChangeB)}
                </span>
              )}
              <span className="text-emerald-300">
                1 {countryB.currencyCode} = {formatExchangeRate(rateB, countryB.currencyCode === 'KRW' ? 4 : 2)}
              </span>
            </div>
          </div>
        </div>

        {/* Metric 8: Big Mac Index */}
        {(() => {
          const bmA = getBigMacData(countryA.id)
          const bmB = getBigMacData(countryB.id)
          if (!bmA && !bmB) return null

          return (
            <div className="p-3.5 sm:p-4 hover:bg-slate-800/30 transition-colors last:rounded-b-2xl">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-slate-300">{t.metricBigMac}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 font-mono">
                <div className="flex items-baseline gap-1.5">
                  {bmA ? (
                    <>
                      <span className="text-sm sm:text-base font-bold text-slate-200">
                        {formatBigMacPrice(bmA.dollarPrice, baseCurrency, usdToBase, lang)}
                      </span>
                      <span className="text-xs font-bold" style={{ color: getBigMacColor(bmA.valuationRawPct) }}>
                        {bmA.valuationRawPct > 0 ? `+${bmA.valuationRawPct.toFixed(1)}%` : `${bmA.valuationRawPct.toFixed(1)}%`}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">N/A</span>
                  )}
                </div>

                <div className="flex items-baseline justify-end gap-1.5 text-right">
                  {bmB ? (
                    <>
                      <span className="text-xs font-bold" style={{ color: getBigMacColor(bmB.valuationRawPct) }}>
                        {bmB.valuationRawPct > 0 ? `+${bmB.valuationRawPct.toFixed(1)}%` : `${bmB.valuationRawPct.toFixed(1)}%`}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-slate-200">
                        {formatBigMacPrice(bmB.dollarPrice, baseCurrency, usdToBase, lang)}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">N/A</span>
                  )}
                </div>
              </div>
            </div>
          )
        })()}
      </div>

      {/* Comparison Insights Banner */}
      {detailA && detailB && (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3 text-xs sm:text-sm text-slate-300">
          <TrendingUp className="w-5 h-5 text-indigo-400 flex-shrink-0" />
          <div>
            <strong>{t.compareInsightTitle}</strong> {insightFormatted}
            {interestSpread !== null && (
              <span className="ml-2 font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-indigo-300 border border-slate-700 inline-block mt-1 sm:mt-0">
                {t.compareSpread}: {interestSpread > 0 ? `+${interestSpread.toFixed(2)}` : interestSpread.toFixed(2)}%p
              </span>
            )}
          </div>
        </div>
      )}

      {/* Side-by-Side Top 5 Market Cap Companies Comparison */}
      {(topCompaniesLoading || topCompaniesA.length > 0 || topCompaniesB.length > 0) && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-400 shrink-0" />
              <span>{t.compareTop5Title}</span>
            </h3>
            <span className="text-xs text-slate-500 font-mono">{baseCurrency}</span>
          </div>

          {topCompaniesLoading ? (
            <div className="py-8 flex items-center justify-center bg-slate-950/40 rounded-xl border border-slate-800/60">
              <Spinner size="sm" label={t.top5Loading} />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Country A Top 5 */}
              <div className="bg-slate-950/60 border border-indigo-500/30 rounded-xl p-3.5 space-y-2.5">
                {(() => {
                  const sumA = topCompaniesA.reduce((acc, c) => acc + c.marketCapUsd, 0)
                  const rawCapA = getStockMarketCapUsd(countryA.id, detailA?.totalGdpUsd)
                  const effectiveCapA = Math.max(rawCapA, sumA * 1.12)
                  return (
                    <>
                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CountryFlag iso2={countryA.iso2} className="w-6 h-4 rounded-sm shrink-0" alt={nameA} />
                          <span className="text-sm font-bold text-white truncate">{nameA}</span>
                        </div>
                        {topCompaniesA.length > 0 && (
                          <span className="text-xs font-mono font-bold text-indigo-300">
                            {formatStockMarketCap(sumA, baseCurrency, usdToBase, lang)}
                          </span>
                        )}
                      </div>

                      {topCompaniesA.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-500">{t.top5Empty}</div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="space-y-1.5">
                            {topCompaniesA.map((item) => (
                              <div
                                key={item.symbol}
                                className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-800/80 rounded-lg px-2.5 py-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`w-4.5 h-4.5 rounded border text-[10px] font-mono font-black flex items-center justify-center shrink-0 ${getRankBadgeStyle(item.rank)}`}>
                                    {item.rank}
                                  </span>
                                  <CompanyLogo logoUrl={item.logoUrl} name={item.name} ticker={item.ticker} size="sm" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-[190px]">
                                      {item.name}
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-400 truncate">
                                      {item.ticker}{item.sector ? ` · ${item.sector}` : ''}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 font-mono text-right">
                                  <span className="text-xs font-black text-indigo-300">
                                    {formatStockMarketCap(item.marketCapUsd, baseCurrency, usdToBase, lang)}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded min-w-[48px] text-center ${
                                      item.changePct >= 0
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : 'bg-rose-500/15 text-rose-400'
                                    }`}
                                  >
                                    {item.changePct >= 0 ? `+${item.changePct.toFixed(1)}%` : `${item.changePct.toFixed(1)}%`}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                          <TopCompaniesStackedBar
                            companies={topCompaniesA}
                            effectiveNationalCapUsd={effectiveCapA}
                            othersLabel={t.top5OthersLabel}
                            concentrationLabel={t.top5ConcentrationLabel}
                          />
                        </div>
                      )}
                    </>
                  )
                })()}
              </div>

              {/* Country B Top 5 */}
              <div className="bg-slate-950/60 border border-emerald-500/30 rounded-xl p-3.5 space-y-2.5">
                {(() => {
                  const sumB = topCompaniesB.reduce((acc, c) => acc + c.marketCapUsd, 0)
                  const rawCapB = getStockMarketCapUsd(countryB.id, detailB?.totalGdpUsd)
                  const effectiveCapB = Math.max(rawCapB, sumB * 1.12)
                  return (
                    <>
                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CountryFlag iso2={countryB.iso2} className="w-6 h-4 rounded-sm shrink-0" alt={nameB} />
                          <span className="text-sm font-bold text-white truncate">{nameB}</span>
                        </div>
                        {topCompaniesB.length > 0 && (
                          <span className="text-xs font-mono font-bold text-emerald-300">
                            {formatStockMarketCap(sumB, baseCurrency, usdToBase, lang)}
                          </span>
                        )}
                      </div>

                      {topCompaniesB.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-500">{t.top5Empty}</div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="space-y-1.5">
                            {topCompaniesB.map((item) => (
                              <div
                                key={item.symbol}
                                className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-800/80 rounded-lg px-2.5 py-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`w-4.5 h-4.5 rounded border text-[10px] font-mono font-black flex items-center justify-center shrink-0 ${getRankBadgeStyle(item.rank)}`}>
                                    {item.rank}
                                  </span>
                                  <CompanyLogo logoUrl={item.logoUrl} name={item.name} ticker={item.ticker} size="sm" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-[190px]">
                                      {item.name}
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-400 truncate">
                                      {item.ticker}{item.sector ? ` · ${item.sector}` : ''}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 font-mono text-right">
                                  <span className="text-xs font-black text-emerald-300">
                                    {formatStockMarketCap(item.marketCapUsd, baseCurrency, usdToBase, lang)}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded min-w-[48px] text-center ${
                                      item.changePct >= 0
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : 'bg-rose-500/15 text-rose-400'
                                    }`}
                                  >
                                    {item.changePct >= 0 ? `+${item.changePct.toFixed(1)}%` : `${item.changePct.toFixed(1)}%`}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                          <TopCompaniesStackedBar
                            companies={topCompaniesB}
                            effectiveNationalCapUsd={effectiveCapB}
                            othersLabel={t.top5OthersLabel}
                            concentrationLabel={t.top5ConcentrationLabel}
                          />
                        </div>
                      )}
                    </>
                  )
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Combined 10-Year GDP Trend Line Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        {(() => {
          const endYear = selectedYear ? parseInt(selectedYear, 10) : (detailA?.latestYear || 2024)
          const startYear = endYear - 9
          const chartPointsA = (detailA?.historical || []).filter(
            (p) => p.year >= startYear && p.year <= endYear
          )
          const chartPointsB = (detailB?.historical || []).filter(
            (p) => p.year >= startYear && p.year <= endYear
          )

          return (
            <>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">
                  {t.compareChartTitle} ({startYear} ~ {endYear})
                </h3>
                <span className="text-xs text-slate-500 font-mono">{baseCurrency}</span>
              </div>

              {loading ? (
                <div className="h-80 flex items-center justify-center bg-slate-950/40 rounded-xl border border-slate-800/60">
                  <Spinner size="md" label={t.compareChartLoading} />
                </div>
              ) : (
                <GdpChart
                  countryName={nameA}
                  dataPoints={chartPointsA}
                  baseCurrency={baseCurrency}
                  exchangeRateToBase={usdToBase}
                  comparisonPoints={chartPointsB}
                  comparisonCountryName={nameB}
                  lang={lang}
                />
              )}
            </>
          )
        })()}
      </div>
    </div>
  )
}
