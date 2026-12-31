import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Newspaper, RefreshCw, Star, X } from 'lucide-react'
import type { BaseCurrency, CountryNewsArticle, ExchangeRates, Language } from '../types/economics'
import { fetchBreakingNewsByAsset } from '../services/newsApi'
import {
  ASSET_BENCHMARKS,
  fetchLiveAssetHistory,
  fetchLiveAssetQuotesDetailed,
  type AssetBenchmark,
  type AssetCategory,
  type AssetHistory,
  type EnergyQuote,
} from '../services/energyApi'
import { AssetIcon } from './AssetIcon'
import { Spinner } from './Spinner'
import { useLockBodyScroll } from '../hooks/useLockBodyScroll'
import { useModalHistory } from '../hooks/useModalHistory'
import { getConversionRate } from '../services/exchangeApi'
import { formatAssetPrice } from '../utils/assetPrice'
import { getCurrencySymbol } from '../utils/formatters'

const FAVORITE_ASSETS_KEY = 'geonomics_favorite_assets'

const CATEGORY_ORDER: AssetCategory[] = ['energy', 'precious', 'industrial', 'agriculture', 'crypto', 'rates']

const CATEGORY_NAMES: Record<AssetCategory, Record<Language, string>> = {
  energy: { ko: '에너지', en: 'Energy', ja: 'エネルギー', es: 'Energía', zh: '能源', hi: 'ऊर्जा' },
  precious: { ko: '귀금속', en: 'Precious Metals', ja: '貴金属', es: 'Metales preciosos', zh: '贵金属', hi: 'कीमती धातुएं' },
  industrial: { ko: '산업금속', en: 'Industrial Metals', ja: '産業金属', es: 'Metales industriales', zh: '工业金属', hi: 'औद्योगिक धातुएं' },
  agriculture: { ko: '농산물', en: 'Agriculture', ja: '農産物', es: 'Agricultura', zh: '农产品', hi: 'कृषि' },
  crypto: { ko: '크립토', en: 'Crypto', ja: '暗号資産', es: 'Cripto', zh: '加密货币', hi: 'क्रिप्टो' },
  rates: { ko: '금리·달러', en: 'Rates & Dollar', ja: '金利・ドル', es: 'Tasas y dólar', zh: '利率与美元', hi: 'दरें और डॉलर' },
}

const TEXT = {
  title: { ko: '원자재·자산', en: 'Commodities & Assets', ja: 'コモディティ・資産', es: 'Materias primas y activos', zh: '大宗商品与资产', hi: 'कमोडिटी और संपत्ति' },
  subtitle: {
    ko: '선물·현물 기준 가격과 전일 대비 등락이에요. 크립토는 24시간 거래라 등락 기준이 다를 수 있어요.',
    en: 'Futures/spot prices with change vs previous close. Crypto trades 24h, so its baseline may differ.',
    ja: '先物・現物の価格と前日比です。暗号資産は24時間取引のため基準が異なる場合があります。',
    es: 'Precios de futuros/spot y cambio frente al cierre anterior. Cripto cotiza 24 h.',
    zh: '期货/现货价格及较前收盘涨跌。加密货币24小时交易，基准可能不同。',
    hi: 'फ्यूचर्स/स्पॉट कीमतें और पिछले बंद से बदलाव। क्रिप्टो 24 घंटे चलता है।',
  },
  topGainer: { ko: '오늘 가장 오른 자산', en: 'Top gainer today', ja: '本日の最大上昇', es: 'Mayor subida hoy', zh: '今日涨幅最大', hi: 'आज सबसे ज़्यादा बढ़ा' },
  topLoser: { ko: '오늘 가장 내린 자산', en: 'Top loser today', ja: '本日の最大下落', es: 'Mayor caída hoy', zh: '今日跌幅最大', hi: 'आज सबसे ज़्यादा गिरा' },
  favorites: { ko: '관심 자산', en: 'Favorites', ja: 'お気に入り', es: 'Favoritos', zh: '关注资产', hi: 'पसंदीदा' },
  open: { ko: '거래 중', en: 'Open', ja: '取引中', es: 'Abierto', zh: '交易中', hi: 'खुला' },
  closed: { ko: '휴장', en: 'Closed', ja: '休場', es: 'Cerrado', zh: '休市', hi: 'बंद' },
  unavailable: { ko: '시세 없음', en: 'No quote', ja: '価格なし', es: 'Sin precio', zh: '无行情', hi: 'कोई भाव नहीं' },
  empty: {
    ko: '시세를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.',
    en: 'Could not load quotes. Please try again shortly.',
    ja: '価格を取得できませんでした。しばらくしてから再試行してください。',
    es: 'No se pudieron cargar los precios. Inténtalo de nuevo en breve.',
    zh: '无法加载行情，请稍后再试。',
    hi: 'भाव लोड नहीं हो सके। कृपया थोड़ी देर बाद फिर प्रयास करें।',
  },
  news: { ko: '관련 뉴스', en: 'Related news', ja: '関連ニュース', es: 'Noticias relacionadas', zh: '相关新闻', hi: 'संबंधित समाचार' },
  newsEmpty: {
    ko: '최근 48시간 안에 이 자산 관련 뉴스가 없어요.',
    en: 'No news for this asset in the last 48 hours.',
    ja: '過去48時間以内にこの資産のニュースはありません。',
    es: 'No hay noticias de este activo en las últimas 48 horas.',
    zh: '过去48小时内没有该资产的新闻。',
    hi: 'पिछले 48 घंटों में इस संपत्ति की कोई खबर नहीं है।',
  },
  close: { ko: '닫기', en: 'Close', ja: '閉じる', es: 'Cerrar', zh: '关闭', hi: 'बंद करें' },
  volume: { ko: '오늘 거래량', en: 'Volume today', ja: '本日の出来高', es: 'Volumen hoy', zh: '今日成交量', hi: 'आज का वॉल्यूम' },
  contracts: { ko: '계약', en: 'contracts', ja: '枚', es: 'contratos', zh: '手', hi: 'कॉन्ट्रैक्ट' },
  refreshFailed: {
    ko: '새로고침에 실패해 이전 시세를 표시하고 있어요.',
    en: 'Refresh failed; showing previous quotes.',
    ja: '更新に失敗したため、前回の価格を表示しています。',
    es: 'La actualización falló; se muestran precios anteriores.',
    zh: '刷新失败，正在显示之前的行情。',
    hi: 'रीफ़्रेश विफल रहा; पिछले भाव दिखाए जा रहे हैं।',
  },
  convertedNote: {
    ko: '가격은 사이트에서 선택한 통화({currency})로 환산해 표시해요.',
    en: 'Prices are converted to the site currency ({currency}).',
    ja: '価格はサイトで選択した通貨（{currency}）に換算して表示しています。',
    es: 'Los precios se convierten a la moneda del sitio ({currency}).',
    zh: '价格已换算为站点所选货币（{currency}）。',
    hi: 'कीमतें साइट की चुनी मुद्रा ({currency}) में बदली गई हैं।',
  },
  refresh: { ko: '새로고침', en: 'Refresh', ja: '更新', es: 'Actualizar', zh: '刷新', hi: 'रीफ़्रेश' },
} satisfies Record<string, Record<Language, string>>

// Word order differs by language: ko/ja/hi put the marker after the
// time, en/es/zh before it.
const AS_OF_FORMATTERS: Record<Language, (time: string) => string> = {
  ko: (time) => `${time} 기준`,
  en: (time) => `as of ${time}`,
  ja: (time) => `${time} 時点`,
  es: (time) => `a las ${time}`,
  zh: (time) => `截至 ${time}`,
  hi: (time) => `${time} तक`,
}

function loadFavoriteAssets(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITE_ASSETS_KEY) || '[]') as unknown
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

const COMPACT_FORMATTER = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

function formatVolume(asset: AssetBenchmark, quote: EnergyQuote, lang: Language, baseCurrency: BaseCurrency, usdToBaseRate: number | null): string | null {
  if (quote.volume == null || quote.volume <= 0) return null
  if (asset.category === 'rates') return null
  // Yahoo reports crypto volume as USD turnover, not coin quantity,
  // so convert it with the price when a valid rate is available.
  if (asset.category === 'crypto') {
    if (baseCurrency !== 'USD' && usdToBaseRate != null && usdToBaseRate > 0) {
      return `${getCurrencySymbol(baseCurrency)}${COMPACT_FORMATTER.format(quote.volume * usdToBaseRate)}`
    }
    return `$${COMPACT_FORMATTER.format(quote.volume)}`
  }
  const compact = COMPACT_FORMATTER.format(quote.volume)
  return `${compact} ${TEXT.contracts[lang]}`
}

const Sparkline: React.FC<{ closes: number[] }> = ({ closes }) => {
  if (closes.length < 2) return null
  const width = 120
  const height = 32
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const span = max - min
  const points = closes
    .map((close, i) => {
      const x = (i / (closes.length - 1)) * width
      const y = span === 0 ? height / 2 : height - 2 - ((close - min) / span) * (height - 4)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const monthChangePct = closes[0] > 0 ? ((closes[closes.length - 1] - closes[0]) / closes[0]) * 100 : 0
  const stroke = monthChangePct >= 0 ? '#34d399' : '#fb7185'
  return (
    <span className="flex items-center gap-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-8" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className={`text-[10px] font-mono font-bold shrink-0 ${monthChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
        1M {monthChangePct >= 0 ? '+' : ''}
        {monthChangePct.toFixed(1)}%
      </span>
    </span>
  )
}

export const CommoditiesView: React.FC<{
  lang: Language
  baseCurrency: BaseCurrency
  exchangeRates: ExchangeRates | null
}> = ({ lang, baseCurrency, exchangeRates }) => {
  const usdToBaseRate = exchangeRates ? getConversionRate(exchangeRates, 'USD', baseCurrency) : null
  const showConverted = baseCurrency !== 'USD' && usdToBaseRate != null && usdToBaseRate > 0
  const formatPrice = (asset: AssetBenchmark, quote: EnergyQuote) =>
    formatAssetPrice(asset, quote, baseCurrency, usdToBaseRate)
  const [quotes, setQuotes] = useState<Record<string, EnergyQuote> | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [favoriteSymbols, setFavoriteSymbols] = useState<string[]>(() => loadFavoriteAssets())
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [history, setHistory] = useState<Record<string, AssetHistory>>({})
  const [newsByAsset, setNewsByAsset] = useState<Map<string, CountryNewsArticle[]>>(new Map())
  const [newsAsset, setNewsAsset] = useState<AssetBenchmark | null>(null)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const isMountedRef = useRef(true)
  const quotesRef = useRef<Record<string, EnergyQuote> | null>(null)
  const loadInFlightRef = useRef(false)

  const closeNewsModal = useCallback(() => setNewsAsset(null), [])
  const { requestClose: requestCloseNewsModal, discardHistoryEntry: discardNewsHistory } = useModalHistory(
    newsAsset !== null,
    closeNewsModal,
    'commodity-news',
  )
  useLockBodyScroll(newsAsset !== null)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      discardNewsHistory()
    }
  }, [discardNewsHistory])

  // 'manual' shows the spinner and failure banner; 'auto' (60s timer)
  // refreshes silently and keeps the previous quotes on failure;
  // 'resume' (tab visible again) goes through the 60s cache so a brief
  // tab switch does not hit the Worker every time.
  const load = useCallback(async (mode: 'initial' | 'manual' | 'auto' | 'resume' = 'initial') => {
    if (loadInFlightRef.current) return
    loadInFlightRef.current = true
    const force = mode === 'manual' || mode === 'auto'
    if (mode === 'manual') {
      setIsRefreshing(true)
      // Retry history too, so a failed first load can recover via refresh.
      fetchLiveAssetHistory(true)
        .then((next) => {
          if (isMountedRef.current && Object.keys(next).length > 0) setHistory(next)
        })
        .catch(() => {})
    }
    try {
      const { quotes: next, fetchedAt, fresh } = await fetchLiveAssetQuotesDetailed(force)
      if (!isMountedRef.current) return
      if (!fresh && quotesRef.current && Object.keys(quotesRef.current).length > 0) {
        // Refresh failed and `next` is the stale cache: keep the
        // previous quotes and last-received time untouched. Only a
        // manual refresh surfaces the failure banner.
        if (mode === 'manual') setRefreshFailed(true)
        return
      }
      setRefreshFailed(false)
      quotesRef.current = next
      setQuotes(next)
      if (Object.keys(next).length > 0 && fetchedAt != null) {
        setLastUpdatedAt(new Date(fetchedAt))
      }
    } finally {
      loadInFlightRef.current = false
      if (isMountedRef.current) setIsRefreshing(false)
    }
  }, [])

  // Auto-refresh quotes every 60 seconds while the tab is visible,
  // matching the ticker/heatmap cadence and the 60s quote cache TTL.
  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden) void load('auto')
    }, 60 * 1000)
    const onVisibilityChange = () => {
      if (!document.hidden) void load('resume')
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [load])

  useEffect(() => {
    void load()
    let active = true
    fetchLiveAssetHistory()
      .then((next) => {
        if (active) setHistory(next)
      })
      .catch(() => {})
    fetchBreakingNewsByAsset(lang)
      .then((next) => {
        if (active) setNewsByAsset(next)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [load, lang])

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITE_ASSETS_KEY, JSON.stringify(favoriteSymbols))
    } catch {
      // Ignore storage errors.
    }
  }, [favoriteSymbols])

  useEffect(() => {
    if (!newsAsset) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestCloseNewsModal()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [newsAsset, requestCloseNewsModal])

  const toggleFavorite = (symbol: string) => {
    setFavoriteSymbols((prev) => (prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]))
  }

  const ranked = useMemo(() => {
    if (!quotes) return []
    return ASSET_BENCHMARKS.filter((a) => quotes[a.symbol]?.changePct != null).sort(
      (a, b) => (quotes[b.symbol].changePct ?? 0) - (quotes[a.symbol].changePct ?? 0),
    )
  }, [quotes])

  const renderCard = (asset: AssetBenchmark) => {
    const quote = quotes?.[asset.symbol]
    const volumeLabel = quote ? formatVolume(asset, quote, lang, baseCurrency, usdToBaseRate) : null
    const changePct = quote?.changePct ?? null
    const isFavorite = favoriteSymbols.includes(asset.symbol)
    return (
      <div
        key={asset.symbol}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2 hover:border-slate-700 transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <AssetIcon code={asset.code} />
            <div className="min-w-0">
              <div className="font-bold text-slate-100 truncate">{asset.names[lang]}</div>
              <div className="text-[11px] font-mono text-slate-500">
                {asset.code} · /{asset.unit}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setNewsAsset(asset)}
              aria-label={`${asset.names[lang]} ${TEXT.news[lang]}`}
              className="relative p-1.5 rounded-lg cursor-pointer text-slate-500 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              <Newspaper className="w-4 h-4" />
              {(newsByAsset.get(asset.code)?.length ?? 0) > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {newsByAsset.get(asset.code)?.length}
                </span>
              )}
            </button>
          <button
            type="button"
            onClick={() => toggleFavorite(asset.symbol)}
            aria-pressed={isFavorite}
            aria-label={`${asset.names[lang]} ${TEXT.favorites[lang]}`}
            className="p-1.5 -m-1 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <Star className={`w-4 h-4 ${isFavorite ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
          </button>
          </div>
        </div>
        {quote ? (
          <>
            <div className="text-xl font-black text-white font-mono">{formatPrice(asset, quote)}</div>
            <div className="flex items-center gap-2">
              {changePct != null && (
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-mono font-bold ${
                    changePct >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {changePct >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {changePct >= 0 ? '+' : ''}
                  {changePct.toFixed(2)}%
                </span>
              )}
              <span className={`text-[11px] ${quote.isOpen ? 'text-emerald-500' : 'text-slate-500'}`}>
                {quote.isOpen ? TEXT.open[lang] : TEXT.closed[lang]}
              </span>
            </div>
            {history[asset.symbol] && <Sparkline closes={history[asset.symbol].closes} />}
            {quote.dayHigh != null && quote.dayLow != null && quote.dayHigh > quote.dayLow && (
              <div>
                <div className="relative h-1 rounded-full bg-slate-800" aria-hidden="true">
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-indigo-400"
                    style={{
                      left: `${Math.min(100, Math.max(0, ((quote.price - quote.dayLow) / (quote.dayHigh - quote.dayLow)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                  <span>L {formatPrice(asset, { ...quote, price: quote.dayLow })}</span>
                  <span>H {formatPrice(asset, { ...quote, price: quote.dayHigh })}</span>
                </div>
              </div>
            )}
            {volumeLabel && (
              <div className="text-[11px] text-slate-500">
                {TEXT.volume[lang]}{' '}
                <span className="font-mono text-slate-300" title={quote.volume?.toLocaleString('en-US')}>
                  {volumeLabel}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="text-sm text-slate-500 py-2">{TEXT.unavailable[lang]}</div>
        )}
      </div>
    )
  }

  const favoriteAssets = ASSET_BENCHMARKS.filter((a) => favoriteSymbols.includes(a.symbol))
  const hasAnyQuote = quotes != null && Object.keys(quotes).length > 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">{TEXT.title[lang]}</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">{TEXT.subtitle[lang]}</p>
          {showConverted && (
            <p className="text-[11px] text-slate-500 mt-1">
              {TEXT.convertedNote[lang].replace('{currency}', baseCurrency)}
            </p>
          )}
          {lastUpdatedAt && (
            <p className="text-[11px] text-slate-500 mt-1 font-mono">
              {AS_OF_FORMATTERS[lang](
                lastUpdatedAt.toLocaleTimeString(
                  { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', es: 'es-ES', zh: 'zh-CN', hi: 'hi-IN' }[lang],
                  { hour: '2-digit', minute: '2-digit', second: '2-digit' },
                ),
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void load('manual')}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          {TEXT.refresh[lang]}
        </button>
      </div>

      {refreshFailed && (
        <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-800 text-amber-300 text-xs">
          {TEXT.refreshFailed[lang]}
        </div>
      )}

      {quotes === null ? (
        <div className="py-24 flex items-center justify-center">
          <Spinner size="lg" />
        </div>
      ) : !hasAnyQuote ? (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 text-sm text-center">
          {TEXT.empty[lang]}
        </div>
      ) : (
        <>
          {ranked.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ...((quotes[ranked[0].symbol].changePct ?? 0) > 0
                  ? [{ label: TEXT.topGainer[lang], asset: ranked[0] }]
                  : []),
                ...((quotes[ranked[ranked.length - 1].symbol].changePct ?? 0) < 0 &&
                ranked[ranked.length - 1] !== ranked[0]
                  ? [{ label: TEXT.topLoser[lang], asset: ranked[ranked.length - 1] }]
                  : []),
              ].map(({ label, asset }) => {
                const changePct = quotes[asset.symbol].changePct ?? 0
                return (
                  <div key={label} className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500 font-semibold">{label}</div>
                      <div className="font-bold text-slate-100 truncate">{asset.names[lang]}</div>
                    </div>
                    <div className={`font-mono font-black ${changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {changePct >= 0 ? '+' : ''}
                      {changePct.toFixed(2)}%
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {favoriteAssets.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-black text-slate-200">{TEXT.favorites[lang]}</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">{favoriteAssets.map(renderCard)}</div>
            </section>
          )}

          {CATEGORY_ORDER.map((category) => (
            <section key={category} className="space-y-3">
              <h3 className="text-sm font-black text-slate-200">{CATEGORY_NAMES[category][lang]}</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {ASSET_BENCHMARKS.filter((a) => a.category === category).map(renderCard)}
              </div>
            </section>
          ))}
        </>
      )}
          {newsAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label={`${newsAsset.names[lang]} ${TEXT.news[lang]}`}
          onClick={requestCloseNewsModal}
        >
          <div
            className="w-full max-w-lg max-h-[80vh] overflow-y-auto overscroll-contain bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AssetIcon code={newsAsset.code} />
                <h3 className="font-black text-white truncate">
                  {newsAsset.names[lang]} · {TEXT.news[lang]}
                </h3>
              </div>
              <button
                type="button"
                onClick={requestCloseNewsModal}
                aria-label={TEXT.close[lang]}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(newsByAsset.get(newsAsset.code)?.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">{TEXT.newsEmpty[lang]}</p>
            ) : (
              <ul className="space-y-3">
                {newsByAsset.get(newsAsset.code)?.map((article) => (
                  <li key={article.id}>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 hover:border-indigo-500/60 transition-colors"
                    >
                      <div className="text-sm font-semibold text-slate-100 leading-snug">{article.title}</div>
                      <div className="text-[11px] text-slate-500 mt-1.5">
                        {article.source} · {new Date(article.publishedAt).toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US')}
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
