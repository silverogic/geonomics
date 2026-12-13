import React, { useSyncExternalStore } from 'react'
import { Star, X } from 'lucide-react'
import type { CountryMeta, Language } from '../types/economics'
import { translations } from '../i18n/translations'
import { CountryFlag } from './CountryFlag'
import { getCountryName } from '../utils/countryNames'
import { getStockPricesSnapshot, subscribeStockPrices } from '../data/stockPrices'

interface FavoriteStarButtonProps {
  country: CountryMeta
  isFavorite: boolean
  lang: Language
  onToggleFavorite: (country: CountryMeta) => void
  className?: string
  iconClassName?: string
}

export const FavoriteStarButton: React.FC<FavoriteStarButtonProps> = ({
  country,
  isFavorite,
  lang,
  onToggleFavorite,
  className = '',
  iconClassName = 'w-4 h-4',
}) => {
  const t = translations[lang]
  const label = (isFavorite ? t.favoriteRemove : t.favoriteAdd).replace(
    '{country}',
    getCountryName(country, lang)
  )
  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onToggleFavorite(country)
      }}
      className={`inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
        isFavorite ? 'text-amber-400 hover:text-amber-300' : 'text-slate-500 hover:text-amber-300'
      } ${className}`}
    >
      <Star className={iconClassName} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}

interface FavoriteCountriesStripProps {
  favorites: CountryMeta[]
  lang: Language
  onSelectCountry: (country: CountryMeta) => void
  onToggleFavorite: (country: CountryMeta) => void
  authSlot?: React.ReactNode
}

export const FavoriteCountriesStrip: React.FC<FavoriteCountriesStripProps> = ({
  favorites,
  lang,
  onSelectCountry,
  onToggleFavorite,
  authSlot,
}) => {
  const t = translations[lang]
  // Re-render when live quotes merge into the module store, so chip
  // change rates stay in sync with the globe/heatmap without extra fetches.
  const stockPrices = useSyncExternalStore(
    subscribeStockPrices,
    getStockPricesSnapshot,
    getStockPricesSnapshot
  )
  return (
    <section
      aria-label={t.favoritesTitle}
      className="w-full border-b border-slate-800/80 bg-slate-950/60"
    >
      <div className="flex items-center gap-2 px-3 sm:px-5 py-2">
        <div className="flex items-center gap-2 flex-1 min-w-0 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [scrollbar-width:none]">
        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0">
          <Star className="w-3.5 h-3.5 text-amber-400" fill="currentColor" aria-hidden="true" />
          {t.favoritesTitle}
        </span>

        {favorites.length === 0 ? (
          <p className="text-xs text-slate-500 truncate">{t.favoritesEmptyHint}</p>
        ) : (
          favorites.map((country) => {
            const name = getCountryName(country, lang)
            const stock = stockPrices[country.id] || stockPrices[country.id.toUpperCase()]
            const changePct =
              stock?.isSupported && Number.isFinite(stock.changePct) ? stock.changePct : null
            const removeLabel = t.favoriteRemove.replace('{country}', name)
            return (
              <div
                key={country.id}
                className="flex items-center shrink-0 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectCountry(country)}
                  className="flex items-center gap-1.5 pl-2.5 pr-1 py-1.5 rounded-l-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <CountryFlag iso2={country.iso2} className="w-4 h-3 rounded-[2px] shrink-0" alt="" />
                  <span className="text-xs font-bold text-slate-100 whitespace-nowrap">{name}</span>
                  {changePct !== null && (
                    <span
                      className={`text-[11px] font-mono font-bold whitespace-nowrap ${
                        changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {changePct >= 0 ? '+' : ''}
                      {changePct.toFixed(2)}%
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={removeLabel}
                  title={removeLabel}
                  onClick={() => onToggleFavorite(country)}
                  className="p-1.5 mr-0.5 rounded-lg text-slate-500 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )
          })
        )}
        </div>
        {authSlot ? <div className="shrink-0">{authSlot}</div> : null}
      </div>
    </section>
  )
}
