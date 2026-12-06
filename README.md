# Geonomics — Real-Time Global Macroeconomic & Financial Intelligence Dashboard

[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/silverogic/geonomics)

**Languages**: **English** | [한국어 (Korean)](./README.ko.md) | [中文 (Chinese)](./README.zh.md)

**Geonomics** is a serverless, client-side macroeconomic and financial market intelligence platform hosted on GitHub Pages. It synthesizes official **IMF World Economic Outlook (WEO)** and **World Bank** indicators, real-time foreign exchange rates with 7-day trends, global equity market capitalizations, benchmark stock indices, central bank policy rates, energy & bullion benchmarks, retail gasoline prices, and **The Economist Big Mac Index (PPP)** across **125 economies**—with zero backend server overhead.

Geonomics also publishes **free, open static REST API v1 endpoints** updated automatically via daily GitHub Actions pipelines.

---

## Key Features

### 1. Interactive 3D/2D Financial & Economic Globe (`FinancialGlobeView`)
- **Four Core Analytical Modes (`Stocks`, `FX`, `GDP`, `Breaking News`)**:
  - **Stocks Mode (Default)**: 3D leader beacons and live equity index price/performance, expanding on hover to reveal an embedded **30-Day Trend Sparkline**.
  - **FX Mode**: Real-time currency exchange rates against the selected base currency, expanding on hover to reveal a **7-Day FX Trend Sparkline (`7D Trend`)** alongside the national **Central Bank Policy Rate** with institution abbreviation badges (Fed, BOK, ECB, BOJ, PBOC, etc.).
  - **GDP Mode**: 6-tier choropleth terrain elevation with dedicated **Top 5 Amber Tier** (Top 1–2 in rich gold `#fbbf24`, Top 3–5 in pale amber `#fde68a`), multi-year selector, and delayed hover expansion displaying national **Debt-to-GDP Ratio** with a visual status bar.
  - **Breaking News Mode**: Amber-accented globe/map highlighting, **economic & financial news relevance filtering**, compact publisher brand icons (Reuters, Bloomberg, CNBC, FT, WSJ, etc.), real-time multilingual headline translation, and per-country breaking news modal.
- **WebGL2 GPU Acceleration & 3D ↔ 2D Morphing**:
  - **WebGL2 Hardware Acceleration (`globeGpuRenderer.ts`)**: Uses GPU instanced rendering for the sphere, atmospheric halo, graticules, and continent voxel dots when hardware GPU support is available, with automatic zero-interruption fallback to Canvas 2D.
  - **Seamless 3D ↔ 2D Dimension Toggle**: Smoothly unrolls the 3D sphere into a flat 2D tile world map and back.
- **Smooth Interaction & Physics**:
  - **Desktop 3D Zoom Controls**: Floating zoom controls (`75%`–`250%`), mouse wheel/trackpad zoom, and keyboard shortcuts (`+`/`-`/`0`).
  - **Auto-Orbit & Spacebar Toggle**: Continuous smooth rotation with keyboard shortcut (`Space`) to pause/resume.
  - **Region Quick-Jump Presets**: One-click smooth animation to focus on `Asia`, `Europe`, `Americas`, `Oceania`, or `Auto Orbit`.
  - **2D Collision Relaxation & Mobile UX**: Prevents floating country cards from overlapping, with a compact mode combo box and single-row live spotlight strip on mobile.
  - **3D Polar Easter Eggs**: Discoverable 3D Arctic Igloo & trotting Arctic Fox at the North Pole, and 3D Antarctic ice shelf & strolling Penguins at the South Pole.

### 2. Global Economic Map & Macroeconomic Explorer (`GdpWorldMap`)
- **Dual Visualization Modes**:
  - **Squarified Macroeconomic Heatmap (`GdpTreemap`, Default)**: Partitions global economic scale (Total GDP or National Debt volume) proportionally using the Bruls–Huizing–van Wijk squarified treemap algorithm, color-coded by YoY growth/change rate with world share % and mobile-safe adaptive typography.
  - **53×28 Pixel Tile World Map (`TileWorldMap`)**: Interactive grid world map supporting 7 color-coded indicator modes (**Total GDP**, **GDP per Capita**, **Real Growth Rate**, **Gov Debt Ratio**, **Inflation Rate**, **Gasoline Price**, **Big Mac PPP Index**) with zero-re-render `requestAnimationFrame` floating tooltips.
- **Multi-Continent Filter & Long-Press Isolation**: Filter by any combination of continents (`Asia`, `Europe`, `Americas`, `Africa`, `Oceania`), or **long-press (0.7s)** a continent pill to isolate it immediately.
- **Multi-Horizon Time Travel**: Switch seamlessly across **Actual ($Y-2$)**, **Estimate ($Y-1$)**, and **Projection ($Y$)** horizons (e.g., 2024 Actual / 2025 Estimate / 2026 Projection).
- **Responsive UX**: Includes a live Economy Inspector HUD sidebar on desktop/tablet screens (automatically hidden on mobile `< 640px` to minimize cognitive load).

### 3. Global Stock Market Heatmap & Company Inspector (`StockHeatmap`, `CompanyTreemapPanel`, `CompanyModal`)
- **~$144T+ Global Equity Universe**: Visualizes domestic equity market capitalization across 125 countries using a responsive squarified treemap.
- **Four Heatmap View Modes**: Switch between **Unified Map**, **5 Continents**, **Top 7 Stocks (Unified)**, and **By Sector**.
- **TradingView Representative Mainboard Valuation Engine**: Aggregates primary-listed common stock market capitalizations across 72 national mainboard exchanges via the **TradingView Global Scanner API** and scales dynamically with **Yahoo Finance live index quotes**.
- **Company Deep-Dive Modal (`CompanyModal`)**: Click any company tile to view its **30D Trend Sparkline**, **52-Week Price Range**, and core **TTM Financials (Revenue, Net Income, Operating Margin, P/E Ratio)** with prices converted into `baseCurrency` and localized currency units.
- **Zen Fullscreen Immersion, Clipboard Image Copy & Floating Glassmorphic HUD**: Single-line control bar, one-click fullscreen mode, **`html-to-image` PNG clipboard capture**, and hover HUD with 30-day sparklines (`StockSparkline`) and **live Top 7 companies by market cap**.
- **Near-Real-Time Quotes (Cloudflare Worker Proxy)**: When `VITE_STOCK_PROXY_URL` is set, intraday quotes refresh every 60 seconds with `LIVE` / `CLOSED` market-state badges. If the proxy is unavailable, the app falls back to prebuilt static data.

### 4. Interactive Ranking Table (`RankingTable`)
- **Category Switcher**: Filter columns by **Macroeconomic** (Total GDP, GDP per Capita, Real Growth, Inflation, Gov Debt), **Market & Finance** (FX Rate, Stock Index & 30D Sparkline, Central Bank Policy Rate, Retail Fuel Price, Big Mac Index), or **All Metrics** (12 sortable columns).
- **Floating Sticky Dock**: Automatically docks the search bar and table headers below the navbar while scrolling, with frozen sticky rank and country columns on horizontal scroll.

### 5. 1:1 Economy Comparison (`CompareView`)
- **Side-by-Side Benchmarking**: Compare any two countries with one-click rivalry presets (`USA vs CHN`, `KOR vs JPN`, `DEU vs GBR`, `IND vs JPN`, etc.).
- **Scale Multiples & Spreads**: Automatically computes GDP scale multiples, GDP per capita ratios, central bank interest rate spreads, bilateral FX cross-rates, Big Mac PPP valuations, and dual 10-year historical trajectory charts (`GdpChart`).
- **Mobile-Optimized Head-to-Head Matrix**: Symmetric 1:1 metric matrix with a sticky country header and a one-tap `VS` swap button.
- **Side-by-Side Top 7 Market Cap Companies Comparison**: Directly compares the Top 7 flagship companies of Country A and Country B (with official logos, tickers, localized sectors, live market caps in `baseCurrency`, 24h change %, and 100% national market share stacked bars).

### 6. Country Deep-Dive Modal (`CountryModal`)
- **All-in-One Country Profile**: Displays 10-year historical macroeconomic trajectory charts (`GdpChart`), 30-day stock index performance charts (`StockChart`), an interactive two-way **Currency Converter with a 7-Day Interactive FX Trend Chart (`CurrencyConverter`)**, central bank policy rate, fuel price, and Big Mac PPP valuation.
- **100% Dynamic Runtime Top 7 Companies by Market Cap (`topCompaniesApi.ts`)**: Queries the **TradingView Global Scanner API** on-demand at runtime (2-minute in-memory TTL cache) to display each country's live Top 7 companies with borderless official SVG logos (`CompanyLogo`) and a **Unified 100% Market Share Stacked Bar (`TopCompaniesStackedBar`, Top 1–7 + Others)**.
- **Strict 72-Exchange & Benchmark Index Verification**: Enforces a 72-country domestic exchange whitelist (`COUNTRY_DOMESTIC_EXCHANGES`) and index membership rules (`KRX:KOSPI`, `SP:SPX`, `TWSE`, `SSE`/`SZSE`, `HKEX`, etc.) while deduplicating dual-class shares by normalized company name.

### 7. Multi-Currency, Live FX & Commodity Slot Reel, & 6-Language Localization (i18n)
- **8 Base Currencies**: `USD ($)`, `EUR (€)`, `KRW (₩)`, `JPY (¥)`, `GBP (£)`, `CNY (¥)`, `CHF`, and `AUD (A$)` with localized unit formatting (`조/억/만 원`, `달러`·`엔`·`원`, `兆/億/万円`, `万亿/亿/万元`, `T/B/M`).
- **6 Supported Languages**: English (`en`), Korean (`ko`), Japanese (`ja`), Spanish (`es`), Chinese (`zh`), and **Hindi (`hi`)**, with automatic browser locale and regional currency detection (`src/utils/locale.ts`).
- **Streamlined Header & 777 FX/Commodity Slot Reel (`Navbar`, `TickerBar`)**: Displays real-time FX rates & policy rates alongside live **Energy & Bullion Benchmarks (WTI Crude, Brent Crude, Natural Gas, Gasoline, Gold, Silver)** (`energyApi.ts`).

---

## Open REST API v1

Geonomics serves static JSON REST API v1 endpoints via GitHub Pages CDN. No API keys or authentication required.

### Endpoints Overview

| # | Dataset | Endpoint (`GET`) | Description |
| :-: | :--- | :--- | :--- |
| **1** | **Macroeconomic Indicators** | `/api/v1/economics.json` | 125 economies: Total GDP, GDP per capita, real growth, gov debt %, inflation % & 10Y history |
| **2** | **Stock Benchmark Indices** | `/api/v1/stocks.json` | 84 economies: Flagship index ticker, current price, 24h change %, and 30-day sparkline points |
| **3** | **Stock Market Capitalization** | `/api/v1/stock-market-caps.json` | 124 economies: TradingView representative mainboard exchange aggregate market cap in USD |
| **4** | **Retail Gasoline Prices** | `/api/v1/fuel.json` | 170 economies: National average RON 95 retail gasoline price in USD/L |
| **5** | **Big Mac Index (PPP)** | `/api/v1/bigmac.json` | 70+ economies: Local price, dollar price, raw PPP valuation %, and GDP-adjusted valuation % |

### cURL Examples

```bash
# 1. Macroeconomic indicators (GDP, per capita, growth, debt, inflation)
curl -s https://silverogic.github.io/geonomics/api/v1/economics.json

# 2. Global stock benchmark indices & 30-day sparklines
curl -s https://silverogic.github.io/geonomics/api/v1/stocks.json

# 3. National stock market capitalization (TradingView representative mainboard aggregate)
curl -s https://silverogic.github.io/geonomics/api/v1/stock-market-caps.json

# 4. Retail gasoline prices (RON 95, USD/L)
curl -s https://silverogic.github.io/geonomics/api/v1/fuel.json

# 5. The Economist Big Mac Index (PPP valuation)
curl -s https://silverogic.github.io/geonomics/api/v1/bigmac.json
```

### TypeScript / JavaScript Client (`src/services/geonomicsApi.ts`)

```typescript
import {
  getEconomics,
  getStockPrices,
  getFuelPrices,
  getBigMacIndex,
  getAllData,
} from './services/geonomicsApi'
import { fetchStockMarketCaps } from './services/stockMarketCapApi'

// Fetch all core datasets in parallel
const { economics, stocks, fuel, bigmac } = await getAllData()

// Fetch live-indexed stock market capitalizations
const marketCaps = await fetchStockMarketCaps()
console.log(economics['KOR'].years['2026'].totalGdpUsd)
console.log(marketCaps.caps['USA'])
```

---

## System Overview

Static data is prebuilt by GitHub Actions and served from GitHub Pages. The browser additionally pulls live FX rates, 7-day FX history, and breaking economic news directly, while Yahoo Finance index/commodity quotes and D1 visitor counts are relayed through a lightweight Cloudflare Worker proxy (with automatic static fallback).

```mermaid
flowchart LR
  subgraph SRC["Data Sources"]
    S1["IMF WEO / World Bank<br/>Official Macro APIs"]
    S2["Yahoo Finance<br/>Indices & Commodities"]
    S3["TradingView Scanner API<br/>Mainboard Market Caps"]
    S4["Fuel prices / Big Mac Index"]
    S5["Coinbase / open.er-api / CDN<br/>Live & 7D FX Rates"]
    S6["Global Wire RSS Pool<br/>Breaking Economic News"]
    S7["TradingView Scanner API<br/>Live Top 7 Market Cap"]
  end

  subgraph CI["GitHub Actions (daily build)"]
    P1["scripts/*.js<br/>fetch / transform"]
    P2["public/api/v1/*.json"]
    P3["vite build<br/>docs/"]
  end

  subgraph HOST["GitHub Pages (CDN)"]
    WEB["React SPA<br/>(WebGL2 GPU + Tailwind)"]
    API["Open REST API v1<br/>static JSON"]
  end

  W["Cloudflare Worker + D1<br/>stock-proxy<br/>(CORS · 60s cache · visitors)"]
  U(["User browser"])

  S1 --> P1
  S2 --> P1
  S3 --> P1
  S4 --> P1
  P1 --> P2 --> P3 --> WEB
  P2 --> API

  U --> WEB
  WEB -. "live quotes & visitors (60s)" .-> W
  W --> S2
  WEB -. "live & 7D FX" .-> S5
  WEB -. "breaking news" .-> S6
  WEB -. "Top 7 companies (live)" .-> S7
```

## Project Architecture

```text
geonomics/
├── public/
│   └── api/v1/                  # Open REST API v1 static JSON endpoints
├── scripts/
│   ├── fetchImfEconomicData.js  # Fetches IMF WEO/World Bank APIs into src/data/imfEconomic.ts & api/v1/economics.json
│   ├── fetchStockData.js        # Fetches Yahoo Finance 30D index history into src/data/stockPrices.ts & api/v1/stocks.json
│   ├── fetchStockMarketCaps.js  # Aggregates TradingView mainboard exchange market caps into api/v1/stock-market-caps.json
│   ├── fetchFuelPrices.js       # Updates retail gasoline prices into src/data/fuelPrices.ts & api/v1/fuel.json
│   ├── fetchBigMacData.js       # Updates Big Mac PPP dataset into src/data/bigMac.ts & api/v1/bigmac.json
│   ├── generateGlobeTerrainDots.js # Generates 3D globe coastline terrain dot geometry
│   └── generatePixelMap.js      # Generates 53x28 pixel world map coordinates
├── workers/
│   └── stock-proxy/             # Cloudflare Worker: quote/FX/commodity/news proxy & D1 visitor counter
└── src/
    ├── components/              # UI Components (FinancialGlobeView, GdpWorldMap, GdpTreemap, TileWorldMap, StockHeatmap, CompanyTreemapPanel, CompanyModal, RankingTable, CompareView, CountryModal, CurrencyConverter, TopCompaniesStackedBar, CompanyLogo, Navbar, TickerBar, Footer, etc.)
    ├── data/                    # Typed fallback & build-time synchronized datasets
    ├── i18n/                    # i18next configuration & 6-language translation dictionary
    ├── services/                # API clients with in-memory TTL caching (worldBankApi, exchangeApi, liveFxApi, interestRateApi, stockMarketCapApi, topCompaniesApi, liveStockApi, energyApi, newsApi, visitorApi, geonomicsApi)
    ├── types/                   # Core TypeScript interfaces (economics.ts)
    └── utils/                   # WebGL2 GPU globe renderer (globeGpuRenderer), squarified treemap layout, localized currency/number formatters, locale detection
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript 6, Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Internationalization**: `i18next`, `react-i18next`, native `Intl` API (6 languages)
- **Data Visualization**: WebGL2 Instanced GPU + Canvas 2D Hybrid 3D Globe Engine, Custom SVG Squarified Treemap Engine, 53×28 CSS Grid Pixel Map, Chart.js 4 (`react-chartjs-2`), `html-to-image`
- **Icons & Flags**: `lucide-react`, `country-flag-icons`
- **Linter**: `oxlint`
- **Data Pipeline & CI/CD**: Node.js ESM data fetch scripts, GitHub Actions (daily cron + push deployment to GitHub Pages)
- **Live Quote Proxy & Analytics**: Cloudflare Workers + Cloudflare D1 (`workers/stock-proxy`, free tier)

---

## Getting Started Locally

### Prerequisites
- **Node.js**: v20+ (v22 recommended)
- **npm**: v9+

### Installation & Development

```bash
# 1. Install dependencies
npm install

# 2. Start local Vite development server
npm run dev
```

Open `http://localhost:5173` in your browser.

### Cloudflare Worker Proxy & Visitor Counter (Optional)

Deploy the proxy once, then point the app at it:

```bash
cd workers/stock-proxy
npx wrangler login
npx wrangler deploy
# If prompted "Would you like to register a workers.dev subdomain now?", choose Yes
```

```bash
# .env.local (local dev) and GitHub repo Actions Variable (production build)
VITE_STOCK_PROXY_URL=https://<your-worker>.workers.dev
```

Edit `ALLOWED_ORIGINS` in `workers/stock-proxy/wrangler.toml` if the site is served from a different origin. Without the variable, only prebuilt static stock data is used.

#### Real-Time Visitor Counter Setup (Cloudflare D1)

To display live daily & total unique visitor counts in the Footer:

```bash
cd workers/stock-proxy
npx wrangler d1 create geonomics-visitors
```

1. Copy the printed `database_id` into `workers/stock-proxy/wrangler.toml` under `[[d1_databases]]` (`binding = "VISITOR_DB"`).
2. Redeploy the Worker with `npx wrangler deploy` (tables are auto-created on the first request).

### Data Pipeline & Build Scripts

```bash
# Fetch latest IMF WEO / World Bank macroeconomic indicators
npm run fetch:imf

# Fetch latest Yahoo Finance benchmark stock indices
npm run fetch:stocks

# Fetch latest national stock market capitalizations (TradingView mainboard exchange aggregate)
npm run fetch:caps

# Fetch latest retail gasoline prices (170 countries)
npm run fetch:fuel

# Fetch latest Big Mac PPP index data
npm run fetch:bigmac

# Run all data fetch scripts
npm run fetch:all

# TypeScript check + Vite production build
npm run build

# Run linter
npm run lint
```

---

## Data Sources & Attribution

- **Macroeconomic Indicators**: [IMF World Economic Outlook (WEO)](https://www.imf.org/en/Publications/WEO) & [World Bank Open Data](https://data.worldbank.org/)
- **Live & 7-Day Foreign Exchange Rates**: [Coinbase](https://www.coinbase.com/), [Open Exchange Rates API](https://open.er-api.com/), [fawazahmed0/currency-api](https://github.com/fawazahmed0/exchange-api), [European Central Bank (ECB)](https://www.ecb.europa.eu/)
- **Stock Market Capitalization & Top 7 Companies**: [TradingView Global Scanner API](https://www.tradingview.com/) (representative mainboard exchange aggregation)
- **Stock Benchmark Indices & Commodities (Oil/Gold/Silver)**: Yahoo Finance & National Stock Exchanges
- **Central Bank Policy Rates**: [Bank for International Settlements (BIS)](https://www.bis.org/) & National Central Banks
- **Retail Gasoline Prices**: [Global Petrol Prices](https://www.globalpetrolprices.com/) & National Energy Ministries
- **Big Mac Index (PPP)**: [The Economist Big Mac Index](https://github.com/TheEconomist/big-mac-data)
- **Global Breaking Economic News**: [Reuters & Bloomberg RSS Pool (`laapy/reuters-bloomberg-news-rss-pool`)](https://github.com/laapy/reuters-bloomberg-news-rss-pool); headline translation via Google Translate web endpoint with MyMemory fallback

---

## License

MIT License. Free for educational, analytical, and commercial use.
