/**
 * Geonomics Stock Proxy (Cloudflare Worker)
 *
 * GET /?symbols=%5EKS11,%5EGSPC,...
 * Returns near-real-time quotes from Yahoo Finance chart endpoint with CORS headers.
 * Responses are edge-cached for CACHE_SECONDS to stay within free-tier limits.
 */

const CACHE_SECONDS = 60
const NEWS_CACHE_SECONDS = 120
const BREAKING_NEWS_MAX_AGE_MS = 48 * 60 * 60 * 1000 // Only the last 48 hours count as breaking news
const MAX_SYMBOLS = 120
// History fans out one upstream fetch per symbol; keep it well under the
// Workers free-plan subrequest limit (50 per request).
const MAX_HISTORY_SYMBOLS = 40
const HISTORY_CACHE_SECONDS = 3600
const HISTORY_RANGES = { '1mo': '1d', '3mo': '1d' }
const CONCURRENCY = 12
const SYMBOL_PATTERN = /^[A-Za-z0-9^.=\-]{1,20}$/

const GOOGLE_NEWS_FEEDS = {
  ko: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ko&gl=KR&ceid=KR:ko',
  en: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
  ja: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ja&gl=JP&ceid=JP:ja',
  zh: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=zh-CN&gl=CN&ceid=CN:zh-Hans',
  es: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=es-419&gl=MX&ceid=MX:es-419',
  hi: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=hi&gl=IN&ceid=IN:hi',
}

const GLOBAL_WIRE_FEEDS = [
  'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
  'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114',
  'https://finance.yahoo.com/news/rssindex',
]

function decodeRssText(str) {
  return (str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseRssItems(xml) {
  const rawItems = (xml || '').split('<item>').slice(1)
  const items = []
  for (const raw of rawItems) {
    const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/)
    const linkMatch = raw.match(/<link>([\s\S]*?)<\/link>/)
    const pubMatch = raw.match(/<pubDate>([\s\S]*?)<\/pubDate>/)
    const sourceMatch = raw.match(/<source[^>]*>([\s\S]*?)<\/source>/)

    let title = titleMatch ? decodeRssText(titleMatch[1]) : ''
    const url = linkMatch ? decodeRssText(linkMatch[1]) : ''
    const pubDate = pubMatch ? decodeRssText(pubMatch[1]) : ''
    let source = sourceMatch ? decodeRssText(sourceMatch[1]) : ''

    if (!title || !url) continue
    if (!source && title.includes(' - ')) {
      const idx = title.lastIndexOf(' - ')
      if (idx > 12) {
        source = title.slice(idx + 3).trim()
        title = title.slice(0, idx).trim()
      }
    }
    if (!source) {
      try {
        source = new URL(url).hostname.replace(/^www\./, '')
      } catch {
        source = 'Global Wire'
      }
    }

    const parsedDate = pubDate ? new Date(pubDate) : null
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) continue
    const publishedAt = parsedDate.toISOString()

    items.push({ title, url, source, publishedAt })
  }
  return items
}

async function fetchBreakingNewsPool(lang) {
  const feedUrls = [...GLOBAL_WIRE_FEEDS]
  const regionalFeed = GOOGLE_NEWS_FEEDS[lang]
  if (regionalFeed && !feedUrls.includes(regionalFeed)) {
    feedUrls.unshift(regionalFeed)
  }

  const results = await Promise.all(
    feedUrls.map(async (feedUrl) => {
      try {
        const res = await fetch(feedUrl, {
          signal: AbortSignal.timeout(3500),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GeonomicsProxy/1.0)' },
        })
        if (!res.ok) return []
        const xml = await res.text()
        return parseRssItems(xml)
      } catch {
        return []
      }
    })
  )

  const now = Date.now()
  const merged = results.flat().filter((item) => {
    const publishedTs = new Date(item.publishedAt).getTime()
    return Number.isFinite(publishedTs) && now - publishedTs <= BREAKING_NEWS_MAX_AGE_MS
  })
  merged.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())

  const seen = new Set()
  const deduped = []
  for (const item of merged) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9가-힣ぁ-んァ-ヶ一-龥]/g, '').slice(0, 40)
    if (!key || seen.has(key)) continue
    seen.add(key)
    deduped.push(item)
    if (deduped.length >= 120) break
  }
  return deduped
}

function getAllowedOrigin(request, env) {
  const origin = request.headers.get('Origin') || ''
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (allowed.length === 0) return '*'
  if (allowed.includes(origin)) return origin
  if (/^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) return origin
  return null
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  }
}

async function fetchQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GeonomicsProxy/1.0)' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const data = await res.json()
    const meta = data?.chart?.result?.[0]?.meta
    if (!meta || typeof meta.regularMarketPrice !== 'number') return null

    const price = meta.regularMarketPrice
    const prevClose = typeof meta.chartPreviousClose === 'number' ? meta.chartPreviousClose : null
    const changePct = prevClose && prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : null

    const now = Math.floor(Date.now() / 1000)
    const regular = meta.currentTradingPeriod?.regular
    const isOpen = regular ? now >= regular.start && now <= regular.end : false

    const decimals = price < 1 ? 6 : price < 10 ? 4 : 2
    const dayHigh = typeof meta.regularMarketDayHigh === 'number' && meta.regularMarketDayHigh > 0 ? meta.regularMarketDayHigh : null
    const dayLow = typeof meta.regularMarketDayLow === 'number' && meta.regularMarketDayLow > 0 ? meta.regularMarketDayLow : null
    const volume = typeof meta.regularMarketVolume === 'number' && meta.regularMarketVolume > 0 ? meta.regularMarketVolume : null
    return {
      price: typeof price === 'number' ? Number(price.toFixed(decimals)) : price,
      prevClose,
      changePct,
      // Day range only when both sides are sane; volume is today's cumulative.
      dayHigh: dayHigh != null && dayLow != null && dayHigh >= dayLow ? dayHigh : null,
      dayLow: dayHigh != null && dayLow != null && dayHigh >= dayLow ? dayLow : null,
      volume,
      time: meta.regularMarketTime || null,
      gmtoffset: typeof meta.gmtoffset === 'number' ? meta.gmtoffset : 0,
      currency: meta.currency || null,
      isOpen,
    }
  } catch {
    return null
  }
}

async function fetchHistory(symbol, range) {
  const interval = HISTORY_RANGES[range]
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GeonomicsProxy/1.0)' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const data = await res.json()
    const result = data?.chart?.result?.[0]
    const quote = result?.indicators?.quote?.[0]
    const closesRaw = Array.isArray(quote?.close) ? quote.close : []
    const volumesRaw = Array.isArray(quote?.volume) ? quote.volume : []
    const closes = []
    const volumes = []
    closesRaw.forEach((close, i) => {
      // Holiday / unsettled bars come back as null; keep only real points.
      if (typeof close === 'number' && Number.isFinite(close) && close > 0) {
        closes.push(close)
        const volume = volumesRaw[i]
        volumes.push(typeof volume === 'number' && Number.isFinite(volume) && volume > 0 ? volume : null)
      }
    })
    if (closes.length < 2) return null
    return { closes, volumes, currency: result?.meta?.currency || null }
  } catch {
    return null
  }
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++
      results[i] = await fn(items[i])
    }
  })
  await Promise.all(workers)
  return results
}

const BOT_UA_PATTERN = /bot|crawler|spider|headless|curl|wget|python-requests|slurp|lighthouse|pagespeed/i

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

let visitorTablesInitialized = false

async function handleVisitorCount(request, env, mode) {
  const db = env.VISITOR_DB
  if (!db) {
    return { configured: false, today: null, total: null }
  }

  if (!visitorTablesInitialized) {
    await db.batch([
      db.prepare(
        'CREATE TABLE IF NOT EXISTS daily_stats (date TEXT PRIMARY KEY, unique_visitors INTEGER NOT NULL DEFAULT 0, page_views INTEGER NOT NULL DEFAULT 0)'
      ),
      db.prepare(
        'CREATE TABLE IF NOT EXISTS daily_uniques (date TEXT NOT NULL, visitor_hash TEXT NOT NULL, PRIMARY KEY (date, visitor_hash))'
      ),
    ])
    visitorTablesInitialized = true
  }

  // Use UTC+9 (KST) or UTC date cleanly; UTC YYYY-MM-DD keeps global stats consistent
  const today = new Date().toISOString().slice(0, 10)
  const ua = request.headers.get('User-Agent') || ''
  const isBot = !ua || BOT_UA_PATTERN.test(ua)

  if (mode !== 'read' && !isBot) {
    const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0'
    const visitorHash = await sha256Hex(`${ip}|${ua}|${today}`)
    const insertUnique = await db
      .prepare('INSERT OR IGNORE INTO daily_uniques (date, visitor_hash) VALUES (?, ?)')
      .bind(today, visitorHash)
      .run()
    const isNewUnique = (insertUnique?.meta?.changes || 0) > 0 ? 1 : 0

    await db
      .prepare(
        'INSERT INTO daily_stats (date, unique_visitors, page_views) VALUES (?, ?, 1) ON CONFLICT(date) DO UPDATE SET unique_visitors = unique_visitors + ?, page_views = page_views + 1'
      )
      .bind(today, isNewUnique, isNewUnique)
      .run()
  }

  const [todayRow, totalRow] = await Promise.all([
    db.prepare('SELECT unique_visitors FROM daily_stats WHERE date = ?').bind(today).first(),
    db.prepare('SELECT COALESCE(SUM(unique_visitors), 0) AS total FROM daily_stats').first(),
  ])

  return {
    configured: true,
    date: today,
    today: Number(todayRow?.unique_visitors ?? 0),
    total: Number(totalRow?.total ?? 0),
  }
}

// --- Google login + favorite countries sync (?auth=sync / ?auth=delete) ---
// Config-gated: requires GOOGLE_CLIENT_ID var and the VISITOR_DB D1 binding.
// The browser sends a Google ID token; the Worker verifies it with Google
// before reading or writing that user's rows.

let authTablesInitialized = false

async function ensureAuthTables(db) {
  if (authTablesInitialized) return
  await db.batch([
    db.prepare(
      'CREATE TABLE IF NOT EXISTS users (google_sub TEXT PRIMARY KEY, email TEXT, name TEXT, picture TEXT, lang TEXT, created_at TEXT, updated_at TEXT)'
    ),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS user_favorites (google_sub TEXT, country_id TEXT, created_at TEXT, position INTEGER, PRIMARY KEY (google_sub, country_id))'
    ),
  ])
  // Migrate tables created before the position column existed.
  try {
    await db.prepare('ALTER TABLE user_favorites ADD COLUMN position INTEGER').run()
  } catch {
    // Column already exists — nothing to migrate.
  }
  authTablesInitialized = true
}

async function verifyGoogleIdToken(idToken, env) {
  if (!idToken || typeof idToken !== 'string') return null
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    )
    if (!res.ok) return null
    const info = await res.json()
    if (info.aud !== env.GOOGLE_CLIENT_ID) return null
    if (info.iss !== 'https://accounts.google.com' && info.iss !== 'accounts.google.com') return null
    if (!info.sub || !info.email) return null
    if (info.email_verified !== true && info.email_verified !== 'true') return null
    const exp = Number(info.exp)
    if (!exp || exp * 1000 <= Date.now()) return null
    return {
      sub: info.sub,
      email: info.email,
      name: info.name || null,
      picture: info.picture || null,
    }
  } catch {
    return null
  }
}

function sanitizeFavoriteIds(value) {
  if (!Array.isArray(value)) return []
  const ids = []
  for (const item of value) {
    if (typeof item === 'string' && /^[A-Z]{3}$/.test(item) && !ids.includes(item)) {
      ids.push(item)
      if (ids.length >= 128) break
    }
  }
  return ids
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders(origin),
    },
  })
}

async function handleAuth(request, env, origin, action) {
  if (!env.GOOGLE_CLIENT_ID || !env.VISITOR_DB) {
    return jsonResponse({ configured: false }, 501, origin)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ configured: true, error: 'invalid json' }, 400, origin)
  }

  const user = await verifyGoogleIdToken(body?.idToken, env)
  if (!user) {
    return jsonResponse({ configured: true, error: 'invalid token' }, 401, origin)
  }

  const db = env.VISITOR_DB
  await ensureAuthTables(db)
  const now = new Date().toISOString()

  if (action === 'delete') {
    await db.batch([
      db.prepare('DELETE FROM user_favorites WHERE google_sub = ?').bind(user.sub),
      db.prepare('DELETE FROM users WHERE google_sub = ?').bind(user.sub),
    ])
    return jsonResponse({ configured: true, deleted: true }, 200, origin)
  }

  // action === 'sync'
  const lang = typeof body.lang === 'string' ? body.lang.slice(0, 8) : null
  await db
    .prepare(
      `INSERT INTO users (google_sub, email, name, picture, lang, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(google_sub) DO UPDATE SET
         email = excluded.email, name = excluded.name, picture = excluded.picture,
         lang = COALESCE(excluded.lang, users.lang), updated_at = excluded.updated_at`
    )
    .bind(user.sub, user.email, user.name, user.picture, lang, now, now)
    .run()

  const sentIds = sanitizeFavoriteIds(body.favorites)
  if (body.replace === true) {
    // Store the sent order as position so the user's ordering survives sync.
    const statements = [
      db.prepare('DELETE FROM user_favorites WHERE google_sub = ?').bind(user.sub),
      ...sentIds.map((id, index) =>
        db
          .prepare(
            'INSERT OR IGNORE INTO user_favorites (google_sub, country_id, created_at, position) VALUES (?, ?, ?, ?)'
          )
          .bind(user.sub, id, now, index)
      ),
    ]
    await db.batch(statements)
  } else if (sentIds.length > 0) {
    // Union: existing rows keep their position; new ones append after max.
    const maxRow = await db
      .prepare('SELECT COALESCE(MAX(position), -1) AS max_position FROM user_favorites WHERE google_sub = ?')
      .bind(user.sub)
      .first()
    let nextPosition = Number(maxRow?.max_position ?? -1) + 1
    await db.batch(
      sentIds.map((id) =>
        db
          .prepare(
            'INSERT OR IGNORE INTO user_favorites (google_sub, country_id, created_at, position) VALUES (?, ?, ?, ?)'
          )
          .bind(user.sub, id, now, nextPosition++)
      )
    )
  }

  const rows = await db
    .prepare(
      'SELECT country_id FROM user_favorites WHERE google_sub = ? ORDER BY COALESCE(position, 999999), created_at, country_id'
    )
    .bind(user.sub)
    .all()
  const favorites = (rows?.results || []).map((row) => row.country_id)

  return jsonResponse(
    {
      configured: true,
      user: { email: user.email, name: user.name, picture: user.picture },
      favorites,
    },
    200,
    origin
  )
}

export default {
  async fetch(request, env, ctx) {
    const origin = getAllowedOrigin(request, env)
    if (!origin) return new Response('Forbidden', { status: 403 })

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) })
    }

    const url = new URL(request.url)

    // Google login + favorites sync endpoints: POST ?auth=sync / ?auth=delete
    const authAction = url.searchParams.get('auth')
    if (authAction === 'sync' || authAction === 'delete') {
      if (request.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405, headers: corsHeaders(origin) })
      }
      try {
        return await handleAuth(request, env, origin, authAction)
      } catch {
        return jsonResponse({ configured: true, error: 'auth failed' }, 500, origin)
      }
    }

    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders(origin) })
    }

    // Visitor Counter endpoint: ?visit=1 (increment + read) or ?visit=read (read-only)
    const visitParam = url.searchParams.get('visit')
    if (visitParam === '1' || visitParam === 'read') {
      try {
        const stats = await handleVisitorCount(request, env, visitParam === 'read' ? 'read' : 'hit')
        return new Response(JSON.stringify(stats), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            ...corsHeaders(origin),
          },
        })
      } catch {
        return new Response(JSON.stringify({ configured: false, today: null, total: null }), {
          status: 500,
          headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
        })
      }
    }

    // Breaking Economic News RSS Aggregator endpoint: ?news=breaking&lang=ko
    if (url.searchParams.get('news') === 'breaking') {
      const langParam = (url.searchParams.get('lang') || 'en').toLowerCase().slice(0, 2)
      const lang = GOOGLE_NEWS_FEEDS[langParam] ? langParam : 'en'
      const newsCacheKey = new Request(`${url.origin}/?news=breaking&lang=${lang}`)
      const cache = caches.default
      const cachedNews = await cache.match(newsCacheKey)
      if (cachedNews) {
        const hit = new Response(cachedNews.body, cachedNews)
        Object.entries(corsHeaders(origin)).forEach(([k, v]) => hit.headers.set(k, v))
        return hit
      }

      const items = await fetchBreakingNewsPool(lang)
      const newsResponse = new Response(
        JSON.stringify({ fetchedAt: Math.floor(Date.now() / 1000), lang, items }),
        {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': `public, max-age=${NEWS_CACHE_SECONDS}`,
          },
        }
      )
      if (items.length > 0) {
        ctx.waitUntil(cache.put(newsCacheKey, newsResponse.clone()))
      }
      Object.entries(corsHeaders(origin)).forEach(([k, v]) => newsResponse.headers.set(k, v))
      return newsResponse
    }

    // IMF World Economic Outlook (WEO) DataMapper proxy endpoint: ?imf=weo or /imf-weo
    if (url.searchParams.get('imf') === 'weo' || url.pathname.endsWith('/imf-weo')) {
      const imfCacheKey = new Request(`${url.origin}/?imf=weo`)
      const cache = caches.default
      const cachedImf = await cache.match(imfCacheKey)
      if (cachedImf) {
        const hit = new Response(cachedImf.body, cachedImf)
        Object.entries(corsHeaders(origin)).forEach(([k, v]) => hit.headers.set(k, v))
        return hit
      }

      const imfUrl =
        'https://www.imf.org/external/datamapper/api/v1/NGDPD/NGDPDPC/NGDP_RPCH/GGXWDG_NGDP/PCPIPCH'
      try {
        const imfRes = await fetch(imfUrl, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0 (compatible; GeonomicsProxy/1.0)',
          },
        })
        if (imfRes.ok) {
          const imfText = await imfRes.text()
          const cacheable = new Response(imfText, {
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'public, max-age=86400',
            },
          })
          ctx.waitUntil(cache.put(imfCacheKey, cacheable.clone()))
          Object.entries(corsHeaders(origin)).forEach(([k, v]) => cacheable.headers.set(k, v))
          return cacheable
        }
      } catch {
        // Fall through on error
      }
      return new Response(JSON.stringify({ error: 'IMF WEO upstream unavailable' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
      })
    }

    // Optional live Economic Calendar proxy endpoint: ?calendar=US&from=...&to=...
    const calendarCountries = url.searchParams.get('calendar')
    if (calendarCountries && /^[A-Z,]{2,30}$/.test(calendarCountries)) {
      const fromIso = url.searchParams.get('from') || ''
      const toIso = url.searchParams.get('to') || ''
      const tvUrl = `https://economic-calendar.tradingview.com/events?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}&countries=${encodeURIComponent(calendarCountries)}`
      try {
        const tvRes = await fetch(tvUrl, {
          headers: {
            Origin: 'https://www.tradingview.com',
            Referer: 'https://www.tradingview.com/',
            'User-Agent': 'Mozilla/5.0 (compatible; GeonomicsProxy/1.0)',
          },
        })
        if (tvRes.ok) {
          const tvData = await tvRes.text()
          return new Response(tvData, {
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'public, max-age=120',
              ...corsHeaders(origin),
            },
          })
        }
      } catch {
        // Fall through on error
      }
      return new Response(JSON.stringify({ result: [] }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
      })
    }
    // Daily close history for sparklines: ?history=GC=F,CL=F&range=1mo
    const historyParam = url.searchParams.get('history')
    if (historyParam != null) {
      const range = url.searchParams.get('range') || '1mo'
      const historySymbols = [...new Set(historyParam.split(',').map((s) => s.trim()).filter(Boolean))]
      if (
        !Object.hasOwn(HISTORY_RANGES, range) ||
        historySymbols.length === 0 ||
        historySymbols.length > MAX_HISTORY_SYMBOLS ||
        !historySymbols.every((s) => SYMBOL_PATTERN.test(s))
      ) {
        return new Response(JSON.stringify({ error: 'invalid history request' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
        })
      }

      const historyCacheKey = new Request(
        `${url.origin}/?history=${encodeURIComponent([...historySymbols].sort().join(','))}&range=${range}`
      )
      const historyCache = caches.default
      const cachedHistory = await historyCache.match(historyCacheKey)
      if (cachedHistory) {
        const hit = new Response(cachedHistory.body, cachedHistory)
        Object.entries(corsHeaders(origin)).forEach(([k, v]) => hit.headers.set(k, v))
        return hit
      }

      const histories = await mapWithConcurrency(historySymbols, CONCURRENCY, (s) => fetchHistory(s, range))
      const historyBody = { fetchedAt: Math.floor(Date.now() / 1000), range, history: {} }
      historySymbols.forEach((s, i) => {
        if (histories[i]) historyBody.history[s] = histories[i]
      })

      // Never cache an empty result: a transient upstream failure would
      // otherwise pin empty sparklines for the full history TTL.
      const hasHistory = Object.keys(historyBody.history).length > 0
      const historyResponse = new Response(JSON.stringify(historyBody), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': hasHistory ? `public, max-age=${HISTORY_CACHE_SECONDS}` : 'no-store',
        },
      })
      if (hasHistory) ctx.waitUntil(historyCache.put(historyCacheKey, historyResponse.clone()))

      Object.entries(corsHeaders(origin)).forEach(([k, v]) => historyResponse.headers.set(k, v))
      return historyResponse
    }

    const symbols = [...new Set((url.searchParams.get('symbols') || '').split(',').map((s) => s.trim()).filter(Boolean))]
    if (symbols.length === 0 || symbols.length > MAX_SYMBOLS || !symbols.every((s) => SYMBOL_PATTERN.test(s))) {
      return new Response(JSON.stringify({ error: 'invalid symbols' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
      })
    }

    // Cache key is origin-independent so every visitor shares one upstream fetch per minute
    const cacheKey = new Request(`${url.origin}/?symbols=${encodeURIComponent([...symbols].sort().join(','))}`)
    const cache = caches.default
    const cached = await cache.match(cacheKey)
    if (cached) {
      const hit = new Response(cached.body, cached)
      Object.entries(corsHeaders(origin)).forEach(([k, v]) => hit.headers.set(k, v))
      return hit
    }

    const quotes = await mapWithConcurrency(symbols, CONCURRENCY, fetchQuote)
    const body = { fetchedAt: Math.floor(Date.now() / 1000), quotes: {} }
    symbols.forEach((s, i) => {
      if (quotes[i]) body.quotes[s] = quotes[i]
    })

    const response = new Response(JSON.stringify(body), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
      },
    })
    ctx.waitUntil(cache.put(cacheKey, response.clone()))

    Object.entries(corsHeaders(origin)).forEach(([k, v]) => response.headers.set(k, v))
    return response
  },
}
