# Geonomics — 实时全球宏观经济与金融情报仪表盘

[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/silverogic/geonomics)

**语言**: [English](./README.md) | [한국어 (Korean)](./README.ko.md) | **中文**

**Geonomics** 是一个托管在 GitHub Pages 上的无服务器（serverless）、纯客户端宏观经济与金融市场情报平台。它整合了 **IMF 世界经济展望（WEO）** 与 **世界银行** 官方指标、实时汇率及 7 日走势、全球股市市值、基准股指、央行政策利率、能源与贵金属行情、零售汽油价格以及 **《经济学人》巨无霸指数（PPP）**，覆盖 **125 个经济体**——无需任何后端服务器。

Geonomics 还提供**免费开放的静态 REST API v1 接口**，通过每日 GitHub Actions 流水线自动更新。

---

## 主要功能

### 1. 交互式 3D/2D 金融与经济地球仪（`FinancialGlobeView`）
- **四大核心分析模式（`股市`、`汇率`、`GDP`、`快讯`）**：
  - **股市模式（默认）**：3D 信标线与代表性基准股指行情，悬停时展开显示 **30 日走势迷你图（Sparkline）**。
  - **汇率模式**：相对于选定基准货币的实时汇率，悬停时展开显示 **7 日汇率走势迷你图（`7D Trend`）** 及国家**央行基准利率**与央行缩写徽章（Fed、BOK、ECB、BOJ、PBOC 等）。
  - **GDP 模式**：6 级地形挤出高度并支持 **Top 5 琥珀色（Amber）阶梯**（第 1–2 名黄金色 `#fbbf24`，第 3–5 名淡琥珀色 `#fde68a`），支持多年度切换，悬停时配合可视化进度条显示**政府债务率**。
  - **快讯（Breaking News）模式**：琥珀色地球/地图高亮、**经济与金融新闻专属过滤**、媒体品牌图标（Reuters、Bloomberg、CNBC、FT、WSJ 等）、多语种标题实时翻译及国家快讯弹窗。
- **WebGL2 GPU 硬件加速与 3D ↔ 2D 变形切换**：
  - **WebGL2 GPU 加速（`globeGpuRenderer.ts`）**：检测到硬件 GPU 时使用 Instanced Rendering 高速渲染球体、大气光晕与大陆体素点，不支持或上下文丢失时自动无缝回退至 Canvas 2D。
  - **3D ↔ 2D 平面地图变形**：点击右下角切换按钮，平滑展开/收起 3D 地球与 2D 像素世界地图。
- **流畅交互与物理控制**：
  - **桌面端 3D 缩放（Zoom）**：支持右下角缩放按钮（`75%`–`250%`）、鼠标滚轮与键盘快捷键（`+`/`-`/`0`）。
  - **自动旋转与空格键控制**：平滑持续旋转，支持通过键盘快捷键（`Space`）即时暂停/恢复。
  - **大洲快捷跳转预设**：一键平滑飞行动画聚焦 `Asia`、`Europe`、`Americas`、`Oceania` 或恢复 `Auto Orbit`。
  - **2D 防重叠碰撞松弛与移动端优化**：确保悬浮国家卡片互不遮挡，移动端采用紧凑模式下拉框与单行焦点行情条。
  - **3D 极地彩蛋**：北极冰川上的 3D 雪屋与北极狐、南极冰架上漫步的 3D 企鹅。

### 2. 全球经济地图与宏观经济浏览器（`GdpWorldMap`）
- **两种可视化模式**：
  - **Squarified 宏观经济热力图（`GdpTreemap`，默认）**：使用 Bruls–Huizing–van Wijk squarified treemap 算法，按比例划分全球经济规模（GDP 总量或政府债务规模），以同比增速/变化率着色，并显示世界占比（%）。
  - **53×28 像素块世界地图（`TileWorldMap`）**：支持 7 种配色指标模式（**GDP 总量**、**人均 GDP**、**实际增长率**、**政府债务比率**、**通胀率**、**汽油价格**、**巨无霸 PPP 指数**），悬浮提示框基于 `requestAnimationFrame`，无需重新渲染。
- **多大洲筛选与长按隔离**：可任意组合大洲（`Asia`、`Europe`、`Americas`、`Africa`、`Oceania`）进行筛选，或**长按（0.7 秒）**某个大洲标签以立即单独显示。
- **多时间维度穿梭**：可在**实际值（$Y-2$）**、**估计值（$Y-1$）**、**预测值（$Y$）**之间无缝切换。
- **响应式体验**：桌面/平板端提供实时经济检查器 HUD 侧边栏（在移动端 `< 640px` 自动隐藏）。

### 3. 全球股市热力图与龙头股分析（`StockHeatmap`, `CompanyTreemapPanel`, `CompanyModal`）
- **约 144 万亿美元以上的全球股市规模**：使用响应式 squarified treemap，可视化 125 个国家的本国股市市值。
- **四种热力图视图**：支持**统一视图**、**五大洲分栏**、**龙头股统一视图（各国市值前 7 强）**及**按行业视图**。
- **TradingView 代表性主板交易所实测市值引擎**：通过 **TradingView Global Scanner API** 汇总全球 72 个主要国家代表性主板交易所上市普通股总市值，并结合 **Yahoo Finance 实时指数行情**动态更新。
- **企业深度详情弹窗（`CompanyModal`）**：点击任意企业方块即可查看 **30 日涨跌走势图**、**52 周价格区间**及 **TTM 核心财务指标（营收、净利润、营业利润率、市盈率）**，并按基准货币与本地化货币单位显示价格。
- **Zen 全屏沉浸、剪贴板图片复制与悬浮毛玻璃 HUD**：支持一键全屏、**基于 `html-to-image` 的热力图 PNG 复制**，以及悬停 HUD 中的 30 日指数迷你图（`StockSparkline`）与**实时市值前七强企业**。
- **近实时行情（Cloudflare Worker 代理）**：配置 `VITE_STOCK_PROXY_URL` 时每 60 秒更新盘中报价并显示 `LIVE` / `CLOSED` 状态标识；代理不可用时自动回退至预构建静态数据。

### 4. 交互式排名表（`RankingTable`）
- **类别切换**：可按**宏观经济**、**市场与金融**或**全部指标**（12 个可排序列）筛选列。
- **浮动吸顶 Dock**：滚动时自动将搜索栏和表头吸附在导航栏下方，横向滚动时冻结排名和国家列。

### 5. 一对一经济体对比（`CompareView`）
- **并排基准对比**：一键切换对抗预设（`USA vs CHN`、`KOR vs JPN`、`DEU vs GBR`、`IND vs JPN` 等），任意两国均可对比。
- **规模倍数与利差**：自动计算 GDP 规模倍数、人均 GDP 比率、央行利率差、双边交叉汇率、巨无霸 PPP 估值，以及双 10 年历史走势图（`GdpChart`）。
- **两国市值前七强企业并排对比**：直接对比两国市值前七强龙头企业（官方图标、代码、本地化行业、实时市值、24 小时涨跌幅 % 及 100% 股市占比堆叠横条）。

### 6. 国家深度详情弹窗（`CountryModal`）
- **一站式国家档案**：展示 10 年历史宏观经济走势图（`GdpChart`）、30 日股指表现图（`StockChart`）、交互式双向**货币转换器与 7 日汇率交互走势图（`CurrencyConverter`）**、央行政策利率、燃油价格以及巨无霸 PPP 估值。
- **100% 动态运行时市值前七强企业查询（`topCompaniesApi.ts`）**：浏览器运行时按需直连 **TradingView Global Scanner API**（2 分钟内存缓存），展示无边框官方企业图标（`CompanyLogo`）及**占本国股市 100% 堆叠横条（`TopCompaniesStackedBar`，前 1–7 强 + 其他上市企业）**。
- **72 个本土交易所白名单与基准指数校验**：内置 72 国本土证券交易所映射（`COUNTRY_DOMESTIC_EXCHANGES`）与指数成分校验（`KRX:KOSPI`、`SP:SPX`、`SSE`/`SZSE`、`HKEX`、`TWSE` 等）。

### 7. 多币种、汇率/大宗商品轮盘与 6 种语言（i18n）
- **8 种基准货币**：`USD ($)`、`EUR (€)`、`KRW (₩)`、`JPY (¥)`、`GBP (£)`、`CNY (¥)`、`CHF` 和 `AUD (A$)`，采用本地货币单位格式（`美元`·`日元`·`元`、`조/억/만 원`、`兆/億/万円`、`T/B/M`）。
- **6 种受支持语言**：英语（`en`）、韩语（`ko`）、日语（`ja`）、西班牙语（`es`）、中文（`zh`）和**印地语（`hi`）**，自动检测浏览器语言与地区货币（`src/utils/locale.ts`）。
- **极简顶栏与 777 汇率/大宗商品轮盘（`Navbar`, `TickerBar`）**：同步滚动显示主要货币实时汇率、央行利率以及 **能源与贵金属行情（WTI 原油、布伦特原油、天然气、汽油、黄金、白银）**（`energyApi.ts`）。

---

## 开放 REST API v1

Geonomics 通过 GitHub Pages CDN 提供静态 JSON REST API v1 接口，无需 API 密钥或身份验证。

### 接口概览

| # | 数据集 | 接口（`GET`） | 说明 |
| :-: | :--- | :--- | :--- |
| **1** | **宏观经济指标** | `/api/v1/economics.json` | 125 个经济体：GDP 总量、人均 GDP、实际增长、政府债务占比、通胀率及 10 年历史 |
| **2** | **基准股指** | `/api/v1/stocks.json` | 84 个经济体：旗舰指数代码、当前价格、日涨跌幅及 30 日迷你图数据点 |
| **3** | **股市市值** | `/api/v1/stock-market-caps.json` | 124 个经济体：TradingView 各国代表性主板交易所汇总市值（USD） |
| **4** | **零售汽油价格** | `/api/v1/fuel.json` | 170 个经济体：全国平均 RON 95 零售汽油价格（美元/升） |
| **5** | **巨无霸指数（PPP）** | `/api/v1/bigmac.json` | 70+ 个经济体：本地价格、美元价格、原始 PPP 估值 % 及 GDP 调整后估值 % |

### cURL 示例

```bash
# 1. 宏观经济指标（GDP 总量、人均 GDP、增长、债务、通胀）
curl -s https://silverogic.github.io/geonomics/api/v1/economics.json

# 2. 全球基准股指与 30 日迷你走势图
curl -s https://silverogic.github.io/geonomics/api/v1/stocks.json

# 3. 各国股市总市值（TradingView 主板交易所汇总）
curl -s https://silverogic.github.io/geonomics/api/v1/stock-market-caps.json

# 4. 零售汽油价格（RON 95，美元/升）
curl -s https://silverogic.github.io/geonomics/api/v1/fuel.json

# 5. 巨无霸指数（PPP 汇率估值）
curl -s https://silverogic.github.io/geonomics/api/v1/bigmac.json
```

### TypeScript / JavaScript 客户端示例（`src/services/geonomicsApi.ts`）

```typescript
import {
  getEconomics,
  getStockPrices,
  getFuelPrices,
  getBigMacIndex,
  getAllData,
} from './services/geonomicsApi'
import { fetchStockMarketCaps } from './services/stockMarketCapApi'

// 并行获取所有核心数据
const { economics, stocks, fuel, bigmac } = await getAllData()

// 获取最新联动的股市总市值
const marketCaps = await fetchStockMarketCaps()
console.log(economics['KOR'].years['2026'].totalGdpUsd)
console.log(marketCaps.caps['USA'])
```

---

## 系统架构概览

静态数据由 GitHub Actions 每日构建并由 GitHub Pages 分发。浏览器端直接拉取实时与 7 日汇率及经济快讯，并通过轻量 Cloudflare Worker 代理获取近实时股指/大宗商品行情及 D1 访客统计（代理不可用时自动回退至预构建静态数据）。

```mermaid
flowchart LR
  subgraph SRC["数据源 (Data Sources)"]
    S1["IMF WEO / 世界银行<br/>官方宏观经济 API"]
    S2["Yahoo Finance<br/>股指与大宗商品行情"]
    S3["TradingView Scanner API<br/>主板交易所市值数据"]
    S4["零售油价 / 巨无霸指数"]
    S5["Coinbase / open.er-api / CDN<br/>实时与 7 日汇率"]
    S6["全球外电 RSS 聚合池<br/>经济快讯"]
    S7["TradingView Scanner API<br/>实时市值前 7 强企业"]
  end

  subgraph CI["GitHub Actions (每日构建流水线)"]
    P1["scripts/*.js<br/>采集与转换数据"]
    P2["public/api/v1/*.json"]
    P3["vite build<br/>docs/"]
  end

  subgraph HOST["GitHub Pages (CDN 分发)"]
    WEB["React SPA 前端<br/>(WebGL2 GPU + Tailwind)"]
    API["开放 REST API v1<br/>静态 JSON 托管"]
  end

  W["Cloudflare Worker + D1<br/>stock-proxy<br/>(CORS · 60 秒缓存 · 访客统计)"]
  U(["用户浏览器"])

  S1 --> P1
  S2 --> P1
  S3 --> P1
  S4 --> P1
  P1 --> P2 --> P3 --> WEB
  P2 --> API

  U --> WEB
  WEB -. "近实时行情与访客数 (60 秒)" .-> W
  W --> S2
  WEB -. "实时与 7 日汇率" .-> S5
  WEB -. "经济快讯" .-> S6
  WEB -. "实时市值前 7 强" .-> S7
```

## 项目架构

```text
geonomics/
├── public/
│   └── api/v1/                  # 开放 REST API v1 静态 JSON 端点
├── scripts/
│   ├── fetchImfEconomicData.js  # 抓取 IMF WEO/世界银行 API 生成 src/data/imfEconomic.ts 与 api/v1/economics.json
│   ├── fetchStockData.js        # 抓取 Yahoo Finance 指数历史生成 src/data/stockPrices.ts 与 api/v1/stocks.json
│   ├── fetchStockMarketCaps.js  # 汇总 TradingView 主板市值生成 api/v1/stock-market-caps.json
│   ├── fetchFuelPrices.js       # 更新零售汽油价格生成 src/data/fuelPrices.ts 与 api/v1/fuel.json
│   ├── fetchBigMacData.js       # 更新巨无霸指数生成 src/data/bigMac.ts 与 api/v1/bigmac.json
│   ├── generateGlobeTerrainDots.js # 生成 3D 地球海岸线地形点坐标
│   └── generatePixelMap.js      # 生成 53x28 像素块世界地图坐标
├── workers/
│   └── stock-proxy/             # Cloudflare Worker: 行情/汇率/大宗商品/快讯代理及 D1 访客统计
└── src/
    ├── components/              # 核心 UI 组件（FinancialGlobeView, GdpWorldMap, GdpTreemap, TileWorldMap, StockHeatmap, CompanyTreemapPanel, CompanyModal, RankingTable, CompareView, CountryModal, CurrencyConverter, TopCompaniesStackedBar, CompanyLogo, Navbar, TickerBar, Footer 等）
    ├── data/                    # 类型化静态回退与构建期同步数据集
    ├── i18n/                    # i18next 配置与 6 语言翻译字典
    ├── services/                # 带内存 TTL 缓存的 API 客户端（worldBankApi, exchangeApi, liveFxApi, interestRateApi, stockMarketCapApi, topCompaniesApi, liveStockApi, energyApi, newsApi, visitorApi, geonomicsApi）
    ├── types/                   # 核心 TypeScript 类型接口定义（economics.ts）
    └── utils/                   # WebGL2 GPU 地球渲染器（globeGpuRenderer）、树状图算法、多语言货币/数字格式化器、本地化工具
```

---

## 技术栈

- **前端框架**：React 19, TypeScript 6, Vite 8
- **样式**：Tailwind CSS v4 (`@tailwindcss/vite`)
- **国际化**：`i18next`, `react-i18next`, 原生 `Intl` API（支持 6 种语言）
- **数据可视化**：WebGL2 Instanced GPU + Canvas 2D 混合 3D 地球引擎、自定义 SVG Squarified Treemap 引擎、53×28 CSS Grid 像素地图、Chart.js 4 (`react-chartjs-2`)、`html-to-image`
- **图标与旗帜**：`lucide-react`, `country-flag-icons`
- **代码检查**：`oxlint`
- **数据流水线与 CI/CD**：Node.js ESM 脚本、GitHub Actions（每日定时更新 + push 自动部署至 GitHub Pages）
- **实时行情代理与统计**：Cloudflare Workers + Cloudflare D1（`workers/stock-proxy`，免费层）

---

## 本地开发运行

### 环境准备
- **Node.js**：v20+（推荐 v22）
- **npm**：v9+

### 安装与启动

```bash
# 1. 安装依赖项
npm install

# 2. 启动 Vite 本地开发服务器
npm run dev
```

在浏览器中打开 `http://localhost:5173`。

### Cloudflare Worker 代理与访客统计设置（可选）

部署 Cloudflare Worker 并配置环境变量：

```bash
cd workers/stock-proxy
npx wrangler login
npx wrangler deploy
```

```bash
# .env.local（本地开发）或 GitHub Actions Variable（生产构建）
VITE_STOCK_PROXY_URL=https://<your-worker>.workers.dev
```

#### 实时访客统计设置（Cloudflare D1）

```bash
cd workers/stock-proxy
npx wrangler d1 create geonomics-visitors
```

1. 将输出的 `database_id` 填入 `workers/stock-proxy/wrangler.toml` 中的 `[[d1_databases]]`（`binding = "VISITOR_DB"`）。
2. 执行 `npx wrangler deploy` 重新部署 Worker（首次请求时自动创建数据表）。

### 数据流水线与构建脚本

```bash
# 抓取 IMF/世界银行宏观经济数据
npm run fetch:imf

# 抓取 Yahoo Finance 基准股指数据
npm run fetch:stocks

# 汇总各主要交易所有效市值
npm run fetch:caps

# 抓取全球零售汽油价格
npm run fetch:fuel

# 抓取巨无霸指数
npm run fetch:bigmac

# 批量执行全部数据采集脚本
npm run fetch:all

# TypeScript 类型检查 + Vite 生产构建
npm run build

# 运行代码规范检查
npm run lint
```

---

## 数据来源与授权声明

- **宏观经济指标**：[IMF 世界经济展望 (WEO)](https://www.imf.org/en/Publications/WEO) 与 [世界银行开放数据 (World Bank Open Data)](https://data.worldbank.org/)
- **实时与 7 日汇率**：[Coinbase](https://www.coinbase.com/)、[Open Exchange Rates API](https://open.er-api.com/)、[fawazahmed0/currency-api](https://github.com/fawazahmed0/exchange-api)、[欧洲央行 (ECB)](https://www.ecb.europa.eu/)
- **股票总市值及前七强企业**：[TradingView Global Scanner API](https://www.tradingview.com/)（代表性交易所汇总）
- **基准股指与大宗商品（原油/黄金/白银）**：Yahoo Finance 与各国证券交易所官方行情
- **央行基准利率**：[国际清算银行 (BIS)](https://www.bis.org/) 与各国中央银行
- **零售汽油价格**：[Global Petrol Prices](https://www.globalpetrolprices.com/) 与各国能源部门
- **巨无霸指数 (PPP)**：[《经济学人》巨无霸指数开源数据集](https://github.com/TheEconomist/big-mac-data)
- **全球经济快讯**：[路透社与彭博社外电 RSS 聚合池 (`laapy/reuters-bloomberg-news-rss-pool`)](https://github.com/laapy/reuters-bloomberg-news-rss-pool)；标题翻译基于 Google Translate 接口与 MyMemory

---

## 许可证

MIT License. 免费用于教育、分析与商业用途。
