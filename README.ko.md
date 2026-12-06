# Geonomics — 실시간 글로벌 거시경제·환율·증시 인텔리전스 대시보드

[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/silverogic/geonomics)

**언어 (Languages)**: [English](./README.md) | **한국어 (Korean)** | [中文 (Chinese)](./README.zh.md)

**Geonomics**는 별도의 백엔드 서버 없이 GitHub Pages 상에서 동작하는 고성능 클라이언트 사이드 글로벌 경제·금융 인텔리전스 플랫폼입니다. 전 세계 **125개국**의 공식 **IMF 세계경제전망(WEO)** 및 **세계은행(World Bank)** 거시경제 지표, 실시간 환율(160개국 이상 통화) 및 7일 추이, 글로벌 주식 시가총액 히트맵, 주요 주가지수, 중앙은행 기준금리, 에너지·귀금속 시세, 소매 휘발유 가격, 그리고 **이코노미스트 빅맥 지수(PPP)**를 직관적인 시각화로 제공합니다.

또한 매일 자동으로 갱신되는 **무료 오픈 정적 REST API v1 엔드포인트**를 함께 제공합니다.

---

## 주요 기능

### 1. 인터랙티브 3D/2D 경제 글로브 (`FinancialGlobeView`)
- **4대 분석 모드 (`증시`, `환율`, `GDP`, `속보`)**:
  - **증시 모드 (기본값)**: 대표 지수 가격 및 당일 등락률, 3D 비컨 라인, 지연 호버 시 카드가 확장되며 **30일 주가 추이 스파크라인** 표시.
  - **환율 모드**: 선택된 기준 통화 대비 실시간 환율, 지연 호버 시 카드가 확장되며 **7일 환율 추이 스파크라인(`7D Trend`)**과 중앙은행 기관 뱃지(Fed, BOK, ECB, BOJ, PBOC 등) 기반 **기준금리** 표시.
  - **GDP 모드**: 6단계 고도화 지형 표현 및 **Top 5 앰버(Amber) 티어**(1~2위 리치 골드 `#fbbf24`, 3~5위 페일 앰버 `#fde68a`), 연도별 시점 전환, 지연 호버 시 시각적 게이지 바와 함께 **부채 비율** 표시.
  - **속보(Breaking News) 모드**: 앰버 팔레트 지도 하이라이트, **경제·금융·시장 관련 기사 전용 필터링**, 언론사 브랜드 아이콘(Reuters, Bloomberg, CNBC, FT, WSJ 등), 실시간 다국어 헤드라인 번역 및 국가별 속보 모달 제공.
- **WebGL2 GPU 가속 & 3D ↔ 2D 모핑**:
  - **WebGL2 하드웨어 가속 (`globeGpuRenderer.ts`)**: GPU가 감지되면 Instanced Rendering으로 구체·대기광·대륙 복셀 도트를 고속 렌더링하며, 미지원 환경이나 컨텍스트 손실 시 자동으로 Canvas 2D 모드로 무중단 폴백합니다.
  - **3D ↔ 2D 평면 지도 전환**: 우측 하단 토글로 3D 지구본과 2D 타일 세계지도 사이를 부드러운 모핑 애니메이션으로 전환합니다.
- **물리 인터랙션 및 조작성**:
  - **데스크톱 3D 확대/축소(Zoom)**: 우측 하단 줌 버튼(`75%`~`250%`), 마우스 휠, 키보드 단축키(`+`/`-`/`0`) 지원.
  - **자동 회전 & 스페이스바 제어**: 부드러운 자동 회전 및 키보드 단축키(`Space`)로 즉각 일시정지/재개.
  - **대륙 퀵 점프 프리셋**: 아시아, 유럽, 미주, 오세아니아 또는 자동 회전으로 원클릭 부드러운 카메라 이동.
  - **2D 충돌 완화(Collision Relaxation) & 모바일 최적화**: 카드 겹침을 방지하며, 모바일에서는 모드 선택 콤보 박스와 1행 정면 포커스 바로 깔끔하게 표시.
  - **3D 극지방 이스터에그**: 북극 빙하 위의 3D 이글루와 북극여우, 남극 빙하 위를 걷는 3D 펭귄 탑재.

### 2. 글로벌 경제 지도 & 거시경제 탐색기 (`GdpWorldMap`)
- **듀얼 시각화 모드**:
  - **거시경제 히트맵 (`GdpTreemap`, 기본값)**: Bruls–Huizing–van Wijk의 Squarified Treemap 알고리즘을 통해 국가별 경제 규모(총 GDP 또는 국가부채 총액)에 비례하여 면적을 분할하고, 전년 대비 증감률(YoY)에 따른 색상 스케일과 세계 점유율(%)을 표시합니다.
  - **53×28 픽셀 타일 세계지도 (`TileWorldMap`)**: **총 GDP**, **1인당 GDP**, **실질 경제성장률**, **정부부채 비율**, **물가상승률(인플레이션)**, **휘발유 가격**, **빅맥 지수(PPP)** 등 7가지 지표를 색상 스케일로 표현하며, `requestAnimationFrame` 기반의 무렌더링 플로팅 툴팁을 제공합니다.
- **대륙 다중 필터 & 롱프레스(0.7초) 단독 선택**: 5대 대륙(`아시아`, `유럽`, `아메리카`, `아프리카`, `오세아니아`)을 자유롭게 조합해 필터링하거나, 특정 대륙 버튼을 **0.7초 동안 길게 눌러** 해당 대륙만 즉시 단독 조회할 수 있습니다.
- **연도별 시점 전환**: **실적($Y-2$)**, **추정($Y-1$)**, **전망($Y$)** 연도(예: 2024 실적 / 2025 추정 / 2026 전망)를 즉시 전환할 수 있습니다.
- **반응형 정보 밀도 최적화**: 데스크톱/태블릿에서는 우측에 선택 국가 요약 HUD 사이드바를 표시하며, 모바일 화면(`< 640px`)에서는 사이드바를 자동으로 숨기고 탭 시 상세 모달로 연결합니다.

### 3. 글로벌 증시 히트맵 & 종목 분석 (`StockHeatmap`, `CompanyTreemapPanel`, `CompanyModal`)
- **약 $144조+ 규모의 글로벌 주식시장 시각화**: 전 세계 125개국의 국내 상장주식 시가총액을 Squarified Treemap으로 한눈에 비교합니다.
- **4가지 히트맵 뷰 모드**: **통합 뷰**, **5대륙 분할 뷰**, **종목 통합 뷰(국가별 시총 상위 7대 기업)**, **섹터별 뷰**를 지원합니다.
- **TradingView 대표 메인보드 거래소 실측 시총 파이프라인**: 주요 72개국의 대표 정규 거래소(`NASDAQ/NYSE`, `KRX:KOSPI`, `SSE`, `TSE`, `TWSE`, `NSE`, `HKEX`, `LSE` 등) 주상장 보통주 시가총액을 **TradingView Global Scanner API**로 전수 합산하고, 장중에는 **Yahoo Finance 실시간 지수** 변동을 반영합니다.
- **기업 상세 모달 (`CompanyModal`)**: 종목 타일 클릭 시 **30일 등락 추이 스파크라인**, **52주 가격 범위**, **TTM 핵심 재무 지표(연매출, 순이익, 영업이익률, PER)**를 기준 통화 환산 가격과 다국어 통화 단위(`달러`, `엔`, `원` 등)로 표시합니다.
- **전체화면 몰입(Zen) 모드, 클립보드 이미지 복사 & 글래스모피즘 HUD**: 전체화면 토글, **`html-to-image` 기반 히트맵 PNG 클립보드 복사**, 타일 호버 시 30일 스파크라인(`StockSparkline`) 및 **실시간 시가총액 상위 7대 기업** 플로팅 HUD를 제공합니다.
- **준실시간 시세 (Cloudflare Worker 프록시)**: `VITE_STOCK_PROXY_URL`을 설정하면 장중 시세를 60초마다 갱신하며, `LIVE` / `CLOSED` 장 상태 뱃지를 표시합니다. 프록시를 쓸 수 없으면 미리 빌드된 정적 데이터로 자동 폴백합니다.

### 4. 인터랙티브 종합 순위 테이블 (`RankingTable`)
- **카테고리 스위처**: **거시경제 지표**(총 GDP, 1인당 GDP, 경제성장률, 물가상승률, 정부부채 비율), **시장·금융 지표**(실시간 환율, 대표 주가지수 및 30일 스파크라인, 중앙은행 기준금리, 리터당 휘발유 가격, 빅맥 지수), **전체 보기**(총 12개 정렬 컬럼) 간 전환을 지원합니다.
- **플로팅 스티키 독(Floating Sticky Dock)**: 스크롤 시 검색바와 테이블 헤더가 상단 내비게이션 바 아래에 자동 고정되며, 가로 스크롤 시 순위 및 국가 컬럼이 좌측에 고정됩니다.

### 5. 1:1 국가 경제 비교 (`CompareView`)
- **양국 정밀 비교**: 주요 라이벌 프리셋(`미국 vs 중국`, `한국 vs 일본`, `독일 vs 영국`, `인도 vs 일본` 등) 또는 원하는 두 국가를 선택해 1:1로 비교합니다.
- **규모 배율 및 금리 스프레드**: 총 GDP 및 1인당 GDP 격차 배율, 양국 중앙은행 기준금리 격차(%p), 교차 환율, 빅맥 지수(PPP) 비교, 그리고 최근 10년간의 거시경제 추이 비교 차트(`GdpChart`)를 제공합니다.
- **모바일 최적화 1:1 매트릭스**: 스크롤 시 고정되는 국가 헤더와 원탭 국가 맞바꾸기(`VS` 버튼)를 지원합니다.
- **양국 시가총액 상위 7대 기업 맞대결 비교**: 기준 국가(A)와 비교 국가(B)의 실시간 시가총액 Top 7 대장주(공식 로고, 티커, 현지화된 산업 섹터, 선택 기준 통화 환산 시가총액, 당일 등락률 %, 100% 증시 점유율 통합 누적 가로 바)를 나란히 비교합니다.

### 6. 국가별 심층 분석 모달 (`CountryModal`)
- **올인원 국가 리포트**: **10개년 거시경제 추이 차트(`GdpChart`)**, **30일 대표 주가지수 차트(`StockChart`)**, **양방향 실시간 환율 계산기 + 7일 인터랙티브 환율 추이 그래프(`CurrencyConverter`)**, 기준금리, 유가, 빅맥 통화가치 평가 정보를 한 화면에서 제공합니다.
- **100% 동적 런타임 시가총액 상위 7대 기업 조회 (`topCompaniesApi.ts`)**: 브라우저 런타임에 **TradingView Global Scanner API**를 온디맨드로 호출(2분 인메모리 캐시)하여 국가별 실시간 시가총액 Top 7 기업과 **전체 증시(100%) 대비 점유율 통합 누적 가로 바(`TopCompaniesStackedBar`, 1~7위 + 기타 상장사)**를 표시합니다.
- **72개 본토 거래소 화이트리스트 & 대표 지수 정밀 검증**: 72개국 공식 본토 증권거래소 매핑(`COUNTRY_DOMESTIC_EXCHANGES`)과 대표 지수 편입 필터(`KRX:KOSPI`, `SP:SPX`, `TWSE`, `SSE`/`SZSE`, `HKEX` 등)를 적용합니다.

### 7. 8개 기준 통화, 777 환율·원자재 슬롯 & 6개 언어(i18n)
- **8개 기준 통화**: `USD ($)`, `EUR (€)`, `KRW (₩)`, `JPY (¥)`, `GBP (£)`, `CNY (¥)`, `CHF`, `AUD (A$)` 간 실시간 환산 및 언어별 통화 단위 포맷팅(`조/억/만 원`, `달러`·`엔`·`원`, `兆/億/万円`, `万亿/亿/万元`, `T/B/M`)을 지원합니다.
- **6개 언어 지원**: 한국어(`ko`), 영어(`en`), 일본어(`ja`), 스페인어(`es`), 중국어(`zh`), **힌디어(`hi`)**를 지원하며, 브라우저 로케일과 시간대를 감지해 초기 언어 및 기준 통화를 자동 설정합니다(`src/utils/locale.ts`).
- **개방형 헤더 & 777 환율·원자재 슬롯 바 (`Navbar`, `TickerBar`)**: 주요국 실시간 환율·기준금리와 함께 **원자재 벤치마크(WTI 원유, 브렌트유, 천연가스, 휘발유, 금, 은)** 시세를 실시간 릴로 표시합니다(`energyApi.ts`).

---

## 오픈 REST API v1

Geonomics는 GitHub Pages CDN을 통해 별도의 API 키나 호출 제한 없이 누구나 사용할 수 있는 정적 JSON REST API v1을 제공합니다.

### 엔드포인트 목록

| # | 데이터셋 | 엔드포인트 (`GET`) | 설명 |
| :-: | :--- | :--- | :--- |
| **1** | **거시경제 지표** | `/api/v1/economics.json` | 125개국: 총 GDP, 1인당 GDP, 실질 성장률, 정부부채 비율, 물가상승률 및 10개년 히스토리 |
| **2** | **주요 주가지수** | `/api/v1/stocks.json` | 84개국: 대표 주가지수 티커, 현재가, 일간 등락률(%), 30일 스파크라인 포인트 |
| **3** | **국가별 주식 시가총액** | `/api/v1/stock-market-caps.json` | 124개국: TradingView 국가별 대표 거래소(Mainboard) 상장 시가총액 합산(USD) |
| **4** | **소매 휘발유 가격** | `/api/v1/fuel.json` | 170개국: 리터당 평균 소매 휘발유(RON 95) 가격(USD/L) |
| **5** | **빅맥 지수 (PPP)** | `/api/v1/bigmac.json` | 70개국+: 현지 가격, 달러 환산 가격, 통화 저/고평가율(%) 및 GDP 보정 평가율(%) |

### cURL 호출 예시

```bash
# 1. 거시경제 지표 (총 GDP, 1인당 GDP, 경제성장률, 정부부채, 인플레이션)
curl -s https://silverogic.github.io/geonomics/api/v1/economics.json

# 2. 글로벌 주요 주가지수 & 30일 스파크라인 추이
curl -s https://silverogic.github.io/geonomics/api/v1/stocks.json

# 3. 국가별 상장주식 시가총액 (TradingView 대표 거래소 보통주 합산)
curl -s https://silverogic.github.io/geonomics/api/v1/stock-market-caps.json

# 4. 소매 휘발유 가격 (RON 95, USD/L)
curl -s https://silverogic.github.io/geonomics/api/v1/fuel.json

# 5. 이코노미스트 빅맥 지수 (PPP 통화가치 평가)
curl -s https://silverogic.github.io/geonomics/api/v1/bigmac.json
```

### TypeScript / JavaScript 클라이언트 호출 예시 (`src/services/geonomicsApi.ts`)

```typescript
import {
  getEconomics,
  getStockPrices,
  getFuelPrices,
  getBigMacIndex,
  getAllData,
} from './services/geonomicsApi'
import { fetchStockMarketCaps } from './services/stockMarketCapApi'

// 모든 핵심 데이터셋을 병렬로 한 번에 가져오기
const { economics, stocks, fuel, bigmac } = await getAllData()

// 실시간 지수와 연동된 국가별 주식 시가총액 조회
const marketCaps = await fetchStockMarketCaps()
console.log(economics['KOR'].years['2026'].totalGdpUsd)
console.log(marketCaps.caps['USA'])
```

---

## 시스템 아키텍처 개요

정적 데이터는 GitHub Actions를 통해 매일 사전 추출되어 GitHub Pages에서 서비스됩니다. 브라우저는 추가로 실시간 환율·7일 환율 추이·경제 속보를 직접 요청하며, Yahoo Finance 주가 지수·원자재 시세 및 D1 방문자 집계는 Cloudflare Worker 프록시를 경유합니다(프록시 불가 시 정적 데이터 자동 폴백).

```mermaid
flowchart LR
  subgraph SRC["데이터 소스 (Data Sources)"]
    S1["IMF WEO / 세계은행<br/>공식 거시경제 API"]
    S2["Yahoo Finance<br/>주가지수 · 원자재 시세"]
    S3["TradingView Scanner API<br/>본토 메인보드 거래소 시총"]
    S4["소매 유가 / 빅맥 지수"]
    S5["Coinbase / open.er-api / CDN<br/>실시간 & 7일 환율"]
    S6["글로벌 통신사 RSS 풀<br/>경제 외신 속보"]
    S7["TradingView Scanner API<br/>실시간 시총 상위 7대 기업"]
  end

  subgraph CI["GitHub Actions (일일 정기 빌드 파이프라인)"]
    P1["scripts/*.js<br/>데이터 수집 및 변환"]
    P2["public/api/v1/*.json"]
    P3["vite build<br/>docs/ (GitHub Pages 배포)"]
  end

  subgraph HOST["GitHub Pages (CDN 호스팅)"]
    WEB["React SPA 프론트엔드<br/>(WebGL2 GPU + Tailwind)"]
    API["오픈 REST API v1<br/>정적 JSON 서빙"]
  end

  W["Cloudflare Worker + D1<br/>stock-proxy<br/>(CORS 우회 · 60초 캐시 · 방문자 집계)"]
  U(["사용자 브라우저"])

  S1 --> P1
  S2 --> P1
  S3 --> P1
  S4 --> P1
  P1 --> P2 --> P3 --> WEB
  P2 --> API

  U --> WEB
  WEB -. "준실시간 시세 · 방문자수 (60초)" .-> W
  W --> S2
  WEB -. "실시간 & 7일 환율" .-> S5
  WEB -. "실시간 경제 속보" .-> S6
  WEB -. "시총 상위 7대 기업 (런타임)" .-> S7
```

## 프로젝트 디렉터리 구조

```text
geonomics/
├── public/
│   └── api/v1/                  # 오픈 REST API v1 정적 JSON 엔드포인트
├── scripts/
│   ├── fetchImfEconomicData.js  # IMF WEO/세계은행 API를 수집하여 src/data/imfEconomic.ts 및 api/v1/economics.json 생성
│   ├── fetchStockData.js        # Yahoo Finance 주가지수 데이터를 수집하여 src/data/stockPrices.ts 및 api/v1/stocks.json 생성
│   ├── fetchStockMarketCaps.js  # TradingView 주요 거래소 보통주 시총을 집계하여 api/v1/stock-market-caps.json 생성
│   ├── fetchFuelPrices.js       # 소매 휘발유 가격을 갱신하여 src/data/fuelPrices.ts 및 api/v1/fuel.json 생성
│   ├── fetchBigMacData.js       # 빅맥 지수를 갱신하여 src/data/bigMac.ts 및 api/v1/bigmac.json 생성
│   ├── generateGlobeTerrainDots.js # 3D 지구본 해안선 지형 도트 좌표 생성 스크립트
│   └── generatePixelMap.js      # 53x28 픽셀 타일 세계지도 좌표 생성 스크립트
├── workers/
│   └── stock-proxy/             # Cloudflare Worker: 주가·환율·원자재·속보 프록시 및 D1 방문자 집계
└── src/
    ├── components/              # 핵심 UI 컴포넌트 (FinancialGlobeView, GdpWorldMap, GdpTreemap, TileWorldMap, StockHeatmap, CompanyTreemapPanel, CompanyModal, RankingTable, CompareView, CountryModal, CurrencyConverter, TopCompaniesStackedBar, CompanyLogo, Navbar, TickerBar, Footer 등)
    ├── data/                    # 정적 폴백 및 빌드 시점 동기화 데이터셋
    ├── i18n/                    # i18next 설정 및 6개 언어 번역 사전
    ├── services/                # 인메모리 TTL 캐시 기반 API 클라이언트 (worldBankApi, exchangeApi, liveFxApi, interestRateApi, stockMarketCapApi, topCompaniesApi, liveStockApi, energyApi, newsApi, visitorApi, geonomicsApi)
    ├── types/                   # 핵심 TypeScript 인터페이스 및 타입 정의 (economics.ts)
    └── utils/                   # WebGL2 GPU 글로브 렌더러(globeGpuRenderer), Squarified Treemap 알고리즘, 다국어 통화/숫자 포맷터, 로케일 감지 함수
```

---

## 기술 스택

- **프론트엔드**: React 19, TypeScript 6, Vite 8
- **스타일링**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **다국어화**: `i18next`, `react-i18next`, 브라우저 내장 `Intl` API (6개 언어 지원)
- **데이터 시각화**: WebGL2 Instanced GPU + Canvas 2D 하이브리드 3D 글로브 엔진, 자체 제작 SVG Squarified Treemap 엔진, 53×28 CSS Grid 픽셀 맵, Chart.js 4 (`react-chartjs-2`), `html-to-image`
- **아이콘 & 국기**: `lucide-react`, `country-flag-icons`
- **린터**: `oxlint`
- **데이터 파이프라인 & CI/CD**: Node.js ESM 데이터 수집 스크립트, GitHub Actions (매일 자정 자동 크론 + push 시 GitHub Pages 배포)
- **실시간 프록시 & 방문자 집계**: Cloudflare Workers + Cloudflare D1 (`workers/stock-proxy`, 무료 티어)

---

## 로컬 개발 환경 실행 방법

### 사전 요구 사항
- **Node.js**: v20 이상 (v22 권장)
- **npm**: v9 이상

### 설치 및 로컬 서버 구동

```bash
# 1. 의존성 패키지 설치
npm install

# 2. Vite 로컬 개발 서버 실행
npm run dev
```

브라우저에서 `http://localhost:5173`으로 접속합니다.

### Cloudflare Worker 프록시 및 방문자 집계 설정 (선택 사항)

Cloudflare Worker를 배포하고 앱에 연결합니다:

```bash
cd workers/stock-proxy
npx wrangler login
npx wrangler deploy
# 처음 배포 시 "Would you like to register a workers.dev subdomain now?"가 나오면 Yes 선택
```

```bash
# .env.local (로컬 개발) 및 GitHub 리포지토리 Actions Variable (프로덕션 빌드)
VITE_STOCK_PROXY_URL=https://<your-worker>.workers.dev
```

배포된 웹사이트의 도메인이 다를 경우 `workers/stock-proxy/wrangler.toml`의 `ALLOWED_ORIGINS`에 해당 도메인을 추가해야 합니다. 환경 변수를 설정하지 않으면 빌드 시점의 정적 주가 데이터로 동작합니다.

#### 실시간 방문자수 집계 설정 (Cloudflare D1)

Footer에 오늘/누적 순방문자 수를 표시하려면 아래 절차를 1회 진행합니다:

```bash
cd workers/stock-proxy
npx wrangler d1 create geonomics-visitors
```

1. 출력된 `database_id`를 `workers/stock-proxy/wrangler.toml`의 `[[d1_databases]]` 항목에 입력합니다 (`binding = "VISITOR_DB"`).
2. `npx wrangler deploy`로 Worker를 다시 배포합니다 (첫 요청 시 D1 테이블이 자동 생성됩니다).

### 데이터 파이프라인 및 빌드 스크립트

```bash
# IMF/세계은행 거시경제 데이터 수집
npm run fetch:imf

# Yahoo Finance 주요국 주가지수 시세 수집
npm run fetch:stocks

# TradingView 국가별 대표 거래소 주식 시가총액 집계
npm run fetch:caps

# 소매 휘발유 가격 데이터 갱신
npm run fetch:fuel

# 빅맥 지수 데이터 갱신
npm run fetch:bigmac

# 전체 데이터 일괄 갱신
npm run fetch:all

# TypeScript 검사 + Vite 빌드
npm run build

# 코드 린트 검사
npm run lint
```

---

## 데이터 출처 및 라이선스 고지

- **거시경제 지표**: [IMF 세계경제전망 (WEO)](https://www.imf.org/en/Publications/WEO) & [세계은행 (World Bank Open Data)](https://data.worldbank.org/)
- **실시간 및 7일 환율**: [Coinbase](https://www.coinbase.com/), [Open Exchange Rates API](https://open.er-api.com/), [fawazahmed0/currency-api](https://github.com/fawazahmed0/exchange-api), [유럽중앙은행 (ECB)](https://www.ecb.europa.eu/)
- **국가별 주식 시가총액 및 상위 7대 기업**: [TradingView Global Scanner API](https://www.tradingview.com/) (국가별 대표 거래소 합산)
- **대표 주가지수 및 원자재(유가·금·은)**: Yahoo Finance 및 각국 증권거래소 공식 시세
- **중앙은행 기준금리**: [국제결제은행 (BIS)](https://www.bis.org/) 및 각국 중앙은행
- **소매 휘발유 가격**: [Global Petrol Prices](https://www.globalpetrolprices.com/) 및 각국 에너지부
- **빅맥 지수 (PPP)**: [The Economist Big Mac Index](https://github.com/TheEconomist/big-mac-data)
- **글로벌 경제 속보**: [Reuters & Bloomberg RSS Pool (`laapy/reuters-bloomberg-news-rss-pool`)](https://github.com/laapy/reuters-bloomberg-news-rss-pool); 헤드라인 실시간 번역은 Google Translate 웹 엔드포인트(MyMemory 백업) 기반

---

## 라이선스

MIT License. 교육, 연구, 분석 및 상업적 목적으로 자유롭게 사용하실 수 있습니다.
