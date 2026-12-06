import type { BaseCurrency, Language } from '../types/economics'

/**
 * Formats large GDP amounts into human-readable compact representations.
 * Supports English (T/B/M) and Korean (조/억/만) based on selected language and currency.
 */
export function formatGdpCompact(
  amountUsd: number,
  baseCurrency: BaseCurrency,
  exchangeRateToBase = 1,
  lang: Language = 'en'
): string {
  if (!amountUsd || isNaN(amountUsd)) return 'N/A'

  const converted = amountUsd * exchangeRateToBase

  // Korean localized format
  if (lang === 'ko' && baseCurrency === 'KRW') {
    const jo = converted / 1_000_000_000_000
    if (jo >= 1) {
      return `${jo.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}조 원`
    }
    const eok = converted / 100_000_000
    if (eok >= 1) {
      return `${eok.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}억 원`
    }
    return `${Math.round(converted).toLocaleString('ko-KR')}원`
  }

  // Japanese localized format
  if (lang === 'ja' && baseCurrency === 'JPY') {
    const cho = converted / 1_000_000_000_000
    if (cho >= 1) {
      return `${cho.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}兆円`
    }
    const oku = converted / 100_000_000
    if (oku >= 1) {
      return `${oku.toLocaleString('ja-JP', { maximumFractionDigits: 0 })}億円`
    }
    return `${Math.round(converted).toLocaleString('ja-JP')}円`
  }

  // Chinese localized format
  if (lang === 'zh' && baseCurrency === 'CNY') {
    const wanyi = converted / 1_000_000_000_000
    if (wanyi >= 1) {
      return `${wanyi.toLocaleString('zh-CN', { maximumFractionDigits: 1 })}万亿元`
    }
    const yi = converted / 100_000_000
    if (yi >= 1) {
      return `${yi.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}亿元`
    }
    return `${Math.round(converted).toLocaleString('zh-CN')}元`
  }

  // Western / English / Spanish format
  const symbol = getCurrencySymbol(baseCurrency)
  if (converted >= 1e12) {
    return `${symbol}${(converted / 1e12).toFixed(2)}T`
  }
  if (converted >= 1e9) {
    return `${symbol}${(converted / 1e9).toFixed(2)}B`
  }
  if (converted >= 1e6) {
    return `${symbol}${(converted / 1e6).toFixed(2)}M`
  }
  return `${symbol}${converted.toLocaleString()}`
}

/**
 * Formats GDP per capita amounts into compact representations.
 */
export function formatPerCapita(
  amountUsd: number,
  baseCurrency: BaseCurrency,
  exchangeRateToBase = 1,
  lang: Language = 'en'
): string {
  if (!amountUsd || isNaN(amountUsd)) return 'N/A'

  const converted = amountUsd * exchangeRateToBase

  if (lang === 'ko' && baseCurrency === 'KRW') {
    const man = converted / 10_000
    if (man >= 1) {
      return `${man.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}만 원`
    }
    return `${Math.round(converted).toLocaleString('ko-KR')}원`
  }

  if (lang === 'ja' && baseCurrency === 'JPY') {
    const man = converted / 10_000
    if (man >= 1) {
      return `${man.toLocaleString('ja-JP', { maximumFractionDigits: 0 })}万円`
    }
    return `${Math.round(converted).toLocaleString('ja-JP')}円`
  }

  if (lang === 'zh' && baseCurrency === 'CNY') {
    const wan = converted / 10_000
    if (wan >= 1) {
      return `${wan.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}万元`
    }
    return `${Math.round(converted).toLocaleString('zh-CN')}元`
  }

  return `${getCurrencySymbol(baseCurrency)}${Math.round(converted).toLocaleString()}`
}

/**
 * Formats exchange rate numbers with appropriate decimal places.
 */
export function formatExchangeRate(rate: number, digits = 2): string {
  if (!rate || isNaN(rate)) return '0.00'
  if (rate < 0.001) {
    return rate.toFixed(4)
  }
  if (rate < 1) {
    return rate.toFixed(3)
  }
  return rate.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/**
 * Returns symbol for currency code.
 */
export function getCurrencySymbol(code: string): string {
  switch (code) {
    case 'KRW':
      return '₩'
    case 'USD':
      return '$'
    case 'EUR':
      return '€'
    case 'JPY':
      return '¥'
    case 'GBP':
      return '£'
    case 'CNY':
      return '¥'
    case 'CHF':
      return 'CHF '
    case 'AUD':
      return 'A$'
    default:
      return code + ' '
  }
}

/**
 * Returns color classes for GDP per capita:
 * Standardized to white (text-white) to match Total GDP and user preference.
 */
export function getPerCapitaColorClass(gdpPerCapitaUsd: number | null | undefined): string {
  if (!gdpPerCapitaUsd || gdpPerCapitaUsd <= 0) return 'text-slate-400'
  return 'text-white'
}

/**
 * Returns text color class for inflation rate:
 * <= 2.5%: Emerald (text-emerald-400) - Stable
 * <= 4.5%: Slate (text-slate-300) - Moderate
 * > 4.5%: Rose (text-rose-400) - Overheated
 */
export function getInflationColorClass(inflationRatePct: number | null | undefined): string {
  if (inflationRatePct === null || inflationRatePct === undefined) return 'text-slate-400'
  if (inflationRatePct <= 2.5) return 'text-emerald-400'
  if (inflationRatePct <= 4.5) return 'text-slate-300'
  return 'text-rose-400'
}

/**
 * Returns hex color code for choropleth map fills (Emerald -> Amber -> Rose).
 */
export function getInflationHexColor(inflationRatePct: number | null | undefined): string {
  if (inflationRatePct === null || inflationRatePct === undefined) return '#334155'
  if (inflationRatePct <= 2.5) return '#10b981' // emerald-500
  if (inflationRatePct <= 4.5) return '#f59e0b' // amber-500 (caution)
  return '#f43f5e'                              // rose-500
}

/**
 * Returns text color class for FX rate based on 24h change percentage (matches 777 Slot Machine):
 * - Rising (> +0.01%): Green (text-emerald-400)
 * - Falling (< -0.01%): Red (text-rose-400)
 * - Minimal change (-0.01% ~ +0.01%) or unavailable: White (text-slate-100)
 */
export function getFxRateColorClass(changePct?: number | null): string {
  if (changePct == null || Math.abs(changePct) <= 0.01) {
    return 'text-slate-100'
  }
  return changePct > 0.01 ? 'text-emerald-400' : 'text-rose-400'
}

/**
 * Returns pill badge classes for 24h FX change percentage (matches 777 Slot Machine).
 */
export function getFxBadgeColorClass(changePct: number): string {
  if (Math.abs(changePct) <= 0.01) {
    return 'text-slate-300 bg-slate-800/50 border border-slate-700/50'
  }
  return changePct > 0.01
    ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
    : 'text-rose-400 bg-rose-500/10 border border-rose-500/20'
}

/**
 * Formats 24h FX change percentage with directional triangle (▲ / ▼) matching the 777 Slot Machine.
 */
export function formatFxChangeBadgeText(changePct: number): string {
  if (changePct > 0.01) return `▲ +${changePct.toFixed(2)}%`
  if (changePct < -0.01) return `▼ ${changePct.toFixed(2)}%`
  return `${changePct > 0 ? '+' : ''}${changePct.toFixed(2)}%`
}

const LOCALIZED_CURRENCY_UNITS: Partial<Record<Language, Record<string, string>>> = {
  ko: {
    USD: '달러',
    KRW: '원',
    JPY: '엔',
    EUR: '유로',
    GBP: '파운드',
    GBX: '펜스',
    CNY: '위안',
    RMB: '위안',
    HKD: '홍콩달러',
    TWD: '대만달러',
    CHF: '프랑',
    CAD: '캐나다달러',
    AUD: '호주달러',
    NZD: '뉴질랜드달러',
    INR: '루피',
    BRL: '헤알',
    SAR: '리얄',
    AED: '디르함',
    QAR: '리얄',
    KWD: '디나르',
    SGD: '싱가포르달러',
    SEK: '크로나',
    DKK: '크로네',
    NOK: '크로네',
    PLN: '즈워티',
    MXN: '페소',
    ZAR: '랜드',
    TRY: '리라',
    IDR: '루피아',
    THB: '바트',
    VND: '동',
    MYR: '링깃',
    PHP: '페소',
    ILS: '셰켈',
    ARS: '페소',
    CLP: '페소',
    COP: '페소',
    PEN: '솔',
    CZK: '코루나',
    HUF: '포린트',
    RON: '레우',
    RUB: '루블',
    UAH: '흐리우냐',
    EGP: '파운드',
    NGN: '나이라',
    PKR: '루피',
    KZT: '텡게',
    BDT: '타카',
  },
  ja: {
    USD: 'ドル',
    KRW: 'ウォン',
    JPY: '円',
    EUR: 'ユーロ',
    GBP: 'ポンド',
    GBX: 'ペンス',
    CNY: '元',
    RMB: '元',
    HKD: '香港ドル',
    TWD: '台湾ドル',
    CHF: 'フラン',
    CAD: 'カナダドル',
    AUD: '豪ドル',
    NZD: 'NZドル',
    INR: 'ルピー',
    BRL: 'レアル',
    SAR: 'リヤル',
    AED: 'ディルハム',
    QAR: 'リヤル',
    KWD: 'ディナール',
    SGD: 'シンガポールドル',
    SEK: 'クローナ',
    DKK: 'クローネ',
    NOK: 'クローネ',
    PLN: 'ズウォティ',
    MXN: 'ペソ',
    ZAR: 'ランド',
    TRY: 'リラ',
    IDR: 'ルピア',
    THB: 'バーツ',
    VND: 'ドン',
    MYR: 'リンギット',
    PHP: 'ペソ',
    ILS: 'シェケル',
    ARS: 'ペソ',
    CLP: 'ペソ',
    COP: 'ペソ',
    PEN: 'ソル',
    CZK: 'コルナ',
    HUF: 'フォリント',
    RUB: 'ルーブル',
  },
  zh: {
    USD: '美元',
    KRW: '韩元',
    JPY: '日元',
    EUR: '欧元',
    GBP: '英镑',
    GBX: '便士',
    CNY: '元',
    RMB: '元',
    HKD: '港元',
    TWD: '新台币',
    CHF: '瑞郎',
    CAD: '加元',
    AUD: '澳元',
    NZD: '纽元',
    INR: '卢比',
    BRL: '雷亚尔',
    SAR: '里亚尔',
    AED: '迪拉姆',
    QAR: '里亚尔',
    KWD: '第纳尔',
    SGD: '新元',
    SEK: '克朗',
    DKK: '克朗',
    NOK: '克朗',
    PLN: '兹罗提',
    MXN: '比索',
    ZAR: '兰特',
    TRY: '里拉',
    IDR: '印尼盾',
    THB: '泰铢',
    VND: '越南盾',
    MYR: '林吉特',
    PHP: '比索',
    ILS: '谢克尔',
    ARS: '比索',
    CLP: '比索',
    COP: '比索',
    PEN: '索尔',
    CZK: '克朗',
    HUF: '福林',
    RUB: '卢布',
  },
}

/**
 * Returns a localized currency unit label for CJK languages (e.g., USD -> "달러"/"ドル"/"美元",
 * JPY -> "엔"/"円"/"日元", KRW -> "원"/"ウォン"/"韩元"), falling back to the ISO code.
 */
export function formatCurrencyUnit(currencyCode: string, lang: Language = 'en'): string {
  const code = (currencyCode || '').trim().toUpperCase()
  if (!code) return ''
  const localized = LOCALIZED_CURRENCY_UNITS[lang]?.[code]
  return localized ?? code
}

/**
 * Formats a stock/index price with a localized currency unit.
 * Attaches localized CJK units directly without a space (e.g., "75,000원", "230.50달러", "3,450엔"),
 * while keeping a space before Latin ISO codes (e.g., "230.50 USD").
 */
export function formatPriceWithCurrency(
  price: number,
  currencyCode: string,
  lang: Language = 'en',
  maxDecimals?: number
): string {
  const code = (currencyCode || '').trim().toUpperCase()
  const decimals =
    maxDecimals !== undefined
      ? maxDecimals
      : code === 'KRW' || code === 'JPY' || code === 'VND' || code === 'IDR'
        ? 0
        : 2
  const formattedNumber = price.toLocaleString(undefined, {
    maximumFractionDigits: decimals,
  })
  if (!code) return formattedNumber

  const unit = formatCurrencyUnit(code, lang)
  const isLocalizedCjkUnit = unit !== code
  return isLocalizedCjkUnit ? `${formattedNumber}${unit}` : `${formattedNumber} ${unit}`
}
