import { deflateSync } from 'node:zlib'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const DEV_GOOGLE_NEWS_FEEDS: Record<string, string> = {
  ko: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ko&gl=KR&ceid=KR:ko',
  en: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
  ja: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ja&gl=JP&ceid=JP:ja',
  zh: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=zh-CN&gl=CN&ceid=CN:zh-Hans',
  es: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=es-419&gl=MX&ceid=MX:es-419',
  hi: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=hi&gl=IN&ceid=IN:hi',
}

const DEV_GLOBAL_FEEDS = [
  'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
  'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114',
  'https://finance.yahoo.com/news/rssindex',
]

function decodeRssText(str: string): string {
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

function breakingNewsDevPlugin(): Plugin {
  const cache = new Map<string, { ts: number; payload: string }>()
  return {
    name: 'breaking-news-dev-middleware',
    configureServer(server) {
      server.middlewares.use('/api/breaking-news', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const langParam = (url.searchParams.get('lang') || 'en').toLowerCase().slice(0, 2)
          const lang = DEV_GOOGLE_NEWS_FEEDS[langParam] ? langParam : 'en'
          const cached = cache.get(lang)
          if (cached && Date.now() - cached.ts < 60_000) {
            res.setHeader('Content-Type', 'application/json')
            res.end(cached.payload)
            return
          }

          const feedUrls = [...DEV_GLOBAL_FEEDS]
          if (DEV_GOOGLE_NEWS_FEEDS[lang] && !feedUrls.includes(DEV_GOOGLE_NEWS_FEEDS[lang])) {
            feedUrls.unshift(DEV_GOOGLE_NEWS_FEEDS[lang])
          }

          const results = await Promise.all(
            feedUrls.map(async (feedUrl) => {
              try {
                const r = await fetch(feedUrl, {
                  signal: AbortSignal.timeout(3500),
                  headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GeonomicsDev/1.0)' },
                })
                if (!r.ok) return []
                const xml = await r.text()
                const items: Array<{ title: string; url: string; source: string; publishedAt: string }> = []
                for (const raw of xml.split('<item>').slice(1)) {
                  const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/)
                  const linkMatch = raw.match(/<link>([\s\S]*?)<\/link>/)
                  const pubMatch = raw.match(/<pubDate>([\s\S]*?)<\/pubDate>/)
                  const sourceMatch = raw.match(/<source[^>]*>([\s\S]*?)<\/source>/)
                  let title = titleMatch ? decodeRssText(titleMatch[1]) : ''
                  const link = linkMatch ? decodeRssText(linkMatch[1]) : ''
                  const pubDate = pubMatch ? decodeRssText(pubMatch[1]) : ''
                  let source = sourceMatch ? decodeRssText(sourceMatch[1]) : ''
                  if (!title || !link) continue
                  if (!source && title.includes(' - ')) {
                    const idx = title.lastIndexOf(' - ')
                    if (idx > 12) {
                      source = title.slice(idx + 3).trim()
                      title = title.slice(0, idx).trim()
                    }
                  }
                  if (!source) {
                    try {
                      source = new URL(link).hostname.replace(/^www\./, '')
                    } catch {
                      source = 'Global Wire'
                    }
                  }
                  const d = pubDate ? new Date(pubDate) : null
                  if (!d || Number.isNaN(d.getTime())) continue
                  items.push({
                    title,
                    url: link,
                    source,
                    publishedAt: d.toISOString(),
                  })
                }
                return items
              } catch {
                return []
              }
            })
          )

          const merged = results.flat().sort(
            (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
          )
          const seen = new Set<string>()
          const deduped = []
          for (const item of merged) {
            const key = item.title.toLowerCase().replace(/[^a-z0-9가-힣ぁ-んァ-ヶ一-龥]/g, '').slice(0, 40)
            if (!key || seen.has(key)) continue
            seen.add(key)
            deduped.push(item)
            if (deduped.length >= 120) break
          }

          const payload = JSON.stringify({ fetchedAt: Math.floor(Date.now() / 1000), lang, items: deduped })
          if (deduped.length > 0) cache.set(lang, { ts: Date.now(), payload })
          res.setHeader('Content-Type', 'application/json')
          res.end(payload)
        } catch {
          res.statusCode = 500
          res.end(JSON.stringify({ items: [] }))
        }
      })
    },
  }
}

// App icons are generated at build time (dark background + indigo globe,
// matching the inline SVG favicon in index.html) so no binary assets need
// to live in the repository. Emitted next to manifest.webmanifest.
const ICON_BG: [number, number, number] = [2, 6, 23] // #020617
const ICON_FG: [number, number, number] = [99, 102, 241] // #6366f1

function crc32(buf: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buf) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function renderGlobePng(size: number, globeScale: number): Buffer {
  const SS = 3 // supersampling for smooth edges
  const raw = Buffer.alloc(size * (1 + size * 3))
  const radius = (size / 2) * globeScale
  const stroke = size * 0.045 * globeScale
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 3)
    for (let x = 0; x < size; x++) {
      let coverage = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS - size / 2
          const py = y + (sy + 0.5) / SS - size / 2
          const dist = Math.hypot(px, py)
          const onCircle = Math.abs(dist - radius) <= stroke / 2
          const onEquator = Math.abs(py) <= stroke / 2 && dist <= radius
          // Meridian ellipse: semi-axes radius*0.42 (x) and radius (y)
          const ellipse = Math.hypot(px / 0.42, py)
          const onMeridian = Math.abs(ellipse - radius) <= stroke / 2 && dist <= radius + stroke
          if (onCircle || onEquator || onMeridian) coverage++
        }
      }
      const t = coverage / (SS * SS)
      const i = rowStart + 1 + x * 3
      raw[i] = Math.round(ICON_BG[0] + (ICON_FG[0] - ICON_BG[0]) * t)
      raw[i + 1] = Math.round(ICON_BG[1] + (ICON_FG[1] - ICON_BG[1]) * t)
      raw[i + 2] = Math.round(ICON_BG[2] + (ICON_FG[2] - ICON_BG[2]) * t)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function appIconsPlugin(): Plugin {
  return {
    name: 'app-icons',
    generateBundle() {
      const icons: Array<[string, number, number]> = [
        ['icons/icon-192.png', 192, 0.78],
        ['icons/icon-512.png', 512, 0.78],
        // Maskable icons get cropped, so keep the globe inside the safe zone
        ['icons/icon-maskable-512.png', 512, 0.58],
        ['icons/apple-touch-icon.png', 180, 0.78],
      ]
      for (const [fileName, size, scale] of icons) {
        this.emitFile({ type: 'asset', fileName, source: renderGlobePng(size, scale) })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    breakingNewsDevPlugin(),
    appIconsPlugin(),
  ],
  base: './',
  server: {
    proxy: {
      '/api/imf-weo': {
        target: 'https://www.imf.org',
        changeOrigin: true,
        rewrite: () =>
          '/external/datamapper/api/v1/NGDPD/NGDPDPC/NGDP_RPCH/GGXWDG_NGDP/PCPIPCH',
      },
    },
  },
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
})
