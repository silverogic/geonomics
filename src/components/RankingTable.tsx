import React, { useState, useMemo, useEffect, useRef } from 'react'
import { ArrowUpDown, Search, ArrowUp, ArrowDown, ArrowLeftRight, TrendingUp, Landmark, Layers, X } from 'lucide-react'
import type { CountryMeta, BaseCurrency, ExchangeRates, Language, EconomicYear } from '../types/economics'
import {
  formatGdpCompact,
  formatPerCapita,
  formatExchangeRate,
  getFxRateColorClass,
  getFxBadgeColorClass,
  formatFxChangeBadgeText,
} from '../utils/formatters'
import { getConversionRate, getPreviousConversionRate, getFxChangePct } from '../services/exchangeApi'
import { translations } from '../i18n/translations'
import { CountryFlag } from './CountryFlag'
import { FavoriteStarButton } from './FavoriteCountries'
import { getCountryName, getCountrySecondaryName, COUNTRY_NAMES_JA } from '../utils/countryNames'
import { StockSparkline } from './StockSparkline'
import { getStockPriceData } from '../data/stockPrices'
import { matchesSearchText, normalizeSearchText } from '../utils/searchText'
import { formatFuelPrice, getFuelPriceColor } from '../data/fuelPrices'
import { formatBigMacPrice, getBigMacColor } from '../data/bigMac'

export interface CountryRowItem {
  country: CountryMeta
  rank: number
  totalGdpUsd: number
  gdpPerCapitaUsd: number
  growthRatePct: number | null
  debtRatioPct: number | null
  inflationRatePct: number | null
  interestRatePct?: number | null
  centralBankName?: string | null
  fuelPriceUsd?: number | null
  bigMacPriceUsd?: number | null
  bigMacValuationPct?: number | null
}

export type TableCategory = 'market' | 'macro' | 'all'

interface RankingTableProps {
  items: CountryRowItem[]
  baseCurrency: BaseCurrency
  exchangeRates: ExchangeRates | null
  lang: Language
  onSelectCountry: (c: CountryMeta) => void
  favoriteCountryIds?: string[]
  onToggleFavorite?: (c: CountryMeta) => void
  onSearchChange?: (q: string) => void
  hideHeader?: boolean
  selectedYear?: EconomicYear
  onYearChange?: (year: EconomicYear) => void
}

type SortField =
  | 'rank'
  | 'countryName'
  | 'totalGdpUsd'
  | 'gdpPerCapitaUsd'
  | 'growthRatePct'
  | 'debtRatioPct'
  | 'inflationRatePct'
  | 'fxRate'
  | 'stockChangePct'
  | 'fuelPriceUsd'
  | 'bigMacPriceUsd'
  | 'interestRatePct'

export const RankingTable: React.FC<RankingTableProps> = ({
  items,
  baseCurrency,
  exchangeRates,
  lang,
  onSelectCountry,
  favoriteCountryIds,
  onToggleFavorite,
  onSearchChange,
  hideHeader = false,
}) => {
  const t = translations[lang]
  const [searchTerm, setSearchTermState] = useState('')

  const setSearchTerm = (val: string) => {
    setSearchTermState(val)
    onSearchChange?.(val)
  }
  const [sortField, setSortField] = useState<SortField>('rank')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [activeCategory, setActiveCategory] = useState<TableCategory>('macro')

  const showMarket = activeCategory === 'market' || activeCategory === 'all'
  const showMacro = activeCategory === 'macro' || activeCategory === 'all'

  const handleCategoryChange = (category: TableCategory) => {
    setActiveCategory(category)
    if (category === 'market') {
      const marketFields: SortField[] = ['rank', 'countryName', 'fxRate', 'interestRatePct', 'stockChangePct', 'fuelPriceUsd', 'bigMacPriceUsd']
      if (!marketFields.includes(sortField)) {
        setSortField('rank')
        setSortDirection('asc')
      }
    } else if (category === 'macro') {
      const macroFields: SortField[] = ['rank', 'countryName', 'totalGdpUsd', 'gdpPerCapitaUsd', 'growthRatePct', 'inflationRatePct', 'debtRatioPct']
      if (!macroFields.includes(sortField)) {
        setSortField('rank')
        setSortDirection('asc')
      }
    }
  }

  // Ref to the table wrapper — used to scroll data rows into view below the dock
  const tableWrapperRef = useRef<HTMLDivElement>(null)

  // Ref to the datatable scroll container, table, mobile dock, and docked search input
  const tableContainerRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const mobileDockRef = useRef<HTMLDivElement>(null)
  const dockSearchInputRef = useRef<HTMLInputElement>(null)

  // State to track if table content exceeds container width
  const [isTableOverflowing, setIsTableOverflowing] = useState(false)
  const isFrozen = isTableOverflowing

  // Header grab-to-scroll state (active when isTableOverflowing is true)
  const [isHeaderDragging, setIsHeaderDragging] = useState(false)
  const headerDragRef = useRef<{
    isDown: boolean
    startX: number
    startScrollLeft: number
    hasDragged: boolean
  }>({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    hasDragged: false,
  })
  const suppressSortClickRef = useRef(false)

  // Floating dock state (both mobile & desktop)
  const [isDockActive, setIsDockActive] = useState(false)
  const [dockTop, setDockTop] = useState(80)
  const [dockGeometry, setDockGeometry] = useState<{
    left: number
    width: number
    tableWidth: number
    colWidths: number[]
  }>({
    left: 0,
    width: 0,
    tableWidth: 0,
    colWidths: [],
  })

  // Prevent circular scroll sync between table container and mobile dock
  const isSyncingFromDock = useRef(false)
  const isSyncingFromContainer = useRef(false)

  const handleContainerScroll = () => {
    if (isSyncingFromDock.current) return
    if (mobileDockRef.current && tableContainerRef.current) {
      isSyncingFromContainer.current = true
      mobileDockRef.current.scrollLeft = tableContainerRef.current.scrollLeft
      requestAnimationFrame(() => {
        isSyncingFromContainer.current = false
      })
    }
  }

  const handleDockScroll = () => {
    if (isSyncingFromContainer.current) return
    if (mobileDockRef.current && tableContainerRef.current) {
      isSyncingFromDock.current = true
      tableContainerRef.current.scrollLeft = mobileDockRef.current.scrollLeft
      requestAnimationFrame(() => {
        isSyncingFromDock.current = false
      })
    }
  }

  const setDockRef = (node: HTMLDivElement | null) => {
    mobileDockRef.current = node
    if (node && tableContainerRef.current) {
      node.scrollLeft = tableContainerRef.current.scrollLeft
    }
  }

  const updateGeometry = () => {
    if (typeof window === 'undefined') return
    if (!tableRef.current || !tableContainerRef.current) return

    // 1. Detect if table content actually exceeds container width
    const container = tableContainerRef.current
    const table = tableRef.current
    const overflowing = table.scrollWidth > container.clientWidth + 2
    setIsTableOverflowing((prev) => (prev !== overflowing ? overflowing : prev))

    // 2. Measure geometry for the floating dock
    const ths = table.querySelectorAll<HTMLTableCellElement>('thead:first-of-type tr th')
    if (ths.length === 0) return

    const widths = Array.from(ths).map((th) => Math.round(th.getBoundingClientRect().width))
    const cRect = container.getBoundingClientRect()
    const tRect = table.getBoundingClientRect()
    const newLeft = Math.round(cRect.left)
    const newWidth = Math.round(cRect.width)
    const newTableWidth = Math.round(tRect.width)

    // Only update state if geometry actually changed! Prevents unnecessary re-renders.
    setDockGeometry((prev) => {
      if (
        prev.left === newLeft &&
        prev.width === newWidth &&
        prev.tableWidth === newTableWidth &&
        prev.colWidths.length === widths.length &&
        prev.colWidths.every((w, i) => Math.abs(w - widths[i]) < 1)
      ) {
        return prev // Same reference, React skips re-rendering!
      }
      return {
        left: newLeft,
        width: newWidth,
        tableWidth: newTableWidth,
        colWidths: widths,
      }
    })
  }

  useEffect(() => {
    let resizeRaf: number | null = null

    const checkDockVisibility = () => {
      if (typeof window === 'undefined') {
        setIsDockActive((prev) => (prev ? false : prev))
        return
      }
      if (!tableContainerRef.current || !tableRef.current) return

      const rect = tableContainerRef.current.getBoundingClientRect()
      const navEl = document.querySelector('header')
      const navbarH = navEl
        ? Math.round(navEl.getBoundingClientRect().height)
        : window.innerWidth < 640
          ? 64
          : 80
      const searchDockHeight = 44
      const theadHeight = 42
      const totalDockHeight = searchDockHeight + theadHeight

      // Dock starts when the top of the table reaches the position where the docked table header will sit
      const shouldDock = rect.top <= navbarH + searchDockHeight && rect.bottom > navbarH

      if (shouldDock) {
        const calculatedTop = Math.min(navbarH, rect.bottom - totalDockHeight)
        setDockTop((prev) => (prev !== calculatedTop ? calculatedTop : prev))
        setIsDockActive((prev) => (!prev ? true : prev))
      } else {
        setIsDockActive((prev) => (prev ? false : prev))
      }
    }

    const onScroll = () => {
      checkDockVisibility()
    }

    const handleResize = () => {
      if (typeof window === 'undefined') return

      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      resizeRaf = requestAnimationFrame(() => {
        updateGeometry()
        checkDockVisibility()
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', handleResize, { passive: true })

    // Initial check (runs once on mount or when items/lang change)
    if (typeof window !== 'undefined') {
      updateGeometry()
    }
    checkDockVisibility()

    let ro: ResizeObserver | null = null
    if (tableContainerRef.current && typeof window !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf)
        resizeRaf = requestAnimationFrame(() => {
          updateGeometry()
          checkDockVisibility()
        })
      })
      ro.observe(tableContainerRef.current)
    }

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', handleResize)
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      if (ro) ro.disconnect()
    }
  }, [items.length, lang, baseCurrency, activeCategory])

  useEffect(() => {
    if (isDockActive && mobileDockRef.current && tableContainerRef.current) {
      mobileDockRef.current.scrollLeft = tableContainerRef.current.scrollLeft
    }
  }, [isDockActive])

  // When searchTerm changes (and has content), scroll the table into view if dock is not already active
  // so that the first matching data row appears below the dock without disrupting user typing.
  useEffect(() => {
    if (!searchTerm || !tableWrapperRef.current) return
    if (!isDockActive) {
      tableWrapperRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [searchTerm, isDockActive])

  const scrollToTableTop = () => {
    if (tableWrapperRef.current) {
      tableWrapperRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const usdToBase = exchangeRates ? getConversionRate(exchangeRates, 'USD', baseCurrency) : 1

  const handleHeaderMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (!isTableOverflowing || e.button !== 0 || !tableContainerRef.current) return
    headerDragRef.current = {
      isDown: true,
      startX: e.clientX,
      startScrollLeft: tableContainerRef.current.scrollLeft,
      hasDragged: false,
    }
  }

  useEffect(() => {
    if (!isTableOverflowing) {
      setIsHeaderDragging(false)
      return
    }

    const onMouseMove = (e: MouseEvent) => {
      if (!headerDragRef.current.isDown || !tableContainerRef.current) return
      const deltaX = e.clientX - headerDragRef.current.startX
      if (!headerDragRef.current.hasDragged && Math.abs(deltaX) >= 5) {
        headerDragRef.current.hasDragged = true
        suppressSortClickRef.current = true
        setIsHeaderDragging(true)
      }
      if (headerDragRef.current.hasDragged) {
        e.preventDefault()
        const nextScrollLeft = headerDragRef.current.startScrollLeft - deltaX
        tableContainerRef.current.scrollLeft = nextScrollLeft
        if (mobileDockRef.current) {
          mobileDockRef.current.scrollLeft = tableContainerRef.current.scrollLeft
        }
      }
    }

    const onMouseUp = () => {
      if (!headerDragRef.current.isDown) return
      const didDrag = headerDragRef.current.hasDragged
      headerDragRef.current.isDown = false
      headerDragRef.current.hasDragged = false
      if (didDrag) {
        setIsHeaderDragging(false)
        if (tableContainerRef.current && dockGeometry.colWidths.length > 2) {
          const container = tableContainerRef.current
          const maxScroll = container.scrollWidth - container.clientWidth
          const curScroll = container.scrollLeft
          if (curScroll > 4 && curScroll < maxScroll - 4) {
            let offset = 0
            let bestSnap = curScroll
            let minDiff = Infinity
            for (let i = 2; i < dockGeometry.colWidths.length; i++) {
              const diff = Math.abs(curScroll - offset)
              if (diff < minDiff) {
                minDiff = diff
                bestSnap = offset
              }
              offset += dockGeometry.colWidths[i]
            }
            if (Math.abs(curScroll - maxScroll) < minDiff) {
              bestSnap = maxScroll
            }
            if (Math.abs(bestSnap - curScroll) <= 36) {
              container.scrollTo({ left: bestSnap, behavior: 'smooth' })
            }
          }
        }
        window.setTimeout(() => {
          suppressSortClickRef.current = false
        }, 50)
      }
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [isTableOverflowing, dockGeometry.colWidths])

  const scrollHeaderCellIntoView = (thEl: HTMLTableCellElement | null, isStickyCol = false) => {
    if (!isTableOverflowing || isStickyCol || !thEl || !tableContainerRef.current) return
    const container = tableContainerRef.current
    const cRect = container.getBoundingClientRect()
    const thRect = thEl.getBoundingClientRect()
    const stickyWidth =
      (dockGeometry.colWidths[0] || 48) + (dockGeometry.colWidths[1] || 130)
    const visibleLeft = cRect.left + stickyWidth
    const visibleRight = cRect.right

    if (thRect.right > visibleRight + 2) {
      const delta = thRect.right - visibleRight + 12
      container.scrollBy({ left: delta, behavior: 'smooth' })
    } else if (thRect.left < visibleLeft - 2) {
      const delta = thRect.left - visibleLeft - 12
      container.scrollBy({ left: delta, behavior: 'smooth' })
    }
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      if (['totalGdpUsd', 'gdpPerCapitaUsd', 'growthRatePct', 'debtRatioPct', 'inflationRatePct', 'stockChangePct', 'fuelPriceUsd', 'bigMacPriceUsd', 'interestRatePct'].includes(field)) {
        setSortDirection('desc')
      } else {
        setSortDirection('asc')
      }
    }
  }

  const handleHeaderCellClick = (
    field: SortField | null,
    e: React.MouseEvent<HTMLTableCellElement>,
    isStickyCol = false
  ) => {
    if (suppressSortClickRef.current) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    scrollHeaderCellIntoView(e.currentTarget, isStickyCol)
    if (field) {
      handleSort(field)
    }
  }

  const filteredAndSorted = useMemo(() => {
    return items
      .filter((item) => {
        const query = normalizeSearchText(searchTerm)
        if (!query) return true
        // Include the name as displayed in the current language (e.g.
        // "Alemania" in Spanish) plus accent-insensitive matching.
        return matchesSearchText(query, [
          getCountryName(item.country, lang),
          getCountrySecondaryName(item.country, lang),
          item.country.nameEn,
          item.country.nameKo,
          COUNTRY_NAMES_JA[item.country.id],
          item.country.id,
          item.country.currencyCode,
        ])
      })
      .sort((a, b) => {
        const getSortVal = (item: CountryRowItem): number | string | null => {
          if (sortField === 'countryName') {
            return getCountryName(item.country, lang)
          }
          if (sortField === 'fxRate') {
            if (!exchangeRates) return null
            const rate = getConversionRate(exchangeRates, item.country.currencyCode, baseCurrency)
            return rate !== null && rate !== undefined && !isNaN(rate) ? rate : null
          }
          if (sortField === 'stockChangePct') {
            const s = getStockPriceData(item.country.id)
            if (!s || !s.isSupported || s.changePct === null || s.changePct === undefined || isNaN(s.changePct)) {
              return null
            }
            return s.changePct
          }
          if (sortField === 'fuelPriceUsd') {
            const v = item.fuelPriceUsd
            return v !== null && v !== undefined && !isNaN(v) ? v : null
          }
          if (sortField === 'bigMacPriceUsd') {
            const v = item.bigMacPriceUsd
            return v !== null && v !== undefined && !isNaN(v) ? v : null
          }
          if (sortField === 'interestRatePct') {
            const v = item.interestRatePct
            return v !== null && v !== undefined && !isNaN(v) ? v : null
          }

          const raw = item[sortField as keyof CountryRowItem]
          if (raw === null || raw === undefined || (typeof raw === 'number' && isNaN(raw))) {
            return null
          }
          return raw as number | string
        }

        const valA = getSortVal(a)
        const valB = getSortVal(b)

        const isMissingA = valA === null || valA === undefined || valA === ''
        const isMissingB = valB === null || valB === undefined || valB === ''

        // Always place missing/null data rows at the very bottom
        if (isMissingA && isMissingB) return a.rank - b.rank
        if (isMissingA) return 1
        if (isMissingB) return -1

        if (typeof valA === 'string' && typeof valB === 'string') {
          const comp = valA.localeCompare(valB)
          return sortDirection === 'asc' ? comp : -comp
        }

        const numA = Number(valA)
        const numB = Number(valB)
        if (numA === numB) return a.rank - b.rank
        return sortDirection === 'asc' ? (numA > numB ? 1 : -1) : (numA < numB ? 1 : -1)
      })
  }, [items, searchTerm, sortField, sortDirection, exchangeRates, baseCurrency, lang])

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-600" />
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-indigo-400" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-indigo-400" />
    )
  }

  const headerCursorClass = isTableOverflowing
    ? isHeaderDragging
      ? 'cursor-grabbing select-none'
      : 'cursor-grab select-none'
    : 'cursor-pointer'

  // Dock header is only rendered when geometry is ready; tab stops and
  // aria-hidden follow the same condition so one header is always reachable.
  const isDockVisible = isDockActive && dockGeometry.colWidths.length > 0

  const renderHeaderCells = (isDock: boolean) => {
    let colIdx = 0
    const getColStyle = () => {
      const idx = colIdx++
      if (!isDock || !dockGeometry.colWidths[idx]) return undefined
      return {
        width: `${dockGeometry.colWidths[idx]}px`,
        minWidth: `${dockGeometry.colWidths[idx]}px`,
        maxWidth: `${dockGeometry.colWidths[idx]}px`,
      }
    }

    return (
      <>
        {/* 1. Rank */}
        <th
          scope="col"
          aria-sort={sortField === 'rank' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
          onClick={(e) => handleHeaderCellClick('rank', e, true)}
          style={getColStyle()}
          className={`${isDock || isFrozen ? 'sticky left-0 z-30' : 'static'} bg-slate-950 py-2.5 sm:py-3 px-0.5 sm:px-3 ${headerCursorClass} hover:text-slate-200 border-b border-slate-800 shadow-sm first:rounded-none sm:first:rounded-tl-xl transition-colors whitespace-nowrap w-9 min-w-[36px] max-w-[36px] sm:w-12 sm:min-w-[48px] sm:max-w-[48px] text-center`}
        >
          <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-center gap-0.5 sm:gap-1`}>
            <span className="text-xs font-mono font-bold sm:font-sans sm:font-semibold">
              <span className="sm:hidden">#</span>
              <span className="hidden sm:inline">{t.colRank}</span>
            </span>
            {renderSortIcon('rank')}
          </button>
        </th>

        {/* 2. Country */}
        <th
          scope="col"
          aria-sort={sortField === 'countryName' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
          onClick={(e) => handleHeaderCellClick('countryName', e, true)}
          style={getColStyle()}
          className={`${isDock || isFrozen
            ? 'sticky left-9 sm:left-12 z-30 shadow-[4px_0_10px_-2px_rgba(0,0,0,0.5)] border-r border-slate-800/80'
            : 'static shadow-none border-r-0'
            } bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-3 ${headerCursorClass} hover:text-slate-200 border-b border-slate-800 transition-colors whitespace-nowrap min-w-[88px] sm:min-w-[130px] md:min-w-[170px]`}
        >
          <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center gap-1 sm:gap-1.5`}>
            <span>{t.colCountry}</span>
            {renderSortIcon('countryName')}
          </button>
        </th>

        {/* --- Market / Financial Columns --- */}
        {showMarket && (
          <>
            <th
              scope="col"
              onClick={(e) => handleHeaderCellClick(null, e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${isTableOverflowing ? headerCursorClass : ''} border-b border-slate-800 shadow-sm text-slate-400 whitespace-nowrap min-w-[56px] sm:min-w-[75px]`}
            >
              {t.colCurrency}
            </th>

            <th
              scope="col"
              aria-sort={sortField === 'fxRate' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('fxRate', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[115px] sm:min-w-[140px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colFxRate.replace('{base}', baseCurrency)}</span>
                {renderSortIcon('fxRate')}
              </button>
            </th>

            {/* Policy Rate (Placed right next to FX Rate) */}
            <th
              scope="col"
              aria-sort={sortField === 'interestRatePct' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('interestRatePct', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[68px] sm:min-w-[85px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colInterestRate}</span>
                {renderSortIcon('interestRatePct')}
              </button>
            </th>

            <th
              scope="col"
              aria-sort={sortField === 'stockChangePct' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('stockChangePct', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[128px] sm:min-w-[160px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colStockIndex}</span>
                {renderSortIcon('stockChangePct')}
              </button>
            </th>

            {/* Fuel Price */}
            <th
              scope="col"
              aria-sort={sortField === 'fuelPriceUsd' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('fuelPriceUsd', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[96px] sm:min-w-[125px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colFuelPrice}</span>
                {renderSortIcon('fuelPriceUsd')}
              </button>
            </th>

            {/* Big Mac Index */}
            <th
              scope="col"
              aria-sort={sortField === 'bigMacPriceUsd' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('bigMacPriceUsd', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[96px] sm:min-w-[125px] ${
                activeCategory === 'market' ? 'rounded-none sm:rounded-tr-xl last:rounded-none sm:last:rounded-tr-xl' : ''
              }`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.metricBigMac}</span>
                {renderSortIcon('bigMacPriceUsd')}
              </button>
            </th>
          </>
        )}

        {/* --- Macroeconomic Columns --- */}
        {showMacro && (
          <>
            <th
              scope="col"
              aria-sort={sortField === 'totalGdpUsd' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('totalGdpUsd', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-3 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[92px] sm:min-w-[120px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colTotalGdp}</span>
                {renderSortIcon('totalGdpUsd')}
              </button>
            </th>

            <th
              scope="col"
              aria-sort={sortField === 'gdpPerCapitaUsd' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('gdpPerCapitaUsd', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[92px] sm:min-w-[120px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colPerCapita}</span>
                {renderSortIcon('gdpPerCapitaUsd')}
              </button>
            </th>

            <th
              scope="col"
              aria-sort={sortField === 'growthRatePct' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('growthRatePct', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[70px] sm:min-w-[95px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colGrowth}</span>
                {renderSortIcon('growthRatePct')}
              </button>
            </th>

            <th
              scope="col"
              aria-sort={sortField === 'inflationRatePct' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('inflationRatePct', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm transition-colors whitespace-nowrap min-w-[72px] sm:min-w-[100px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colInflation}</span>
                {renderSortIcon('inflationRatePct')}
              </button>
            </th>

            <th
              scope="col"
              aria-sort={sortField === 'debtRatioPct' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
              onClick={(e) => handleHeaderCellClick('debtRatioPct', e, false)}
              style={getColStyle()}
              className={`bg-slate-950 py-2.5 sm:py-3 px-1.5 sm:px-2.5 ${headerCursorClass} hover:text-slate-200 text-right border-b border-slate-800 shadow-sm rounded-none sm:rounded-tr-xl last:rounded-none sm:last:rounded-tr-xl transition-colors whitespace-nowrap min-w-[72px] sm:min-w-[100px]`}
            >
              <button type="button" tabIndex={isDock === isDockVisible ? 0 : -1} className={`flex w-full ${headerCursorClass} focus-visible:outline-2 focus-visible:outline-indigo-400 items-center justify-end gap-1 sm:gap-1.5`}>
                <span>{t.colDebt}</span>
                {renderSortIcon('debtRatioPct')}
              </button>
            </th>
          </>
        )}
      </>
    )
  }

  return (
    <div ref={tableWrapperRef} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
      {/* Header & Search */}
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">{t.tableTitle}</h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-800 text-indigo-300 border border-slate-700/80">
              {searchTerm.trim() ? `${filteredAndSorted.length} / ${items.length}` : items.length}
            </span>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchTerm('')
              }}
              placeholder={t.searchPlaceholder}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-sm text-slate-200 placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 rounded-full hover:bg-slate-800 transition-colors cursor-pointer"
                title={lang === 'ko' ? '검색어 지우기' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Segmented Category Filter Toolbar: 1. 금융·시장 / 2. 거시경제 (Default) / 3. 전체보기 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 min-w-0">
        <div className="flex flex-wrap sm:inline-flex p-1 bg-slate-950 border border-slate-800/90 rounded-xl shadow-inner gap-1 max-w-full min-w-0">
          {/* 1. 금융 · 시장 */}
          <button
            type="button"
            onClick={() => handleCategoryChange('market')}
            className={`flex-1 sm:flex-initial justify-center flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap min-w-0 cursor-pointer ${
              activeCategory === 'market'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tableTabMarket}</span>
          </button>

          {/* 2. 거시경제 (Default) */}
          <button
            type="button"
            onClick={() => handleCategoryChange('macro')}
            className={`flex-1 sm:flex-initial justify-center flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap min-w-0 cursor-pointer ${
              activeCategory === 'macro'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tableTabMacro}</span>
          </button>

          {/* 3. 전체보기 */}
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`flex-1 sm:flex-initial justify-center flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap min-w-0 cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tableTabAll}</span>
          </button>
        </div>

        {/* Compact Metrics Summary Badge (+ ↔ indicator only when table overflows horizontally) */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 max-w-full">
          {isTableOverflowing && (
            <ArrowLeftRight className="w-3 h-3 text-indigo-400 shrink-0" />
          )}
          <span className="truncate">
            {activeCategory === 'market'
              ? t.tableMobileMarketMetrics
              : activeCategory === 'macro'
                ? t.tableMobileMacroMetrics
                : t.tableMobileAllMetrics}
          </span>
        </div>
      </div>

      {/* Floating Sticky Header & Search Dock */}
      {isDockVisible && (
        <div
          className="fixed z-40 bg-slate-950/95 backdrop-blur-md border-y sm:border border-slate-800 shadow-[0_12px_32px_rgba(0,0,0,0.7)] transition-[top] duration-75 rounded-none sm:rounded-t-xl overflow-hidden"
          style={{
            top: `${dockTop}px`,
            left: `${dockGeometry.left}px`,
            width: `${dockGeometry.width}px`,
          }}
        >
          {/* Row 1: Docked Search & Controls Bar */}
          <div className="flex items-center justify-between gap-2 sm:gap-3 px-3 py-2 bg-slate-950 border-b border-slate-800/80 min-w-0">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[110px] max-w-xs sm:max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={dockSearchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchTerm('')
                }}
                placeholder={t.searchPlaceholder}
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors shadow-inner"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('')
                    dockSearchInputRef.current?.focus()
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 rounded-full hover:bg-slate-800 transition-colors cursor-pointer"
                  data-tooltip={lang === 'ko' ? '검색어 지우기' : 'Clear search'}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Right Side Controls: Category Pills + Count Badge + Top Button */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
              {/* Category Quick Selector */}
              <div className="hidden sm:inline-flex p-0.5 bg-slate-900 border border-slate-800 rounded-lg gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCategoryChange('market')}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeCategory === 'market'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                  data-tooltip={t.tableTabMarket}
                >
                  <TrendingUp className="w-3 h-3 shrink-0" />
                  <span className="hidden lg:inline">{t.tableTabMarket}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCategoryChange('macro')}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeCategory === 'macro'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                  data-tooltip={t.tableTabMacro}
                >
                  <Landmark className="w-3 h-3 shrink-0" />
                  <span className="hidden lg:inline">{t.tableTabMacro}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCategoryChange('all')}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                  data-tooltip={t.tableTabAll}
                >
                  <Layers className="w-3 h-3 shrink-0" />
                  <span className="hidden lg:inline">{t.tableTabAll}</span>
                </button>
              </div>

              {/* Matched Count Badge */}
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-900 border border-slate-800 text-slate-300 whitespace-nowrap shrink-0">
                {searchTerm ? (
                  <span className="text-indigo-400 font-bold">{filteredAndSorted.length}</span>
                ) : (
                  filteredAndSorted.length
                )}
                <span className="text-slate-500"> / {items.length}</span>
              </span>

              {/* Scroll to Top of Table Button */}
              <button
                type="button"
                onClick={scrollToTableTop}
                data-tooltip={lang === 'ko' ? '테이블 상단으로 이동' : 'Scroll to top'}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
              >
                <ArrowUp className="w-3 h-3 text-indigo-400 shrink-0" />
                <span className="hidden xl:inline">{lang === 'ko' ? '맨 위로' : 'Top'}</span>
              </button>
            </div>
          </div>

          {/* Row 2: Docked Thead Table (Horizontally Scrollable if overflowing) */}
          <div
            ref={setDockRef}
            onScroll={handleDockScroll}
            className="overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [scrollbar-width:none] bg-slate-950"
          >
            <table
              style={{ width: `${dockGeometry.tableWidth}px` }}
              className="text-left border-separate border-spacing-0 text-sm table-fixed"
            >
              <colgroup>
                {dockGeometry.colWidths.map((w, idx) => (
                  <col key={idx} style={{ width: `${w}px` }} />
                ))}
              </colgroup>
              <thead onMouseDown={handleHeaderMouseDown}>
                <tr className="bg-slate-950 text-xs font-semibold text-slate-400">
                  {renderHeaderCells(true)}
                </tr>
              </thead>
            </table>
          </div>
        </div>
      )}

      {/* Datatable */}
      <div
        ref={tableContainerRef}
        onScroll={handleContainerScroll}
        className={`-mx-4 sm:mx-0 rounded-none sm:rounded-xl border-y sm:border border-slate-800 ${isTableOverflowing
          ? 'overflow-x-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent'
          : 'overflow-visible'
          }`}
      >
        <table ref={tableRef} className="w-full text-left border-separate border-spacing-0 text-sm">
          <thead
            onMouseDown={handleHeaderMouseDown}
            aria-hidden={isDockVisible || undefined}
            className={`sticky z-30 bg-slate-950 transition-opacity duration-150 ${
              isDockVisible
                ? 'opacity-0 pointer-events-none top-0'
                : 'top-0'
            }`}
          >
            <tr className="bg-slate-950 text-xs font-semibold text-slate-400">
              {renderHeaderCells(false)}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/60 bg-slate-900/50">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={activeCategory === 'all' ? 12 : 7} className="py-12 text-center text-slate-500">
                  {t.noCountriesFound}
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((item) => {
                const fxRate = exchangeRates
                  ? getConversionRate(exchangeRates, item.country.currencyCode, baseCurrency)
                  : 0
                const fxChangePct = getFxChangePct(exchangeRates, item.country.currencyCode, baseCurrency)
                const prevFxRate = getPreviousConversionRate(exchangeRates, item.country.currencyCode, baseCurrency)

                const displayName = getCountryName(item.country, lang)
                const secondaryName = getCountrySecondaryName(item.country, lang)

                return (
                  <tr
                    key={item.country.id}
                    onClick={() => onSelectCountry(item.country)}
                    className="hover:bg-slate-800/70 transition-colors cursor-pointer group"
                  >
                    <td className={`${isFrozen ? 'sticky left-0 z-20' : 'static'} bg-slate-900 group-hover:bg-slate-800/95 py-2.5 sm:py-3 px-0.5 sm:px-3 border-b border-slate-800/60 font-mono font-bold text-slate-400 group-hover:text-indigo-400 whitespace-nowrap w-9 min-w-[36px] max-w-[36px] sm:w-12 sm:min-w-[48px] sm:max-w-[48px] text-center transition-colors text-xs sm:text-sm`}>
                      #{item.rank}
                    </td>

                    <td
                      className={`${isFrozen
                        ? 'sticky left-9 sm:left-12 z-20 shadow-[4px_0_10px_-2px_rgba(0,0,0,0.5)] border-r border-slate-800/80'
                        : 'static shadow-none border-r-0'
                        } bg-slate-900 group-hover:bg-slate-800/95 py-2.5 sm:py-3 px-1.5 sm:px-3 border-b border-slate-800/60 transition-colors whitespace-nowrap min-w-[88px] sm:min-w-[130px] md:min-w-[160px]`}
                      title={`${displayName} (${secondaryName})`}
                    >
                      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
                        {onToggleFavorite && (
                          <FavoriteStarButton
                            country={item.country}
                            isFavorite={favoriteCountryIds?.includes(item.country.id) ?? false}
                            lang={lang}
                            onToggleFavorite={onToggleFavorite}
                            className="p-2 -ml-1.5 -my-1 shrink-0"
                            iconClassName="w-4 h-4"
                          />
                        )}
                        <CountryFlag iso2={item.country.iso2} className="w-4 h-3 sm:w-6 sm:h-4 shrink-0" alt={displayName} />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectCountry(item.country)
                          }}
                          className="font-bold text-slate-100 group-hover:text-white flex items-center gap-1 sm:gap-1.5 min-w-0 text-xs sm:text-sm cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2 rounded"
                        >
                          <span className="truncate max-w-[56px] sm:max-w-none">{displayName}</span>
                          <span className="text-[11px] font-mono text-slate-500 hidden md:inline shrink-0">{item.country.id}</span>
                        </button>
                      </div>
                    </td>

                    {/* --- Market / Financial Columns --- */}
                    {showMarket && (
                      <>
                        <td className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-xs whitespace-nowrap min-w-[56px] sm:min-w-[75px]">
                          <span
                            className="font-mono font-bold text-slate-200"
                            title={`${item.country.currencyCode} (${item.country.currencySymbol})`}
                          >
                            {item.country.currencyCode}
                          </span>
                        </td>

                        <td
                          className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right font-mono whitespace-nowrap min-w-[115px] sm:min-w-[140px]"
                          title={
                            prevFxRate
                              ? `1 ${item.country.currencyCode} = ${formatExchangeRate(fxRate, item.country.currencyCode === 'KRW' ? 4 : 2)} ${baseCurrency} (${lang === 'ko' ? '전일 종가' : 'Prev Close'}: ${formatExchangeRate(prevFxRate, item.country.currencyCode === 'KRW' ? 4 : 2)})`
                              : `1 ${item.country.currencyCode} = ${formatExchangeRate(fxRate, item.country.currencyCode === 'KRW' ? 4 : 2)} ${baseCurrency}`
                          }
                        >
                          <div className="flex items-center justify-end gap-1 sm:gap-1.5">
                            <span className={`font-semibold text-xs sm:text-sm ${getFxRateColorClass(fxChangePct)}`}>
                              {formatExchangeRate(fxRate, item.country.currencyCode === 'KRW' ? 4 : 2)}
                            </span>
                            {fxChangePct !== null && (
                              <span
                                className={`text-[10px] font-mono font-bold px-1 sm:px-1.5 py-0.5 rounded whitespace-nowrap ${getFxBadgeColorClass(
                                  fxChangePct
                                )}`}
                              >
                                {formatFxChangeBadgeText(fxChangePct)}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Central Bank Policy Rate (Placed right next to FX Rate) */}
                        <td
                          className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[68px] sm:min-w-[85px]"
                          title={item.centralBankName ?? undefined}
                        >
                          {item.interestRatePct !== null && item.interestRatePct !== undefined ? (
                            <span className="font-mono font-bold text-slate-200 text-xs sm:text-sm">
                              {item.interestRatePct.toFixed(2)}%
                            </span>
                          ) : (
                            <span className="text-slate-600 font-mono text-xs">-</span>
                          )}
                        </td>

                        {/* Stock Market Mini Chart */}
                        <td className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right min-w-[128px] sm:min-w-[160px]">
                          {(() => {
                            const stockData = getStockPriceData(item.country.id)
                            if (!stockData) {
                              return <span className="text-slate-600 font-mono text-xs">-</span>
                            }
                            if (!stockData.isSupported) {
                              return (
                                <span className="text-[10px] text-slate-500 font-mono">
                                  {lang === 'ko'
                                    ? '제재/제한'
                                    : lang === 'ja'
                                      ? '制限'
                                      : lang === 'es'
                                        ? 'Restringido'
                                        : lang === 'zh'
                                          ? '受限'
                                          : 'Restricted'}
                                </span>
                              )
                            }
                            return (
                              <div
                                className="flex items-center justify-end gap-1 sm:gap-2"
                                title={`${lang === 'ko' ? stockData.nameKo : stockData.nameEn}: ${stockData.currentPrice.toLocaleString()} (${stockData.changePct >= 0 ? '+' : ''}${stockData.changePct}%)`}
                              >
                                <span className="text-xs font-mono font-semibold text-slate-200 whitespace-nowrap">
                                  {stockData.currentPrice.toLocaleString()}
                                </span>
                                {stockData.points.length > 0 && (
                                  <StockSparkline
                                    points={stockData.points}
                                    isPositive={stockData.changePct >= 0}
                                    width={36}
                                    height={14}
                                  />
                                )}
                                <span
                                  className={`text-[10px] font-mono font-bold px-1 sm:px-1.5 py-0.5 rounded whitespace-nowrap ${stockData.changePct >= 0
                                    ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                                    : 'text-rose-400 bg-rose-500/10 border border-rose-500/20'
                                    }`}
                                >
                                  {stockData.changePct >= 0 ? '+' : ''}{stockData.changePct}%
                                </span>
                              </div>
                            )
                          })()}
                        </td>

                        {/* Fuel Price */}
                        <td
                          className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[88px] sm:min-w-[110px]"
                          title={item.fuelPriceUsd !== null && item.fuelPriceUsd !== undefined ? `RON 95: $${item.fuelPriceUsd.toFixed(2)}/L` : undefined}
                        >
                          {item.fuelPriceUsd !== null && item.fuelPriceUsd !== undefined ? (
                            <div className="flex items-center gap-1 sm:gap-1.5 justify-end">
                              <span
                                className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: getFuelPriceColor(item.fuelPriceUsd) }}
                              />
                              <span className="font-mono font-bold text-slate-200 text-xs sm:text-sm">
                                {formatFuelPrice(item.fuelPriceUsd, baseCurrency, usdToBase, lang)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-600 font-mono text-xs">-</span>
                          )}
                        </td>

                        {/* Big Mac Index */}
                        <td
                          className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[96px] sm:min-w-[125px]"
                          title={
                            item.bigMacPriceUsd !== null && item.bigMacPriceUsd !== undefined
                              ? `$${item.bigMacPriceUsd.toFixed(2)} (${item.bigMacValuationPct && item.bigMacValuationPct > 0 ? '+' : ''}${item.bigMacValuationPct?.toFixed(1) ?? 0}% vs USD)`
                              : undefined
                          }
                        >
                          {item.bigMacPriceUsd !== null && item.bigMacPriceUsd !== undefined ? (
                            <div className="flex items-center gap-1 sm:gap-1.5 justify-end">
                              <span
                                className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: getBigMacColor(item.bigMacValuationPct) }}
                              />
                              <span className="font-mono font-bold text-slate-200 text-xs sm:text-sm">
                                {formatBigMacPrice(item.bigMacPriceUsd, baseCurrency, usdToBase, lang)}
                              </span>
                              {item.bigMacValuationPct !== null && item.bigMacValuationPct !== undefined && (
                                <span
                                  className={`text-[10px] font-mono font-medium hidden sm:inline ${
                                    item.bigMacValuationPct < -15
                                      ? 'text-emerald-400'
                                      : item.bigMacValuationPct > 15
                                      ? 'text-rose-400'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {item.bigMacValuationPct > 0 ? `+${item.bigMacValuationPct.toFixed(0)}%` : `${item.bigMacValuationPct.toFixed(0)}%`}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-600 font-mono text-xs">-</span>
                          )}
                        </td>
                      </>
                    )}

                    {/* --- Macroeconomic Columns --- */}
                    {showMacro && (
                      <>
                        {/* Total GDP */}
                        <td
                          className="py-2.5 sm:py-3 px-1.5 sm:px-3 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[92px] sm:min-w-[120px]"
                          title={`$${(item.totalGdpUsd / 1e12).toFixed(2)}T USD`}
                        >
                          <span className="font-bold text-white font-mono text-xs sm:text-sm">
                            {formatGdpCompact(item.totalGdpUsd, baseCurrency, usdToBase, lang)}
                          </span>
                        </td>

                        {/* GDP Per Capita */}
                        <td
                          className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[92px] sm:min-w-[120px]"
                          title={`$${Math.round(item.gdpPerCapitaUsd).toLocaleString()} USD`}
                        >
                          <span className="font-bold text-white font-mono text-xs sm:text-sm">
                            {formatPerCapita(item.gdpPerCapitaUsd, baseCurrency, usdToBase, lang)}
                          </span>
                        </td>

                        {/* Growth Rate */}
                        <td className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[70px] sm:min-w-[95px]">
                          {item.growthRatePct !== null ? (
                            <span
                              className={`font-mono font-semibold text-xs sm:text-sm ${item.growthRatePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                            >
                              {item.growthRatePct > 0 ? `+${item.growthRatePct.toFixed(1)}%` : `${item.growthRatePct.toFixed(1)}%`}
                            </span>
                          ) : (
                            <span className="text-slate-600 font-mono">-</span>
                          )}
                        </td>

                        {/* Inflation Rate */}
                        <td className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[72px] sm:min-w-[100px]">
                          {item.inflationRatePct !== null ? (
                            <span
                              className={`font-mono font-semibold text-xs sm:text-sm ${
                                item.inflationRatePct <= 2.5
                                  ? 'text-emerald-400'
                                  : item.inflationRatePct <= 4.5
                                    ? 'text-slate-300'
                                    : 'text-rose-400'
                              }`}
                              title={`${t.modalInflationTitle}: ${item.inflationRatePct.toFixed(1)}%`}
                            >
                              {item.inflationRatePct.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-slate-600 font-mono">-</span>
                          )}
                        </td>

                        {/* Debt Ratio */}
                        <td className="py-2.5 sm:py-3 px-1.5 sm:px-2.5 border-b border-slate-800/60 text-right whitespace-nowrap min-w-[72px] sm:min-w-[100px]">
                          {item.debtRatioPct !== null ? (
                            <span
                              className={`font-mono font-semibold text-xs sm:text-sm ${
                                item.debtRatioPct < 60
                                  ? 'text-emerald-400'
                                  : item.debtRatioPct < 90
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                              }`}
                              title={`${t.modalDebtTitle}: ${item.debtRatioPct.toFixed(1)}%`}
                            >
                              {item.debtRatioPct.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-slate-600 font-mono">-</span>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                )
              }))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
